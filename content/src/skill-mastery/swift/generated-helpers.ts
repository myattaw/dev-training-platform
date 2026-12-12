import type { QuestionSource } from '@pracstack/content-model';

/**
 * Small helpers shared by the Swift generated versions (generated-*.ts):
 * Swift's own formatting of the values the programs print, and the
 * hand-written outputs each template must not repeat.
 */

/** Swift source with `\(...)` interpolations kept as written. */
export const sw = String.raw;

/** How `print` shows an `[Int]` (or an `ArraySlice<Int>`). */
export const ints = (xs: readonly number[]): string => `[${xs.join(', ')}]`;

/** How `print` shows a `[String]`: every element in quotes. */
export const strs = (xs: readonly string[]): string => `[${xs.map((s) => `"${s}"`).join(', ')}]`;

/** Swift source for a `[String]` literal. */
export const strLiteral = strs;

/**
 * How Swift prints a `Double`: the shortest text that round-trips, like
 * JavaScript, but whole numbers keep `.0`. Only used for small values with
 * short binary fractions (halves, quarters, ...), where both agree exactly.
 */
export const dbl = (x: number): string => (Number.isInteger(x) ? `${x}.0` : String(x));

/** "a", "a and b", "a, b and c". */
export const list = (items: readonly string[]): string =>
  items.length <= 1
    ? (items[0] ?? '')
    : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;

/** The outputs of a family's hand-written predict-output questions (never reused). */
export const written = (questions: readonly QuestionSource[], family: string): string[] =>
  questions.flatMap((q) =>
    q.family === family && q.format === 'predict-output' ? [q.answer.output] : [],
  );

/**
 * Ids for a second (third, ...) template of the same family: generatedOutputs
 * numbers versions by candidate, so each template gets its own id prefix.
 */
export const tagged = (tag: string, questions: readonly QuestionSource[]): QuestionSource[] =>
  questions.map((q) => ({ ...q, id: q.id.replace('-gen-', `-gen-${tag}`) }));

/** Integer `/` in Swift: truncates toward zero. */
export const idiv = (a: number, b: number): number => Math.trunc(a / b);

/** Integer `%` in Swift: the sign of the left operand (same as JavaScript). */
export const irem = (a: number, b: number): number => a % b;
