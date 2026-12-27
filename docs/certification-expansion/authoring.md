# Authoring certification content

How to write the lessons and questions behind a certification path. Read this with
[../lesson-authoring.md](../lesson-authoring.md) and [../content.md](../content.md), which still
apply in full.

## How a certification is built

A certification (`content/src/certifications/<id>.ts`) is a list of official objectives. Each
objective points at **Skill Mastery skills**; the lessons and questions belong to the skills, not
to the certification. That keeps one copy of each concept, lets a skill serve several
certifications at different depths, and means everything a certification needs (lessons, Learn &
Practice, Knowledge Checks, mastery) already works for it.

So authoring for a certification means authoring skills:

| Piece     | File                                                        | Rule of thumb                          |
| --------- | ----------------------------------------------------------- | -------------------------------------- |
| Skill     | `content/src/skill-mastery/<track>/track.ts`                | One skill per official task statement  |
| Questions | `content/src/skill-mastery/<track>/<file>.ts`               | 20 or more, in 10 or more families     |
| Lesson    | `content/src/lessons/<track>/<file>.ts`                     | One per skill, 6 to 12 minutes         |

## Sources and originality

- Work from the **official exam guide's public objectives** (recorded in
  [objective-sources.md](objective-sources.md)) and from official product documentation.
- Everything is original: your own explanations, scenarios, names and numbers. Never reproduce
  exam items, exam-dump material, vendor course text or documentation prose.
- A fact that changes (a price, a limit, a plan name, a service name) is either left out, stated
  as a relationship ("cheaper than", "the lowest-cost class"), or checked against the current
  official page before it is written. When a service was renamed, use the current name and
  mention the old one once if learners will still meet it.
- If you cannot verify something, leave it out. Do not guess.

## Lessons

The model is `LessonSource`. For a certification skill a lesson must let a newcomer answer every
question of the skill without another website:

- `introduction`: the explanation itself, from first principles. Define each term the first time
  it appears. Use lists for comparisons, and a `diagram` block (Mermaid) where a picture helps.
- `concepts`: every service or idea the objective names, one entry each: what it is, what it is
  for, and what distinguishes it from its neighbors.
- `examples`: two to four worked scenarios: a goal, an artifact (a comparison, a configuration,
  a cost calculation, a decision written out, as a `text` or `json`/`yaml` fragment), and the
  reasoning in steps.
- `mistakes`: three to five real misconceptions with the correction.
- `patterns`: how it is used in practice (optional).
- `docs`: official documentation only (allow-listed hosts), as optional further reading.
- `versions`: what the lesson is current for, e.g. `AWS services and exam guide CLF-C02 as of December 2026`.

A lesson must **not** reuse a question's scenario, numbers, hint or explanation text (the build
rejects copied text of 40+ characters). Teach the idea with different examples.

## Questions

Use the builders in `content/src/skill-mastery/aws-foundations/builders.ts`:

- `scenarioFamily(id, difficulty, hint, variants)`: single answer, exactly **4** options
  (`correct` plus 3 `wrong`).
- `selectFamily(id, difficulty, hint, variants)`: multiple response, **5 or 6** options with 2 or
  3 `right`. The builder appends "(Select TWO.)"; do not write it yourself.

Ids: the family id starts with the skill id (`awsf-compute-instance-families`); variant keys are
short kebab-case. Ids are permanent.

### What a family is

A family is **one concept**; its variants are different situations that test it. Two variants of
a family never appear in the same mock exam, and practice prefers unseen families. So:

- different concepts go in different families;
- a variant must change the situation and usually the answer, not swap a noun. Rewording a stem
  is not a new question.

### Quality rules (checked by `check-track.ts` where possible)

1. **One defensible answer.** State every condition the answer depends on. If two options could
   be argued, fix the stem. For "best" questions say best by what (lowest cost, least operational
   effort, most secure).
2. **Distractors are real misconceptions**: the neighboring service, the right idea at the wrong
   layer, the common confusion. No joke options, no invented service names.
3. **No giveaways.** Options are similar in length and grammar; the correct one is not the only
   detailed one. No "all of the above" or "none of the above". Do not repeat a stem keyword only
   in the correct option.
4. **Explanations teach.** `why` says why the answer is right and why each tempting option is
   wrong, in at least 25 words.
5. **Hints point at the reasoning**, never at the answer.
6. **Difficulty** 1 to 5, relative to the objective: 1 recognize a definition, 2 pick the
   service for a plain need, 3 choose between close options in a scenario, 4 combine two ideas or
   weigh a stated constraint, 5 a scenario with several constraints where two options are nearly
   right and a precise distinction decides. Adaptive practice needs every tier, so each skill
   has **at least 2 questions at every difficulty, at least 7 at difficulties 4 and 5 together,
   and at least 15 in all**. A harder question is a harder situation, never an obscure fact from
   outside the objective and never an existing question relabeled.
7. **Mix of formats**: about a quarter of a skill's questions multiple response.
8. **Stay in scope.** Test what the objective's level asks: a foundational exam recognizes and
   chooses; it does not configure or troubleshoot.
9. Plain text with `backticks` for literal names only. No Markdown. American English.

## Checking your work

```
npx tsx content/scripts/check-track.ts <track> [<skill-id> ...]   # structure, lessons, bank audit
npx tsx content/scripts/check-doc-links.ts <skill-id> [...]       # lesson links resolve (network)
npx prettier --write <your files>
```

Both checks must report 0 errors. `npm run content:build` runs the same validation for
everything, and `npm run certifications:report` rewrites the coverage reports.

## Associate-level exams (apply and troubleshoot)

A foundational exam recognizes and chooses; an associate exam applies. For skills mapped at
`apply` or `troubleshoot`:

- **Most questions carry an artifact** in `code`: an SDK call, an IAM or key policy, a
  CloudFormation or SAM template, a task definition, a Dockerfile, a log excerpt, a metric
  description, an error message, an HTTP exchange. The question asks what it does, why it fails,
  or how to change it. Use `plain(...)`, `json(...)` or `yaml(...)` from
  `content/src/skill-mastery/helpers.ts` so the artifact is shown and not compiled (application
  code in any language goes in `plain`). Keep artifacts short and realistic, with invented names
  and the documentation account id `123456789012`.
- `configBlankFamily` (fill in a configuration keyword) is available for the few places where
  one exact keyword is the point; accepted answers must list every correct spelling.
- Troubleshooting questions give the evidence and ask for the cause or the next step; the stem
  must contain everything needed to rule out the other options.
- Lessons use the same kinds of artifacts in their worked examples (`text`, `json`, `yaml`
  helpers in `content/src/lessons/helpers.ts`), with different names and values from the
  questions.
- Stay inside the candidate's role as the exam guide defines it. For DVA-C03 the guide puts
  designing architectures, designing CI/CD pipelines, administering IAM users, selecting
  foundation models, prompt engineering, designing RAG architectures and designing AI safety
  frameworks out of scope: a developer uses and configures these, and questions should too.
- Targets per skill: 22 or more questions in 12 or more families, about a quarter multiple
  response, and a spread near 2 / 4 / 7 / 6 / 3 across difficulties 1 to 5.

## Architecture exams (design from requirements)

For design-level skills (SAA-C03 and similar), the question is a decision, not a fact:

- The stem states the **requirements and constraints** that decide the answer (availability
  target, recovery objectives, traffic pattern, data size, compliance rule, team skills, budget
  priority) and says what "best" is measured by: lowest cost, least operational overhead, highest
  availability, lowest latency. Without that, several designs are defensible.
- Distractors are designs that **work but miss one stated constraint** (too expensive, a single
  point of failure, more to operate, slower), or that fit a neighboring requirement. The
  explanation names the constraint each one misses.
- Artifacts are requirement lists, short architecture descriptions, route tables and security
  group rules, policy fragments, metric summaries and cost comparisons with invented, clearly
  illustrative numbers (never real prices), built with `plain(...)`, `json(...)` or `yaml(...)`.
- Lessons carry at least one Mermaid `diagram` of an architecture and worked examples that go
  from requirements to a design, step by step, including the option that was rejected and why.
- An architect chooses and configures at design level. Deep implementation detail (SDK calls,
  pipeline syntax, the developer tools the guide lists as out of scope) belongs elsewhere.

## Practical technology tracks (no certification)

Tracks such as Docker and Kubernetes teach a tool, not an exam outline. The same rules apply,
with these additions:

- The skill's description and objectives in `track.ts` are the scope. Cover every item they
  name, from first principles, for a developer who has not used the tool.
- PracStack has no sandbox for these tools, so nothing is run. **Every question is built around
  an artifact** in `code`, made with `plain(...)` or `yaml(...)`: a Dockerfile, a Compose file,
  a manifest, a command line, command output, a log excerpt. It asks what the artifact does,
  why it fails, what the command prints or changes, or how to change it to meet a requirement.
  Commands and output must be exactly what the real tool accepts and prints; where you cannot
  confirm exact output, describe it in words so that no answer depends on the wording.
- Lessons show the same kinds of artifacts in worked examples (with different names and values
  from the questions) and say plainly that the learner should run the commands on their own
  machine: reading is not a substitute for doing.
- Prefer current tooling and syntax (for Docker: `docker compose`, BuildKit, the Compose
  Specification without a top-level `version`), and mention an older form only so the learner
  recognizes it.
- Link to the tool's official documentation only.
- Targets per skill: 24 or more questions in 13 or more families, about a quarter multiple
  response, every difficulty tier present, at least 7 at difficulties 4 and 5.
