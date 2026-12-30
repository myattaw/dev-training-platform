# Certifications

Preparation paths for certification exams: the official syllabus, a lesson and practice
questions for each objective, timed practice exams, and results that say what to study next.

PracStack is independent of every certification provider. Lessons and questions are original and
written from the providers' public exam objectives; none are real exam questions. Nothing in the
product promises a pass, predicts an official score or calls a path "official".

Working documents: [certification-expansion/](certification-expansion/) (audit, official sources,
authoring rules, status, and the generated coverage reports).

## The model

`packages/content-model/src/certification.ts`; definitions in `content/src/certifications/`.

```
Certification  (exam code, status, sources, exam facts, mock exam blueprint)
  Domain       (official weight, exact or a range)
    Objective  (official reference, required depth)
      -> Skills (each with the depth it reaches for this objective)
```

A certification owns **no** content. An objective points at Skill Mastery skills, and the
lessons and questions belong to the skills. One concept is written once, a skill can serve
several certifications at different depths, and everything a skill already has (lesson, Learn &
Practice, Knowledge Check, mastery) works for certification study without new code.

Depth is `awareness < explain < apply < troubleshoot < execute`. An objective states the depth
the exam expects; a mapping states the depth the skill reaches. A skill below the required depth
is shown as related material and never counts as covering the objective, so an introductory
skill cannot make an associate-level objective look done.

### Status is two separate facts

| Field | Meaning |
| --- | --- |
| `examStatus`: `active` / `retired` | Whether the exam can still be taken, as of `source.checkedAt` |
| `availability`: `available` / `in-progress` / `planned` / `not-offered` | What PracStack has for it |

### Coverage is computed

For every objective the build works out, from what exists:

| Measure | Covered when |
| --- | --- |
| Content | Every mapped skill has a lesson, and at least one reaches the required depth |
| Practice | At least 5 distinct question families at the required depth |
| Hands-on | Not required, or (for objectives marked `requiresHandsOn`) a lab exists. No labs exist yet |
| Exam simulation | The bank can supply the mock exam at least twice with no family reused |

`validateCertifications` runs in the content build and **fails it** when:

- an `available` certification has any objective with a gap, has no mock exam blueprint, or has
  a bank too small for two full mock exams;
- a retired exam is offered, or has no retirement date;
- official weights do not add up to 100, an objective maps an unknown skill, or a source URL is
  not on the provider's own site.

So "available" cannot be typed in: it has to be true. `npm run certifications:report` writes the
same numbers to [certification-expansion/coverage/](certification-expansion/coverage/README.md).

### Published files

```
content/dist/private/certifications.json        catalog: status, availability, coverage counts
content/dist/private/certifications/<id>.json   objectives, resolved skills, per-objective coverage
```

Both are in the private bundle, and contain no question text, answers or explanations. The API
serves them to signed-in users only (`GET /api/certifications` and `/api/certifications/:id`).
Questions also reach a browser only through the API, one exam at a time.

### Who has access

Certifications are for people invited to the site. The sign-up allowlist
([production.md](production.md#inviting-people)) decides who can create an account, and every
certification page and API route needs one. If sign-up is ever opened to everyone, that stops
being a restriction and certifications need their own check.

The lessons of every skill a certification maps to are restricted the same way, wherever they are
opened from. The build works out which ones from the mappings: it marks them `signInRequired` in
the catalog and writes them to the private bundle, and the API serves them
(`GET /api/skill-mastery/lessons/:skillId`). Mapping a skill whose lesson was public therefore makes
it restricted; delete the old public file from the bucket
([production.md](production.md#files-removed-from-the-site)). Skill names and descriptions stay public.

## Practice exams

`services/api/src/certifications/`; contracts in `packages/api-contracts/src/certifications.ts`.

| Mode | Questions | Time | Drawn from |
| --- | --- | --- | --- |
| Mock exam | The blueprint's count (CLF-C02: 65) | The exam's limit (90 min) | Every domain, by official weight |
| Diagnostic | 20 | In proportion to the full exam | Every domain, by official weight |
| Domain quiz | 10 | Untimed | One domain |
| Weak-areas quiz | 15 | Untimed | The objectives answered below 80% so far |

In every mode there are no hints, no reference panel and no feedback until the exam is submitted.
Practice with feedback after each question is the skill's own Learn & Practice.

### Selection (`select-exam.ts`)

- A question belongs to one objective and one domain: the first objective, in syllabus order,
  that maps its skill at the required depth.
- Each domain supplies its share by official weight (largest-remainder rounding, so the counts
  add up). CLF-C02's 24/30/34/12 gives 16/19/22/8 of 65.
- Within a domain the objectives take turns, so none is left out.
- At most one question per family: two variants of one concept never appear together.
- Families and questions the learner has been asked least come first, so a second mock exam
  uses new concepts while the bank allows, and then the least-seen ones.
- The draw is seeded by the attempt id: deterministic, testable, and not something a client can
  influence or repeat until it gets an easy one.

### Rules the server enforces

- The questions are drawn once, when the attempt is created, and stored with it. A retried
  create (same `clientRequestId`) returns the same attempt.
- One open attempt per certification. Starting another returns 409, so a draw cannot be
  abandoned and redrawn.
- While an attempt is open, responses hold the questions and the learner's own saved answers.
  Answer keys, explanations, hints and per-question results are only in responses for a
  submitted attempt. Options are in an order of the attempt's own.
- The deadline is set by the server and never moves. An answer arriving after it is refused
  (`session-expired`); the attempt is then graded as of the deadline with the answers saved in
  time, whenever it is next read. The browser's clock is only a display.
- A question is correct only when exactly the correct options are selected. There is no partial
  credit in an exam (practice does give it), and an unanswered question is incorrect.
- Grades are stored when the attempt is graded. Later content changes never change a past
  score; a question that changed since is shown in the review without its text.
- An attempt records the certification version and content version it was drawn from.
- Writes use optimistic concurrency, so answers saved from two tabs or devices cannot silently
  overwrite each other.
- An attempt can only be read through its owner; another user's id is reported as not found.

### What a result is, and is not

A result is the share of PracStack's own questions answered correctly, overall, per domain and
per objective, with the lesson and practice to go to for each weak objective.

A full mock exam is also compared with a **practice benchmark** (CLF-C02: 75% correct). This is
PracStack's yardstick. It is not the provider's passing score: real exams report a scaled score,
include unscored questions, and are not graded as a percentage. The interface says so wherever
the benchmark appears, and shows no scaled score, pass prediction or readiness percentage.

### Storage

Attempts are account records (`AccountStore`): `CATTEMPT#<id>` and `CAREQ#<clientRequestId>` in
the user's partition on DynamoDB, `certificationAttempts` in the local file store. An attempt
holds question ids, saved answers and grades, never question text.

## The web app

`apps/web/src/app/features/certifications/`.

| Route | Page |
| --- | --- |
| `/certifications` | Catalog: exam status, what PracStack offers, objectives covered, your practice exams |
| `/certifications/:id` | Exam facts and official sources, the syllabus with coverage and your results per objective, practice exams and history |
| `/certifications/:id/exams/:attemptId` | The exam (one question at a time, navigator, mark for review, autosave, countdown), and after submission the result and review |

Every page needs an account (or local mode); signed-out visitors are sent to sign-in and returned
to the page they asked for.

Accessibility: the exam is fully usable from the keyboard; moving to a question moves focus to
it; the navigator names each question's state in words ("Question 3, answered, marked for
review") and marks review with a shape as well as a color; time left is announced at 10, 5 and 1
minutes; nothing needs dragging.

## Adding a certification

1. Read the official exam guide **now** and record it in
   [certification-expansion/objective-sources.md](certification-expansion/objective-sources.md).
2. Add `content/src/certifications/<id>.ts` with every official objective, as `planned`, mapping
   any existing skills at their honest depth. Register it in `index.ts`.
3. Run `npm run certifications:report` and read the gaps.
4. Write the skills (lessons and questions) following
   [certification-expansion/authoring.md](certification-expansion/authoring.md), checking with
   `npm run content:check-track -- <track>`.
5. When the report shows every objective covered, add `mockExam` and set `availability:
   'available'`. If the build accepts it, it is true.

Performance-based exams (CKA, CKAD, RHCSA) mark their objectives `requiresHandsOn`. Until real
labs exist they can be `in-progress` at most, and the syllabus shows hands-on coverage as
missing. CKA and CKAD are listed this way: every competency has lessons and practice questions,
none has a lab, so 0 objectives count as fully covered and no practice exam is offered. Their
`level` is `performance-based` (the provider publishes no level), and `availabilityNote` replaces
the general "being written" note with the real reason: the exam is solved on live clusters and
PracStack has none.
