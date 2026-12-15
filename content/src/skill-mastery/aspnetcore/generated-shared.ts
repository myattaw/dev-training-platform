import type { QuestionSource } from '@pracstack/content-model';
import { generatedOutputs, type GeneratedOutputs } from '../generated';

/**
 * Shared pieces of the generated ASP.NET Core output questions (see ../generated.ts).
 * Programs are built with `web()` from ./builders, exactly like the hand-written
 * questions, and the build runs every version in the real C# runner.
 */

/** The prompt of the hand-written HTTP questions (builders.ts `WEB_PROMPT`). */
const WEB_PROMPT =
  'This C# program starts a real ASP.NET Core app on the loopback address and sends it HTTP requests. What does it print?';
const PROGRAM_PROMPT = 'What does this C# program print?';

type Spec<P> = Omit<GeneratedOutputs<P>, 'language' | 'question'>;

/** Versions of a family whose programs host a real app (the HTTP prompt). */
export const webOutputs = <P>(spec: Spec<P>): QuestionSource[] =>
  generatedOutputs({ ...spec, language: 'csharp', question: WEB_PROMPT });

/** Versions of a family of plain programs ("What does this C# program print?"). */
export const programOutputs = <P>(spec: Spec<P>): QuestionSource[] =>
  generatedOutputs({ ...spec, language: 'csharp', question: PROGRAM_PROMPT });

/** "a, b and c". */
export const list = (items: readonly string[]): string =>
  items.length <= 1
    ? (items[0] ?? '')
    : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;

/** Capitalizes the first letter of a sentence. */
export const sentence = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

/** A C# string literal for simple text (no escapes needed in these templates). */
export const str = (s: string): string => `"${s}"`;

/** One sentence per note: "A. B. C." */
export const sentences = (notes: readonly string[]): string =>
  notes.map((n) => `${sentence(n)}.`).join(' ');

/** "a, b or c". */
export const listOr = (items: readonly string[]): string =>
  items.length <= 1
    ? (items[0] ?? '')
    : `${items.slice(0, -1).join(', ')} or ${items[items.length - 1]}`;
