# Certification expansion: implementation status

Checkpoint of 27 December 2026, branch `certification-expansion` (committed locally, not pushed, not deployed).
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
| AZ-900 content | NOT STARTED (0 objectives covered; listed as planned; a 13-skill track definition is written but not registered) |
| Docker and Kubernetes tracks | NOT STARTED |
| Hands-on labs | NOT STARTED; needs a feasibility, cost and security study and approval first |
| Flashcards, spaced review queue, study-plan scheduling by exam date, dashboard card, search | NOT STARTED |
| Job taxonomy: AWS Cloud Foundations skills, Docker, Kubernetes | NOT STARTED (Docker and Kubernetes stay marked not covered, which is still true) |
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

### Other certifications in the catalog

| Certification | Listed as | Objectives mapped | Covered |
| --- | --- | --- | --- |
| Microsoft Azure Fundamentals (AZ-900) | Planned | 11 | 0 |
| Microsoft Azure Developer Associate (AZ-204) | Retired, not offered | 11 (last outline, for reference) | Not applicable |

Planned certifications show their real syllabus and gaps and offer no practice exams. Nothing
is a "coming soon" card that links nowhere.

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
| `npx tsx content/scripts/check-doc-links.ts <skills>` (run per group by each author) | CLF-C02 148 links, DVA-C03 181 links, SAA-C03 150 links, 0 problems |
| `npm run content:check-track -- aws-architecture` | 20 skills, 20 lessons, 0 errors |
| `npm run certifications:report` | CLF-C02 available 19/19; DVA-C03 available 12/12; SAA-C03 available 14/14; no validation errors |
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
  explanations that address them: 20 CLF-C02, 17 DVA-C03 and 13 SAA-C03 questions (weighted to
  the hard tiers and, for DVA-C03, the AI skills). No defects found in the samples.
- Authors were sent back to verify keyed answers they had flagged as resting on memory where
  the list was long or the fact recent; those were confirmed on a documentation page, reworded
  or removed. One SAA-C03 key was found wrong this way (DynamoDB on-demand under a sudden
  spike) and fixed. The remaining flagged items are listed in objective-sources.md.

Not done:

- **No line-by-line review by a human AWS-certified practitioner.** The content was drafted by
  parallel authoring agents. A wrong or arguable key is possible in the roughly 1,900 questions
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

1. Have a certified practitioner review the CLF-C02, DVA-C03 and SAA-C03 banks and lessons (the
   highest-value step), and add certification cases to `account-store.spec.ts` so the DynamoDB
   attempt store is exercised with Docker running.
2. **AZ-900** (next): the track definition is written in
   `content/src/skill-mastery/azure-fundamentals/` (13 skills from the 11 skill groups of the
   study guide, read on 27 Dec 2026) with stub question and lesson files, not yet registered in
   `skill-mastery/index.ts` and `lessons/index.ts`. Register it, map the skills in
   `certifications/azure-az-900.ts`, write the content with [authoring.md](authoring.md), and
   decide the mock exam size (Microsoft does not publish the number of questions; the exam is
   45 minutes).
3. Then a Docker and containers track, then Kubernetes. CKA and CKAD are performance-based:
   verify their current curriculum first, mark objectives `requiresHandsOn`, and list them as
   in progress until real labs exist. Write the lab feasibility, cost and security study before
   any lab infrastructure, and verify the status of every Wave B exam before it is listed.
