# Certification expansion: audit and plan

What PracStack had before this work, what could be reused, what was missing, the constraints,
and the order of work. Written 27 December 2026 from the repository as it was on `main`
(`7cb45aa`). Numbers come from `npm run certifications:report`; the per-track table is in
[inventory.md](inventory.md) and is regenerated, so it stays true.

## Starting point

Before this work PracStack had no certification preparation of any kind: no exam-aligned paths,
no objective mapping and no exam-style mock tests. It had:

- **21 Skill Mastery tracks**, 248 skills, each with a lesson, adaptive Learn & Practice and a
  five-question Knowledge Check; about 10,900 questions.
- Two cloud tracks, **AWS for developers** and **Azure for developers** (5 skills each, about 100
  questions each): scenario reasoning for working developers, grouped by job topic. They were
  never mapped to an exam and do not cover one.
- A **Linux and RHEL** track (6 skills): scenario questions over terminal output. No shell.
- Docker and Kubernetes only as passing mentions; the job taxonomy marked both `notCovered`
  (Docker has since been written; see the sequence below).
- Coding and web challenges graded in Docker and Lambda runners. That infrastructure runs
  PracStack's own graders; it is **not** a learner-facing container or shell environment and
  cannot be turned into one by configuration.

## What was reused (and why nothing was duplicated)

| Existing piece | Reused for |
| --- | --- |
| Skill Mastery skills, questions, families (`packages/content-model/src/skill.ts`) | The certification question bank. A certification objective points at skills; it owns no questions. Lessons, practice, Knowledge Checks and mastery work for certification skills unchanged |
| Lessons (`lesson.ts`, 5 to 10 minutes, validated, link-checked) | Objective learning material: one skill and one lesson per official task statement, instead of one oversized lesson per domain |
| Public/private split (`split.ts`) and the leak check | Questions stay private in full; certification definitions and coverage are public. No new leak path |
| Question families and seeded option shuffling | One question per family in an exam; options in a per-attempt order |
| The answer-key model (`multiple-choice`, `selection: single/multiple`) | Exam items. Exam grading is stricter than practice: no partial credit |
| Timed interview sessions (`interview-service.ts`): server deadline, idempotent create, one open session, optimistic concurrency | The exam engine follows the same rules and the same store pattern |
| `AccountStore` (memory, file, DynamoDB) | Attempt records, in the user's own partition |
| Web design system, `Countdown`, `MultipleChoice`, `ConfirmDialog`, `asyncResource` | The catalog, syllabus, exam and results pages. No new styling or components for things that existed |
| Content build validation | Certification validation is one more step in the same build, so `npm run build` stops on a false coverage claim |

Not reused, on purpose: Knowledge Checks (five questions of one skill, part of mastery) and
company timed sessions (one coding challenge). A mock exam is a different thing and its results
are kept apart, so existing mastery semantics are unchanged.

## What was missing

1. **A certification model**: objectives with official references, weights, required depth,
   versioned sources, and coverage that is computed instead of claimed.
2. **Exam-level content.** The developer tracks start above a beginner and skip most of a
   foundational syllabus (economics, support plans, the service catalog, migration).
3. **An exam engine**: weighted selection, a full-length timed attempt, autosave and resume,
   grading without partial credit, review, history, weak-area practice.
4. **Certification UI**: a catalog with exam status, a syllabus with coverage, an exam interface
   and results that say what to study.
5. **Hands-on capability** for performance exams (CKA, CKAD, RHCSA). Nothing exists; see below.

## Constraints and risks

| Area | Constraint or risk | Consequence |
| --- | --- | --- |
| Hands-on labs | No learner-facing shell, container or cluster. A real one needs per-learner isolation, quotas, egress control, lifecycle and teardown, abuse resistance and a budget | CKA, CKAD and RHCSA cannot be offered as complete. The model has `requiresHandsOn`, and the build refuses to call such an objective covered by questions alone. A feasibility, cost and security study must come before any infrastructure |
| Cost and deployment | Nothing may be deployed and no cloud resource created without explicit approval (project rule). The AWS stack is not deployed | All of this work is code, content and tests. The DynamoDB store code for attempts is written but has only been exercised through the in-memory store (Docker was not running for DynamoDB Local) |
| Accuracy | Cloud facts change monthly; several changed in the weeks before this work (support plans, service names, Lambda's limit, an exam version) | Sources are dated; volatile facts are verified on official pages or left out; unverified statements are listed in [objective-sources.md](objective-sources.md) |
| Review depth | The CLF-C02 bank was drafted by five parallel authoring agents working from the official objectives, then machine-audited and sampled by the lead. It has **not** had a line-by-line review by a certified human practitioner | The bank is original and checked for structure, duplicates, giveaways and balance, but an answer key can still be wrong. A human review pass is the highest-value next step before promoting the path to customers |
| Psychometrics | Real exams use scaled scores and unscored items; PracStack has neither | Results are a percentage of PracStack's own questions against a labeled practice benchmark. No scaled score, pass prediction or readiness percentage is shown |
| Bank size | The brief's long-term target is 300 to 600 distinct items and 2 to 4 full mocks per popular certification | CLF-C02 has 574 questions in 268 families: two full mock exams with no family reused, then least-seen reuse. Domain 1 is the limit (47 families for 16 questions per exam) |
| Intellectual property | No exam items, dumps, vendor course text or documentation prose may be used | Everything is written from public objectives. Objective titles are the providers' short wording; summaries are our own |
| Test environment | `content/src/leak-check.spec.ts` needs generated editor type files; on a fresh checkout it reports Angular API names until `npm run build` has run once | Run the build before judging that test. It passes |

## Dependencies added

None. No new npm package, runtime, service or styling framework.

## Sequence

| # | Milestone | State |
| --- | --- | --- |
| 1 | Audit, verified exam maps, certification model, validation, coverage reports, catalog | DONE |
| 2 | Cloud Practitioner (CLF-C02): every objective taught and assessed, mock exam engine, results, history | DONE (human expert review of the bank outstanding) |
| 3 | DVA-C03 content | DONE (human expert review of the bank outstanding) |
| 3 | SAA-C03 content | DONE (human expert review of the bank outstanding) |
| 4 | AZ-900 content | DONE (human expert review of the bank outstanding). AZ-204 dropped: retired |
| 5 | Docker track and its job taxonomy term | DONE (scenario questions only; no container sandbox) |
| 5 | Kubernetes track, lab feasibility study | NOT STARTED (track definition written) |
| 6 | CKA, CKAD, RHCSA, Terraform, AZ-104/AZ-400 and real labs (each exam's status to be verified first) | NOT STARTED; blocked on the lab study and approval for infrastructure |
| 7 | Wider curricula, analytics, freshness automation | NOT STARTED |

The exact state of each piece, with code paths and verification results, is in
[implementation-status.md](implementation-status.md).
