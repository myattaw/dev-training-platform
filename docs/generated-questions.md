# Generated question versions

A skill has about 24 hand-written questions. Without more, a learner who answers them all only
gets repeats, and memorized answers start to work. Generated versions keep "What does this
program print?" questions fresh: the same program with different values and names, so every
version has a different answer.

No AI and no runtime generation: versions are produced by the content build, deterministically,
and checked like hand-written questions.

## How it works

`content/src/skill-mastery/generated.ts` exports `generatedOutputs(spec)`:

| Field       | Meaning                                                                                                             |
| ----------- | ------------------------------------------------------------------------------------------------------------------- |
| `family`    | The hand-written questions' family; versions join it (`<family>-gen-<n>`)                                           |
| `params(r)` | Values for one candidate, from a seeded generator (`r.int`, `r.pick`, `r.sample`, `r.chance`); `undefined` skips it |
| `render(p)` | `{ code, output, why, interesting? }` from those values                                                             |
| `exclude`   | Outputs of the hand-written questions: never reused                                                                 |
| `count`     | Versions to keep                                                                                                    |

The generator tries up to 25 candidates per version and keeps one only when its output and code
are new and `interesting` is not `false`. It fails the build if it cannot find `count`.

## Why the answers can be trusted

- `render` computes the output with the same semantics as the program (for Angular signals, a
  small simulation of the rules: lazy computed, equality cut-off, dynamic dependencies, version
  counting).
- The build then compiles and runs every generated program with the real toolchain, exactly like
  hand-written questions (`checks/typescript-snippets.ts`, `checks/angular-snippets.ts`, and the
  Docker checks for C#, Java, Python, SQL), and fails on any difference. Breaking a template on
  purpose makes the build list every affected version with the real output.
- The explanation is built from the same computation as the output, so its numbers and steps
  agree with the verified answer.

## Serving

Versions are ordinary family variants: practice serves unseen concepts first, then unseen
variants, so generated versions appear once the hand-written questions of a concept have been
seen, and Knowledge Checks can use them. Repeats only happen after every version is used up.

## Pilot (December 2026)

80 versions: Angular "Writable and computed signals" (`angular/generated-signals.ts`), TypeScript
primitive types and `typeof` narrowing (`typescript/generated.ts`).

## Writing a template

1. Pick a predict-output family whose idea survives new values (arithmetic, ordering, `typeof`,
   reactivity rules). Conceptual multiple-choice questions do not benefit: new names do not make
   a new question.
2. Keep the hand-written outputs in `exclude`.
3. Compute the output in `render` with real JavaScript where possible (`Number`, `toFixed`,
   `typeof`), or a faithful simulation.
4. Use `interesting: false` to drop versions that miss the point (nothing changes, no trap).
5. Build, then read the generated questions (`dist/private/skill-mastery/**`) before committing.
