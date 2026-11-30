# Learning experience: lessons, references, Knowledge Check

Status: implementation plan, written after inspecting the repository on 2026-11-30 (main at
`6ed3a20`). Sections are updated as each checkpoint lands.

## What exists today

| Area | Where | Notes |
| --- | --- | --- |
| Content authoring | `content/src/skill-mastery/<track>/*.ts` | Typed TypeScript; families of variants (`family.ts`) |
| Content model | `packages/content-model/src/skill.ts` | Technology → Topic → Skill → Questions; objectives and prerequisites already exist |
| Validation | `packages/content-model/src/validate.ts` + `content/src/checks/*` | Structure, plus real compilers/runtimes for TS, Angular, C#, Java, Python, Swift, SQL, PL/SQL |
| Public/private split | `packages/content-model/src/split.ts` (whitelist) | Questions are private in full; catalog is public |
| Serving | Static JSON under `/content/` (public), API reads private files | Leak check scans the web build for private strings |
| Practice | `services/api/src/practice/practice-service.ts` | Server-side tokens, hints, grading, scoring (`packages/scoring`) |
| Practice UI | `apps/web/.../skill-mastery/pages/practice` | Question card max 960px wide, right side of the page unused |
| Roadmaps | `content-model/roadmap.ts`, `ui/learning-roadmap.ts` | Topic graph on every technology page |
| Job preparation | `content-model/study-planner.ts`, `features/roles` | Plan items link to skills, challenges and scenarios |

Curriculum size: 19 tracks, 227 skills, 5,115 questions (Angular: 16 topics, 51 skills, 1,385).

## Plan (checkpoints, each a local commit)

1. **Question rendering audit.** Find the blank-option root cause, fix content and rendering,
   add build-time validation (empty/invisible labels, empty code spans, near-duplicates,
   zero-width characters), a full-catalog audit test across every generated variant, and
   regression tests. Fix the contradictory difficulty indicators in the practice header.
2. **Lesson model.** `Lesson` (versioned, keyed by skill id): objectives, prerequisites,
   introduction, key concepts, syntax, worked examples, common mistakes, API reference, usage
   patterns, documentation links, technology versions. Structured blocks only, never HTML.
   Validated (structure, link allowlist, reading time) and code examples compiled with the
   existing checkers. Published as public static JSON (`lessons/<tech>/<skill>@<v>.json`);
   the catalog says which skills have a lesson.
3. **Skill introduction.** The skill page becomes the introduction: description, mastery,
   prerequisites, objectives, reading time, Read lesson / Start practice / Resume /
   Knowledge Check. Practice links keep working unchanged.
4. **Reference panel.** Two-column practice layout (about 65/35), collapsible, persisted,
   searchable, a drawer on small screens. SQL workspace keeps its full width layout.
5. **Learn & Practice vs Knowledge Check.** Check mode: fixed number of questions, no hints,
   no references, results withheld until the end, then a review. Separate open-question
   pointer per mode (no rerolls). Independent results stored on the mastery record.
6. **Question quality.** Rebalance API-signature trivia in Angular; per-option feedback for
   wrong answers; longer explanations where they only repeat the answer.
7. **Content.** Angular first (every skill), then foundational skills for every other track.
   Only skills with a finished lesson show a lesson.
8. **Roadmaps and job preparation.** Topic details list lessons and next steps; plan items
   follow learn → practice → check → apply.
9. **Verification.** Unit, content, API and Playwright tests; production-build screenshots.

Constraints kept throughout: no AI at runtime, no new infrastructure or recurring costs, no
new dependencies, no changes to billing or authentication, no breaking data changes.
