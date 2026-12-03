# Learning experience: lessons, references and Knowledge Check

Skill Mastery teaches as well as tests: each skill can have a short lesson, the lesson is the
reference beside every practice question, and a Knowledge Check measures what a learner can do
on their own. Everything is authored and checked offline; nothing is generated at run time.

How to write lessons: [lesson-authoring.md](lesson-authoring.md). Scoring: [scoring.md](scoring.md).

## Content model

`packages/content-model/src/lesson.ts`. A lesson belongs to one skill id and has a version:

| Section                             | Purpose                                                                  |
| ----------------------------------- | ------------------------------------------------------------------------ |
| `summary`, `objectives`, `versions` | What the skill is, what the learner will be able to do, versions covered |
| `introduction`                      | The lesson: paragraphs, lists, code, tips and warnings                   |
| `concepts`, `syntax`                | Key ideas and the shape of constructs                                    |
| `examples`                          | Worked examples: goal, code, reasoning as steps                          |
| `mistakes`                          | Misconception, why it happens, the fix (wrong and right code)            |
| `api`, `patterns`, `docs`           | API reference, real-application usage, official documentation            |

Prerequisites come from the skill (`Skill.prerequisites`); objectives from the skill when it
has them, otherwise from the lesson. Reading time is computed from the actual words and lines
of code. All text is structured data rendered by interpolation: no HTML, no `innerHTML`.

### Validation (content build)

- `validateLessons` (`lesson-validate.ts`): the skill exists; required sections are present; the
  inline-text rules of questions apply (no Markdown, no empty code spans, no invisible
  characters); links are https on an allow-list of official documentation hosts; and a lesson
  never repeats a question of its skill (its code, or a hint or explanation sentence of 40+
  characters), so the reference teaches without handing out answers.
- Code (`content/src/checks/lesson-code.ts`): every sample becomes a synthetic question for the
  existing checkers. TypeScript and Angular samples are compiled (strict, strict templates) in
  the build, and run when they state an `output`. Java, Python, Swift and C# samples are
  compiled and run by the real runners (`lesson-code.spec.ts`, Docker). `fragment` samples and
  languages without a checker (SQL, HTML, CSS, YAML, Power Fx) are reviewed by hand.
- `check-doc-links.ts` (authoring aid, uses the network) fetches every documentation link and
  detects single-page sites' fallback pages.

### Serving

Public, static and immutable: `lessons/<skill>@<version>.json` next to the other public content,
plus `lesson: { version, readingMinutes }` on the skill in the track catalog. A skill without
that field has no lesson, and the UI never shows a lesson link or panel for it. No new
infrastructure or recurring cost. Lessons are covered by the private-content leak check like
everything else in the web build.

## Pages

| Route                                                 | What it shows                                                                                                                                                               |
| ----------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/skills/:tech/:skill`                                | Introduction: objectives, prerequisites (with mastery), reading time; Read lesson, Start/Continue Learn & Practice, Knowledge Check. Results, independent result, hint use. |
| `/skills/:tech/:skill/lesson`                         | The lesson with a table of contents and next steps. Public.                                                                                                                 |
| `/skills/:tech/:skill/practice`                       | Learn & Practice (unchanged URL).                                                                                                                                           |
| `/skills/:tech/:skill/practice?mode=check&check=<id>` | Knowledge Check (the id keeps reloads in the same check).                                                                                                                   |
| `/skills/:tech/:skill/check/:checkId`                 | Knowledge Check review.                                                                                                                                                     |

The lesson is optional, and "Already know this?" leads straight to practice or a check. Until a
learner has opened a skill's lesson or answered any of its questions, the skill page's practice
buttons first ask "Read the lesson first?" (Read lesson / Practice anyway; Escape just closes it).
Opened lessons are remembered in the browser (`pracstack:lessons-opened`), so another device may
ask once more. The Knowledge Check never asks.

### Reference panel

On screens 1100 px and wider, practice shows the question and the reference side by side,
about 65 / 35. The learner can hide the column; the choice is remembered (`localStorage`,
`pracstack:practice-reference`). On narrower screens, and for SQL questions (whose IDE-style
workspace needs the full width), the reference is a drawer opened from the header and closed with
the close button or Escape. Sections are tabs (arrow keys, Home, End); search appears once a
lesson has enough entries to need it. The panel only exists when the skill has a lesson.

## Learn & Practice and Knowledge Check

|                        | Learn & Practice                                                                          | Knowledge Check                                                                                                                                   |
| ---------------------- | ----------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| Reference panel        | Yes; starts closed. Opening it while answering reduces that question's gain like one hint | Hidden                                                                                                                                            |
| Hints                  | Yes; each reduces the gain (unchanged)                                                    | Not available (the API refuses)                                                                                                                   |
| Feedback               | After each answer: result, correct answer, explanation, what to review                    | Only in the review at the end                                                                                                                     |
| Live mastery, tier, XP | Shown                                                                                     | Hidden while answering (they would reveal results)                                                                                                |
| Questions              | Unseen first; missed ones return for review; repeats once everything is seen              | Only questions never answered (in either mode): unseen concepts first, then unseen variants of concepts answered before. Never a repeat or review |
| Length                 | Open-ended                                                                                | 5 questions (fewer if fewer unseen questions are left; none left: the check can't start, and the page says why)                                   |
| Scoring                | Existing rules                                                                            | Existing rules, always hint-free                                                                                                                  |

Opening the reference while answering a question costs as much as one hint for that answer
(`referenceUsed` in the answer request, recorded on the attempt; it stacks with hints, and like a
hint the answer no longer counts toward promotion or reaching 100). Any moment it is visible
counts, even if it is closed before submitting; it starts closed and only stays open if the
learner keeps it open. The page reports it, so it is an honest signal, not proof. Hints are the
answer-revealing help, recorded per
answer as before (`hintsUsed`) and summarized on the skill page ("Answered with hints").
Knowledge Check results are kept apart: `MasteryRecord.knowledgeCheck` (completed, last result,
best percentage), shown on the skill page and in the review.

Each mode has its own open question (`OPEN#<skill>` and `OPEN#<skill>#check`), so starting a
check never discards or rerolls the open practice question, and vice versa.

A Knowledge Check is a self-assessment, not a proctored exam: the page says so.

### Sounds

Practice plays a short chime after each answer: a rising pair when correct, a softer one when
partly correct, a gentle low pair (never a buzzer) when wrong, and an arpeggio when the skill is
mastered. A Knowledge Check plays nothing per answer (that would give the result away), only a
chime when it is complete. The tones are synthesized with the Web Audio API (`SoundEffects`):
no audio files, no dependency. The Sound button in the practice header turns them off; the
choice is remembered (`pracstack:sound`). Browsers allow audio only after a click or key press,
which submitting an answer always is.

### Scoring changes

None to the algorithm or its configuration (`DEFAULT_SCORING_CONFIG` is unchanged). A check
answer goes through `applyAttempt` exactly like a hint-free practice answer. Full mastery (100)
already requires three first-time, hint-free correct answers in a row at Advanced or Expert,
so it rests on independent answers; worked examples and the reference are not the answer to any
question (validated), and hints reduce gains as before.

All new stored fields are optional (`mode`, `checkId`, `checkLength` on tokens; `mode`,
`checkId`, `submitted` on attempts; `knowledgeCheck` on mastery records). Existing records read
as practice; no migration is needed. Tests cover both (`knowledge-check.spec.ts`,
`progress-store.spec.ts` against memory and DynamoDB Local).

## Header: question difficulty vs learner level

The practice header used to show "Difficulty: Elementary" after a miss while the question said
Intermediate. Both were right: the header showed the learner's tier for the next questions
(after the answer moved it down), the badge the question's own difficulty. The header now shows
**This question** (never changes), **Your level** (before answering) or **Next questions** (after
an answer, with "↓ down from Intermediate"), mastery as N/100, and the session's answered,
correct, streak and XP.

## Roadmaps and job preparation

- Roadmap topic details list how many skills have a lesson; each skill row links its lesson.
  Recommended practice and related assignments were already there.
- Skills in job role paths, the Job Description Analyzer and saved plans show the sequence
  1. Lesson, 2. Practice, 3. Knowledge Check; the path's assignments are the apply step. No new
     progress system: statuses come from the same mastery records.
