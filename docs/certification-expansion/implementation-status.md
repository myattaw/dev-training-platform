# Certification expansion: implementation status

Checkpoint of 27 December 2026. Everything up to the Kubernetes track (with CKA and CKAD) is
merged into `main` and deployed to production (27 December 2026, smoke test and runner
isolation checks passed). The AWS CloudOps Engineer (SOA-C03) and Terraform Associate (004)
paths were written after that, on branch `terraform-cloudops`; see their sections below.
Plan and constraints: [audit.md](audit.md). Sources: [objective-sources.md](objective-sources.md).
How it works: [../certifications.md](../certifications.md).

Counts below are printed by `npm run certifications:report` and `npm run content:check-track --
aws-foundations`; none is typed in.

## Summary

| Area | State |
| --- | --- |
| Certification model, validation, coverage reports | DONE |
| Official exam maps for CLF-C02, DVA-C03, SAA-C03, AZ-900 (and retired AZ-204) | DONE, verified 27 Dec 2026 |
| AWS Certified Cloud Practitioner (CLF-C02) path | DONE: 19 of 19 objectives covered. Expert human review of the bank is outstanding |
| Practice exam engine (mock, diagnostic, domain quiz, weak-areas quiz) | DONE |
| Certification catalog, syllabus, exam and results pages | DONE |
| AWS Certified Developer - Associate (DVA-C03) path | DONE: 12 of 12 objectives covered. Expert human review of the bank is outstanding |
| AWS Certified Solutions Architect - Associate (SAA-C03) path | DONE: 14 of 14 objectives covered. Expert human review of the bank is outstanding |
| AWS Certified CloudOps Engineer - Associate (SOA-C03) path | DONE: 13 of 13 tasks covered. Expert human review of the bank is outstanding |
| HashiCorp Terraform Associate (004) path | DONE: 37 of 37 sub-objectives covered. Mock exam size is our own choice (not published). Review by a practitioner is outstanding |
| Microsoft Azure Fundamentals (AZ-900) path | DONE: 11 of 11 skill groups covered. Expert human review of the bank is outstanding |
| Docker and containers track | DONE: 10 skills, scenario questions only (no container sandbox). Review by a practitioner is outstanding |
| Kubernetes track | DONE: 16 skills, 544 scenario questions (no cluster). Review by a practitioner is outstanding |
| CKA and CKAD | LISTED AS IN PROGRESS: every competency has lessons and practice, none has a hands-on lab, so 0 objectives count as covered and no practice exam is offered |
| Hands-on labs | NOT STARTED; needs a feasibility, cost and security study and approval first |
| Flashcards, spaced review queue, study-plan scheduling by exam date, dashboard card, search | NOT STARTED |
| Job taxonomy | Docker now points at the 10 Docker skills and says there is no sandbox. Kubernetes points at 15 of the 16 Kubernetes skills (not cluster installation) with the same note. A new Terraform term points at 11 Terraform skills. The AWS and Azure terms do not yet list the new foundations and architecture skills |
| Scheduled freshness check of official guides | NOT STARTED |

## What works now

### AWS Certified Cloud Practitioner (CLF-C02)

- New Skill Mastery track **AWS Cloud Foundations** (`aws-foundations`): 5 topics, **19 skills,
  one per official task statement**, each with a lesson (7 to 9 minutes; 155 minutes in all).
- **574 original questions in 268 families**, 124 of them multiple response in the exam's style
  ("Select TWO."). Every skill has questions at all five difficulty tiers. Correct-answer
  positions across single-answer questions: a 110, b 117, c 113, d 110.
- Coverage (computed): content 19 of 19, practice 19 of 19, hands-on not required by this exam,
  100% of the exam by official weight.
- Mock exam: 65 questions in 90 minutes, 16 / 19 / 22 / 8 per domain from the official
  24 / 30 / 34 / 12 weights. The bank supplies **two full mock exams with no concept reused**;
  later ones reuse the least-seen concepts. Domain 1 is the limit (47 families).
- Because the skills are ordinary Skill Mastery skills, each also has Learn & Practice with
  feedback after every question, a Knowledge Check and a mastery score.

### AWS Certified Developer - Associate (DVA-C03)

- **25 new skills** in the "AWS for developers" track (`awsd-*`, in five topics), built from
  the guide's 67 skill statements; each skill's comment in `aws/dva/topics.ts` names the
  statements it covers. 25 lessons of 8 to 12 minutes.
- **730 original questions in 394 families**. Most carry an artifact: SDK code, a policy, a
  template, a task definition, a log excerpt, a query. Every skill has all five difficulty tiers.
- Coverage (computed): 12 of 12 objectives; hands-on not required by this exam.
- Mock exam: 65 questions in 130 minutes, 20 / 17 / 14 / 14 per domain from the official
  30 / 26 / 22 / 22 weights. The bank supplies **four full mock exams with no concept reused**.
- The three AI skills (AI-assisted development, access and data privacy for AI services,
  controlling AI inputs, outputs and agents) were written from AWS documentation read on the
  day, because that area changes faster than any other in the exam.
- The five original skills of the track stay as they were and are shown on the syllabus as
  related material one depth below the exam's; they are not part of the exam bank. One of
  their questions was corrected (asynchronous events and reserved concurrency). The bank audit
  reports 63 style findings in those five skills (mostly a correct option longer than the
  others); they predate the audit and were not rewritten.

### AWS Certified Solutions Architect - Associate (SAA-C03)

- New Skill Mastery track **AWS Solutions Architecture** (`aws-architecture`): 4 topics, one per
  exam domain, **20 skills** covering the 14 task statements; 20 lessons of 9 to 12 minutes,
  each with an architecture diagram.
- **654 original questions in 397 families**: design decisions from stated requirements and
  constraints, many with a requirements list, route table, policy fragment or an illustrative
  cost table with the arithmetic worked in the explanation.
- Coverage (computed): 14 of 14 objectives; hands-on not required by this exam.
- Mock exam: 65 questions in 130 minutes, 19 / 17 / 16 / 13 per domain from the official
  30 / 26 / 24 / 20 weights. The bank supplies **seven full mock exams with no concept reused**.
- The AWS Cloud Foundations skills and the IAM skill of the developer track are shown on the
  syllabus as introductions below the exam's depth; they are not part of the exam bank.

### AWS Certified CloudOps Engineer - Associate (SOA-C03)

- The exam formerly called SysOps Administrator - Associate; SOA-C02 ended on 29 September 2025.
- New Skill Mastery track **AWS Cloud Operations** (`aws-operations`): 5 topics, one per exam
  domain, **20 skills** covering the 13 tasks; each skill's comment names the guide skills it
  covers. 20 lessons of 9 to 12 minutes, each with a diagram.
- **643 original questions in 403 families**, 136 of them multiple response. They are operations
  scenarios: an alarm definition, a metric summary, a flow log, an error, a template or a policy
  in, the cause, the configuration or the next step out. Correct-answer positions across
  single-answer questions: a 128, b 118, c 119, d 142.
- Coverage (computed): 13 of 13 objectives; hands-on not required by this exam.
- Mock exam: 65 questions in 130 minutes, split by the official 22 / 22 / 22 / 16 / 18 weights.
  The bank supplies **five full mock exams with no concept reused**.
- The guide names recent tools (AWS DevOps Agent, now AWS Ops Agent; AWS Security Agent; Kiro;
  S3 file access). They are covered at recognition level only, from documentation read on the day.

### HashiCorp Certified: Terraform Associate (004)

- New Skill Mastery track **Terraform** (`terraform`): 6 topics, **14 skills** covering the 37
  sub-objectives of the exam content list, written against Terraform 1.12 (the version the exam
  tests) and current HCP Terraform; 14 lessons of 10 to 12 minutes, each with a diagram.
- **453 original questions in 280 families**, 105 of them multiple response, almost all built
  around an artifact: configuration, a command and its output, a plan excerpt, a state listing.
  Correct-answer positions across single-answer questions: a 85, b 98, c 72, d 92.
- Nothing is run; the track and every lesson say so and tell the learner to practice with
  Terraform on their own machine (a local-only provider needs no cloud account).
- Coverage (computed): 37 of 37 objectives.
- Mock exam: **56 questions in 60 minutes, seven from each of the eight objective areas**.
  HashiCorp publishes neither the number of questions nor weights nor the passing score, so
  this is our own choice and the certification page says so. The bank supplies two mock exams
  with no concept reused, the minimum the build accepts: the single-skill areas (infrastructure
  as code, modules, maintenance, HCP Terraform) are the limit.
- Model changes: certification provider `hashicorp`; documentation hosts
  `developer.hashicorp.com` and `registry.terraform.io`.

### Microsoft Azure Fundamentals (AZ-900)

- New Skill Mastery track **Azure Fundamentals** (`azure-fundamentals`): 3 topics, one per
  skill area, **13 skills** covering the 11 skill groups of the study guide (compute and
  networking, and identity and the security model, are split in two); 13 lessons of 7 to 10
  minutes.
- **381 original questions in 221 families**, written for someone with no cloud background.
- Coverage (computed): 11 of 11 skill groups; hands-on not required by this exam.
- Mock exam: **40 questions in 45 minutes**, 11 / 16 / 13 per skill area from the middle of the
  official weight ranges (25–30%, 35–40%, 30–35%). Microsoft does not publish the number of
  questions, so 40 is our own choice and the certification page says so. The bank supplies
  four mock exams with no concept reused.

### Docker and containers (not a certification)

- New Skill Mastery track **Docker and containers** (`docker`): 4 topics, **10 skills**
  (containers and images, the CLI, Dockerfiles, build optimization, registries and the supply
  chain, networking, volumes, Compose, security, troubleshooting); 10 lessons of 9 to 12 minutes.
- **323 original questions in 194 families**, every one built around an artifact: a Dockerfile,
  a Compose file, a command and its output, an inspect fragment or a log excerpt.
- There is no container sandbox: nothing is run, and the track and every lesson say so and tell
  the learner to run the commands on their own machine. This is activity category A in the
  brief (scenario analysis), not a hands-on lab.
- The job taxonomy's Docker term now lists these skills, so the job analyzer and study planner
  recommend them, with the gap note that there is no sandbox.

### Kubernetes (track), CKA and CKAD

- New Skill Mastery track **Kubernetes** (`kubernetes`): 5 topics, **16 skills** (architecture
  and kubectl, Pods, workloads, rollouts, ConfigMaps and Secrets, resources and scheduling,
  probes and debugging, Services and DNS, Ingress and the Gateway API, network policies,
  storage, RBAC, security contexts, kubeadm lifecycle, Helm, Kustomize and extensions,
  troubleshooting); 16 lessons of 10 to 12 minutes, each with a diagram.
- **544 original questions in 374 families**, 126 of them multiple response, each built around
  an artifact: a manifest, a kubectl command and its output, events, a describe excerpt, logs.
  Correct-answer positions across single-answer questions: a 109, b 98, c 102, d 108.
- There is no cluster: nothing is run, and the track and every lesson say so and tell the
  learner to practice on a cluster of their own.
- **CKA** (27 competencies) and **CKAD** (24) are in the catalog with their official domains
  and weights. Every competency maps to these skills (CKAD's image competency maps to three
  Docker skills) and is marked hands-on. Computed coverage: content and practice 27 of 27 and
  24 of 24, hands-on 0, so **0 objectives are fully covered**, both are "In progress", and no
  practice exam of any kind is offered for them. The certification page says why and tells the
  learner to practice on a cluster. A multiple-choice mock would misrepresent a
  performance-based exam, so none is planned until labs exist.
- Model changes: certification level `performance-based`, an optional `availabilityNote`, and
  the "in progress but nothing covered" build warning now fires only when there is neither
  content nor practice.

- Verified for this change (27 December 2026): typecheck, lint and format pass; content-model
  149, API 607 (142 skipped, Docker), content 244 (47 skipped) and the web unit suite pass; the
  production build passes with its leak gate (which caught one lesson example path that equaled
  a hidden value of a web challenge; the lesson was changed); the certification, roadmap, roles,
  navigation and side-nav end-to-end suites pass, 39 of 39. Not run: Docker-dependent suites
  and the rest of the end-to-end suite.

### Other certifications in the catalog

| Certification | Listed as | Objectives mapped | Covered |
| --- | --- | --- | --- |
| Microsoft Azure Developer Associate (AZ-204) | Retired, not offered | 11 (last outline, for reference) | Not applicable |

No certification is listed as planned at this checkpoint: every active exam in the catalog is
covered, and the retired one is listed as retired. A certification added later appears as
planned or in progress with its real syllabus and gaps, and offers no practice exams until the
build accepts it as covered.

## Code map

| Piece | Path |
| --- | --- |
| Model, coverage, validation | `packages/content-model/src/certification.ts` (+ `.spec.ts`) |
| Definitions | `content/src/certifications/` |
| Track, questions, builders | `content/src/skill-mastery/aws-foundations/` |
| Lessons | `content/src/lessons/aws-foundations/` |
| Build integration, manifest | `content/src/build.ts`, `packages/content-model/src/manifest.ts` |
| Question-bank audit | `content/src/checks/question-bank-audit.ts`, `content/scripts/check-track.ts` |
| Coverage reports and inventory | `content/scripts/certification-report.ts` -> `coverage/`, `inventory.md` |
| API contracts | `packages/api-contracts/src/certifications.ts` |
| Exam selection, service, validation | `services/api/src/certifications/` (+ `certifications.spec.ts`) |
| Routes | `services/api/src/app.ts` (`routeCertifications`) |
| Storage | `services/api/src/store/account-store.ts`, `memory-account.ts`, `dynamo-account.ts` |
| Content loading in the API | `services/api/src/content/content-source.ts` |
| Web feature | `apps/web/src/app/features/certifications/` (+ `certifications.spec.ts`) |
| Navigation, routes, content repository | `core/layout/side-nav`, `app.routes.ts`, `core/content/content-repository.ts` |
| End-to-end tests | `e2e/certifications.e2e.ts`, `e2e/certifications.mobile.e2e.ts` |

## Verification (27 December 2026, Windows, Docker not running)

| Command | Result |
| --- | --- |
| `npm run content:check-track -- aws-foundations` | 19 skills, 19 lessons, 0 errors |
| `npm run content:check-track -- aws` | 30 skills, 30 lessons; 0 findings in the 25 new skills, 63 style findings in the 5 original ones |
| `npx tsx content/scripts/check-doc-links.ts <skills>` (run per group by each author) | CLF-C02 148 links, DVA-C03 181 links, SAA-C03 150 links, AZ-900 76 links, Docker 64 links, 0 problems |
| `npm run content:check-track -- aws-architecture` | 20 skills, 20 lessons, 0 errors |
| `npm run content:check-track -- azure-fundamentals` | 13 skills, 13 lessons, 0 errors |
| `npm run content:check-track -- docker` | 10 skills, 10 lessons, 0 errors |
| `npm run content:check-track -- kubernetes` | 16 skills, 16 lessons, 0 errors; 113 lesson links checked by the authors, 0 problems |
| `npm run certifications:report` | CLF-C02 19/19, DVA-C03 12/12, SAA-C03 14/14 and AZ-900 11/11, all available; no validation errors |
| `npm run content:build` | Passes |
| `npm run typecheck`, `npm run lint`, `npm run format:check` | Pass |
| `packages/content-model`: `npx vitest run` | 147 passed (16 new) |
| `services/api`: `npx vitest run` with `PRACSTACK_SKIP_DOCKER_TESTS=1` | 548 passed, 142 skipped (25 new) |
| `ng test --watch=false` | 310 passed (16 new) |
| `content`: `npx vitest run` with `PRACSTACK_SKIP_DOCKER_TESTS=1` | 228 passed, 47 skipped |
| `npm run build` (content build, Angular build, `content:check-leaks`) | Passes (run by the end-to-end server command) |
| `npx playwright test certifications` | See "End-to-end" below |

**Not run:** every suite that needs Docker (DynamoDB Local, Oracle, SQL Server, the code and web
runners, the Lambda bundle tests) and the rest of the Playwright suite. In particular the
DynamoDB implementation of the attempt store is written to the same pattern as interview
sessions but has **not been executed**; it is not covered by the shared store contract test
either (`account-store.spec.ts` has no certification cases yet).

**Leak check.** `content/src/leak-check.spec.ts` passes (10 of 10). It needs the generated
editor type files, so on a fresh checkout it reports Angular API names until `npm run build`
(or `npm run preview-frame:build`) has run once; that is what an earlier checkpoint mistook for
a failure on `main`. This work added four reviewed entries to the leak check's vocabulary:
`availability` (a field name of public contracts that is also a package name in a web
challenge) and three AWS names that lessons must be able to say and that are also exact
answers (`SecurityGroupIds`, `aws:SecureTransport`, `correlationId`).

### End-to-end

`e2e/certifications.e2e.ts` on the production build served by the local API: the catalog
(active, retired, available, planned), the syllabus with official weights and links to lessons,
planned and retired exams offering nothing, and one full flow: a domain quiz (answer, mark for
review, keyboard navigation with focus, reload and resume, a second exam refused while one is
open, submit, result, review, filter) and a 65-question mock exam whose API response is checked
for 16/19/22/8 per domain, 65 distinct families, a 90-minute deadline and the absence of answer
keys and explanations. First run: all four desktop tests passed. The phone test found a 23 px
overflow on the certification page, caused by a screen-reader-only table label; fixed, and the
catalog, certification and results pages then measured 0 px overflow on a Pixel 7 viewport.
A full rerun of the suite after the fix passed: 5 of 5 (4 desktop, 1 phone).

### SOA-C03 and Terraform Associate (27 December 2026, branch `terraform-cloudops`)

| Command | Result |
| --- | --- |
| `npm run content:check-track -- aws-operations` | 20 skills, 20 lessons, 0 errors |
| `npm run content:check-track -- terraform` | 14 skills, 14 lessons, 0 errors |
| `check-doc-links.ts` (run per group by each author) | SOA-C03 152 links, Terraform 101 links, 0 problems |
| `npm run certifications:report` | SOA-C03 13/13 (5 mock forms), Terraform 004 37/37 (2 mock forms), both available; no validation errors |
| `npm run typecheck`, `npm run lint`, `npm run format:check` | Pass |
| `npm run build` (content build, Angular build, leak gate) | Passes: no private content in 757 bundle files |
| `packages/content-model`, `services/api`, `content` (`PRACSTACK_SKIP_DOCKER_TESTS=1`), web | 149; 641 passed, 142 skipped; 252 passed, 47 skipped; 310 |
| `npx playwright test certifications roadmap roles navigation side-nav` | 41 of 41 passed (40 desktop, 1 phone), on the production build with the leak gate |

Not run: Docker-dependent suites and the rest of the end-to-end suite. Random samples read by the
lead: 9 Terraform and 8 SOA-C03 questions at difficulties 4 and 5, no defects found. Authors
re-verified the keyed answers they had flagged; what changed and what stays unverified is in
objective-sources.md.

## Quality of the question bank: what was and was not done

Done:

- Written from the official CLF-C02 task statements; original scenarios and wording.
- Structural validation (ids, keys that match options, no duplicate exercises), plus the bank
  audit: four options for single answer, five or more for multiple response, no catch-all
  options, no correct option that stands out by length, explanations of 25+ words, no repeated
  stem, every difficulty tier present.
- Lessons checked against question text (no copied hints or explanations) and their links
  resolved against the live documentation site.
- Volatile facts verified on official pages on the day (list in objective-sources.md); several
  corrected from what older material says.
- All eight Mermaid diagrams in the lessons parse with the repository's Mermaid version.
- Random samples read by the lead for a single defensible answer, real distractors and
  explanations that address them: 20 CLF-C02, 17 DVA-C03, 13 SAA-C03, 10 AZ-900, 11 Docker and 21 Kubernetes questions (weighted to
  the hard tiers and, for DVA-C03, the AI skills). No defects found in the samples.
- Authors were sent back to verify keyed answers they had flagged as resting on memory where
  the list was long or the fact recent; those were confirmed on a documentation page, reworded
  or removed. One SAA-C03 key was found wrong this way (DynamoDB on-demand under a sudden
  spike) and fixed. The remaining flagged items are listed in objective-sources.md.

Not done:

- **No line-by-line review by a human AWS-certified practitioner.** The content was drafted by
  parallel authoring agents. A wrong or arguable key is possible in the roughly 2,600 questions
  outside the samples.
- No psychometric data: difficulty labels are the authors' judgment, not measured.
- Known unverified statements are listed in objective-sources.md.

## Risks and limitations

- **Exam parity.** Results are percentages on PracStack's questions against a labeled practice
  benchmark (75%). There is no scaled score and no pass prediction, by design.
- **Mock forms.** CLF-C02 supports two mock exams before concepts repeat (as different variants
  where they exist); more families in its domains 1 and 2 would raise this. DVA-C03 supports four
  and SAA-C03 seven.
- **Multiple response share.** About a fifth of the DVA-C03 questions are multiple response,
  under the quarter the authoring guide aims for.
- **Exam guide wording.** The guide still uses older service names; content gives both.
- **Free access.** Certification content and practice exams follow the existing policy for
  scored practice (an account, no plan check). No billing or gating was added.
- **Rate limits.** Autosave uses the general request limiter; there is no exam-specific limit.

## Next task

1. Have a certified practitioner review the six certification banks and a container
   practitioner the Docker, Kubernetes and Terraform tracks (the highest-value step), and add certification cases to
   `account-store.spec.ts` so the DynamoDB attempt store is exercised with Docker running.
2. Write the lab feasibility, cost and security study before any lab infrastructure, and verify
   the status of every other Wave B exam before it is listed.
