# Skill Mastery scoring

PracStack's own algorithm, implemented in `packages/scoring`. It is pure and deterministic:
`applyAttempt(state, attempt, config)` always gives the same result, so every score can be
recomputed and explained. **Scores are only ever computed on the server**; the browser displays
them. This is version 3 of the rules (`DEFAULT_SCORING_CONFIG.version`); see
[the audit](skill-mastery-audit.md) for why version 1 was replaced. Version 3 fixed learners
getting stuck: under version 2 a correct answer past a tier's cap earned nothing (even a missed
question finally answered correctly), and answers given with the reference open never moved the
tier up, so a learner could stay on capped Beginner questions.

## Goals

1. Three separate numbers, never mixed up:
   - **Difficulty tier**: how hard the next questions are (1 Beginner, 2 Elementary,
     3 Intermediate, 4 Advanced, 5 Expert);
   - **Mastery**: 0–100, how much the learner has _demonstrated_;
   - **Session progress**: answered, correct, streak and XP in the current sitting (browser only).
2. Difficulty changes gradually and predictably: one tier at a time, for a visible reason.
3. Mastery can't be farmed: easy questions only take you so far, and repeats earn little until a skill has nothing new left.
4. Mistakes cost something, but one slip never wipes out real progress.
5. Hints help without being free.
6. Everything tunable through one versioned config; XP is completely separate from mastery.

## Difficulty tiers

Every learner starts a skill at tier 1. The tier only moves after a run of answers:

| Event                                                                               | Effect        |
| ----------------------------------------------------------------------------------- | ------------- |
| 2 correct answers without a miss between, not repeats, at or above the current tier | up one tier   |
| The score reaches the current tier's cap (on a correct or partial answer)           | up one tier   |
| 2 incorrect answers in a row at or below the current tier                           | down one tier |

A correct answer given with a hint or the reference counts half toward promotion (so 4 of them
move the tier). A learner never moves down to a tier whose cap their score has reached: its
questions could hardly raise the score.

Both counters reset whenever the tier moves, so changes are never more than one tier at a time
and never happen on a single answer. Partial answers and repeats don't count
toward promotion; a miss on a question _above_ the tier doesn't count toward demotion. The answer
response reports `tierBefore` and `tierAfter`, and the practice page says "Up to Intermediate".

## Mastery gains and caps

A correct, hint-free answer earns the gain of the **question's** difficulty, in full up to that
difficulty's cap:

| Difficulty     | Gain | Score cap |
| -------------- | ---- | --------- |
| 1 Beginner     | 6    | 30        |
| 2 Elementary   | 7    | 50        |
| 3 Intermediate | 8    | 70        |
| 4 Advanced     | 9    | 90        |
| 5 Expert       | 10   | 99        |

Past the cap, a question still earns half (at least 1 point) the **first time it is answered
correctly**, whether it is new or was missed earlier. That happens once per question, so it can't
be farmed; other answers past the cap earn nothing. `cappedByTier` in the response marks both
cases, and the page explains them. Gains are then adjusted:

- **Hints**: × 1 with none, × 0.8 with one, × 0.5 with two or more. Opening the reference while
  answering counts as one more hint (so × 0.8 alone, × 0.5 with a hint), and the answer is not
  hint-free.
- **Repeats** (a question this learner has already answered correctly) while the skill still has
  questions they have never seen: × 0.5, and they don't count toward promotion or mastery. Once
  every question of the skill has been answered, repeats are all that is left, so they count in
  full (the API reports `repeat: false`); otherwise a learner who answered everything could be
  stuck below 100.
- **Partial** answers: × 0.5. They never lose points.
- **Streak bonus**: +1 per correct answer in a row from the 3rd, at most +3.
- Never more than 15 per answer.

## Incorrect answers

The loss grows with the score: 2 below 50, 3 from 50, 4 from 80; halved for a miss on a question
above the learner's tier, and halved again for the first miss after a streak of 3 or more (a
slip). Never more than 6 per answer.

**Checkpoints** at 50 and 80: once reached, the score never falls below them.

## Reaching 100

99 is the most the gains above can reach. 100 needs **3 correct answers in a row, first time
seen, hint-free, at difficulty 4 or 5, while the score is 90 or more**. After that the skill is
mastered for good: the score never drops below 90 and the skill stays "Mastered".

## What this looks like

A learner who answers every question correctly, first time, without hints, sees:

| Answer        | 1   | 2   | 3   | 4   | 5   | 6   | 7   | 8   | 9   | 10  | 11  | 12  | 13  |
| ------------- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Question tier | 1   | 1   | 2   | 2   | 3   | 3   | 4   | 4   | 5   | 5   | 5   | 5   | 5   |
| Mastery after | 6   | 12  | 20  | 29  | 40  | 51  | 63  | 75  | 88  | 99  | 99  | 99  | 100 |

That is the minimum: 13 answers. Mistakes, hints and repeats make it longer, as they should. The
test suite asserts this exact path.

## Choosing the next question

`services/api/src/practice/select-question.ts` picks from the skill's questions using the
learner's whole answer history. It is deterministic: the seed is
`learnerId|skillId|answers so far`, hashed (FNV-1a), and only breaks ties.

1. Prefer questions at the learner's tier; if none qualify, the nearest tier (easier first), with
   a note saying so.
2. Within that, prefer in order:
   1. a question from a **family** not seen yet (families group variants of one exercise);
   2. an unseen variant of a family not seen in the last few answers;
   3. a question answered **wrongly** at least 3 answers ago (**review**, labeled as such);
   4. any other unseen question.
3. Only when every question has been answered: **repeat** the least recently seen one, never one
   of the last two while another exists, labeled "Repeat" with a note that it counts in
   full.

Reloading the page returns the same unanswered question (no rerolls).

Multiple-choice options are shuffled for each serving (`shuffle-options.ts`, seeded by the
question token): a reload shows the same order, the next serving of the question another, so an
answer can't be remembered by its position. Option ids don't change, so grading and reviews are
unaffected. (Content builds also shuffle many questions' authored order; no option refers to
another by position.)

## XP

XP never decreases and does not affect mastery. Per answer:
`correct: 10 × difficulty`, `partial: 5 × difficulty` (both reduced by the hint and repeat
multipliers), `incorrect: 1 × difficulty`, minimum 1. Mastered skills still earn XP for practice.

## Existing learners

Each learner's state records the `configVersion` that produced it. `migrateState` upgrades a
version 1 state on read: the score, attempts, streaks, checkpoint and mastery are kept as they
were; the tier is derived from the old score band (0–24 → 1, 25–49 → 2, 50–69 → 3, 70–89 → 4,
90+ → 5). A version 2 state whose score has reached its tier's cap moves to the first tier whose
cap is above the score. No progress is lost and nothing has to be rewritten in the store.

## Changing the numbers

Edit or copy `DEFAULT_SCORING_CONFIG`, bump `version`, and run `npm test`. The test suite checks
the config is valid (`validateScoringConfig`, which also checks that 100 is reachable) and replays
2,000 random sessions, asserting the invariants: scores stay in 0–100, are integers, never drop
below a checkpoint, reach 100 only through mastery, correct and partial answers never lower the
score, incorrect answers never raise it, the tier moves at most one step per answer, mastery is
never lost, and results are deterministic.

## Knowledge Check

Knowledge Check answers use exactly these rules: they are scored as hint-free answers (hints
are not available in a check). Nothing in the configuration changed. Their results are also
kept separately, as independent performance, on the mastery record (`knowledgeCheck`: completed
checks, last result, best percentage). See [learning-experience.md](learning-experience.md).

A check draws only on questions the learner has never answered (`selectQuestion` with
`unseenOnly`): unseen concepts first, then unseen variants of concepts answered before, never a
repeat or a review question, so a check measures knowledge rather than memory of answers. Its
length (5, or the number of unseen questions if fewer) is fixed when it starts and stored on its
answers (`checkLength`). With no unseen question left, the API refuses to start one (409).
