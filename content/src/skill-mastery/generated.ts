import type { CodeSnippet, QuestionDifficulty, QuestionSource } from '@pracstack/content-model';
import { seededRandom } from './family';
import { text } from './helpers';

/**
 * Generated versions of "What does this program print?" questions: the same
 * program with different values and names, so a learner who runs out of
 * hand-written questions gets a new version instead of a repeat, and
 * memorized answers stop working.
 *
 * Correctness does not rest on the template:
 * - `render` returns the code, the output it expects, and an explanation
 *   built from the same values. The build runs every generated program with
 *   the real compiler and runtime (the same checks as hand-written questions:
 *   checks/typescript-snippets.ts, checks/angular-snippets.ts, and the Docker
 *   checks for the other languages), and fails if the program prints anything
 *   else. So the answer is verified, and the explanation, whose numbers come
 *   from the same computation, agrees with it.
 * - Versions are deterministic (seeded by the family id), so every build
 *   produces the same questions, and their ids stay stable.
 * - A version is dropped when its output repeats another version's output or
 *   one of the hand-written answers (`exclude`), or when its code repeats
 *   another's: every version kept has a different answer.
 */

export interface Rng {
  /** A whole number from `min` to `max`, both included. */
  int(min: number, max: number): number;
  pick<T>(items: readonly T[]): T;
  /** `count` different items, in random order. */
  sample<T>(items: readonly T[], count: number): T[];
  chance(probability: number): boolean;
}

export function rng(seed: string): Rng {
  const next = seededRandom(seed);
  const int = (min: number, max: number) => min + Math.floor(next() * (max - min + 1));
  return {
    int,
    pick: (items) => items[int(0, items.length - 1)]!,
    sample: (items, count) => {
      const pool = [...items];
      for (let i = pool.length - 1; i > 0; i--) {
        const j = int(0, i);
        [pool[i], pool[j]] = [pool[j]!, pool[i]!];
      }
      return pool.slice(0, count);
    },
    chance: (p) => next() < p,
  };
}

export interface Rendered {
  readonly code: string;
  readonly output: string;
  readonly why: string;
  /** `false` drops a version that does not exercise the idea (e.g. nothing ever changes). */
  readonly interesting?: boolean;
}

export interface GeneratedOutputs<P> {
  /** The family the versions join (the hand-written questions' family id). */
  readonly family: string;
  readonly difficulty: QuestionDifficulty;
  readonly language: CodeSnippet['language'];
  readonly hints: readonly string[];
  /** How many versions to keep. */
  readonly count: number;
  /** Values for one candidate version. Return `undefined` to skip a poor combination. */
  readonly params: (r: Rng) => P | undefined;
  readonly render: (p: P) => Rendered;
  /** Outputs of the hand-written questions of the family: never reused. */
  readonly exclude?: readonly string[];
  /** Prompt; defaults to "What does this program print?". */
  readonly question?: string;
}

/** Candidates tried per version kept, before giving up. */
const ATTEMPTS_PER_VERSION = 25;

export function generatedOutputs<P>(spec: GeneratedOutputs<P>): QuestionSource[] {
  const outputs = new Set((spec.exclude ?? []).map((o) => o.trim()));
  const codes = new Set<string>();
  const questions: QuestionSource[] = [];
  const attempts = spec.count * ATTEMPTS_PER_VERSION;
  for (let i = 0; i < attempts && questions.length < spec.count; i++) {
    const p = spec.params(rng(`${spec.family}#${i}`));
    if (p === undefined) continue;
    const { code, output, why, interesting } = spec.render(p);
    if (interesting === false) continue;
    const key = output.trim();
    if (outputs.has(key) || codes.has(code)) continue;
    outputs.add(key);
    codes.add(code);
    questions.push({
      // The candidate number, not the position: ids stay put when a template drops a candidate.
      id: `${spec.family}-gen-${i + 1}`,
      family: spec.family,
      version: 1,
      difficulty: spec.difficulty,
      format: 'predict-output',
      prompt: text(spec.question ?? 'What does this program print?'),
      code: { language: spec.language, source: code },
      answer: { output },
      hints: [...spec.hints],
      explanation: text(why),
    } as QuestionSource);
  }
  if (questions.length < spec.count)
    throw new Error(
      `generated ${spec.family}: only ${questions.length} of ${spec.count} distinct versions; widen the values`,
    );
  return questions;
}
