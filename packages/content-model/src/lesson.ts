import type { CodeSnippet } from './skill';

/**
 * Lessons: short, original learning material for one skill, shown before
 * practice ("Read lesson") and beside it (the reference panel).
 *
 * Lessons are public. They teach the concepts a skill's questions test, but
 * never contain the questions themselves, their answers or explanations (the
 * content build rejects a lesson that repeats a question's code or private
 * text). They are structured data, never HTML: every client renders text with
 * interpolation, so a lesson cannot inject markup or script.
 *
 * Text fields are plain text where `backticks` render as inline code (the same
 * convention as questions). Code is compiled, and run when an `output` is
 * given, by the same checkers as questions (content/src/checks/lesson-code.ts).
 */

/** A code sample in a lesson. */
export interface LessonCode extends CodeSnippet {
  /**
   * What the code prints when run (TypeScript, Java, Python, Swift, C#). When
   * set, the build runs the code and compares.
   */
  readonly output?: string;
  /**
   * `false` for a fragment that is not meant to compile on its own (a single
   * template line, a method body). Everything else in a checked language must
   * compile.
   */
  readonly check?: false;
}

export type LessonBlock =
  | { readonly kind: 'paragraph'; readonly text: string }
  | { readonly kind: 'list'; readonly items: readonly string[] }
  | { readonly kind: 'code'; readonly code: LessonCode; readonly caption?: string }
  | { readonly kind: 'note'; readonly tone: 'tip' | 'warning'; readonly text: string }
  /**
   * A diagram in Mermaid syntax (flowchart, sequence diagram and so on), drawn
   * in the browser. `caption` describes it in words: it is the text
   * alternative for screen readers and is shown under the drawing.
   */
  | { readonly kind: 'diagram'; readonly mermaid: string; readonly caption: string };

/** One idea, explained in a sentence or three, optionally with a small sample. */
export interface LessonConcept {
  readonly term: string;
  readonly text: string;
  readonly code?: LessonCode;
}

/** The shape of a construct: what to type, with a short note. */
export interface LessonSyntax {
  readonly title: string;
  readonly code: LessonCode;
  readonly text?: string;
}

/** A worked example: a goal, the code, and the reasoning step by step. */
export interface LessonExample {
  readonly title: string;
  readonly goal: string;
  readonly code: LessonCode;
  readonly steps: readonly string[];
}

/** A mistake learners make, why it happens, and the fix. */
export interface LessonMistake {
  readonly title: string;
  /** What goes wrong and why (the misconception). */
  readonly text: string;
  readonly wrong?: LessonCode;
  readonly right?: LessonCode;
}

/** An API, method, directive or keyword the skill uses. */
export interface LessonApiEntry {
  readonly name: string;
  /** Short signature or usage, shown as code. */
  readonly signature?: string;
  readonly summary: string;
}

/** How the skill is used in real applications. */
export interface LessonPattern {
  readonly title: string;
  readonly text: string;
  readonly code?: LessonCode;
}

/** Official documentation (allow-listed hosts, https only). */
export interface DocLink {
  readonly title: string;
  readonly url: string;
}

/** What an author writes. */
export interface LessonSource {
  /** The skill this lesson belongs to (stable id). */
  readonly skillId: string;
  /** Increment when the content changes meaningfully. */
  readonly version: number;
  /** One sentence: what the skill is and why it matters. */
  readonly summary: string;
  /**
   * Learning objectives, when the skill does not already define them
   * (`Skill.objectives` wins when both exist).
   */
  readonly objectives?: readonly string[];
  /** The lesson itself: concise and practical. */
  readonly introduction: readonly LessonBlock[];
  readonly concepts: readonly LessonConcept[];
  readonly syntax?: readonly LessonSyntax[];
  readonly examples: readonly LessonExample[];
  readonly mistakes: readonly LessonMistake[];
  readonly api?: readonly LessonApiEntry[];
  readonly patterns?: readonly LessonPattern[];
  readonly docs: readonly DocLink[];
  /** Versions the content is written for, e.g. `Angular 20 and later`. */
  readonly versions: string;
}

/** What is published: the source plus what the build derives. */
export interface Lesson extends Omit<LessonSource, 'objectives'> {
  readonly technologyId: string;
  /** Skill objectives, else the lesson's own. */
  readonly objectives: readonly string[];
  /** Estimated reading time, from the actual content (words and code lines). */
  readonly readingMinutes: number;
}

/** Catalog entry: which skills have a lesson (so the UI never advertises a missing one). */
export interface LessonSummary {
  readonly version: number;
  readonly readingMinutes: number;
  /**
   * A certification uses this lesson, so it is not a public file: the API serves it to
   * signed-in (invited) users. Set by the build from the certification mappings.
   */
  readonly signInRequired?: true;
}

export const lessonFile = (skillId: string, version: number): string =>
  `lessons/${skillId}@${version}.json`;

/** Reading speed for prose, and the time a line of code costs to read. */
const WORDS_PER_MINUTE = 200;
const WORDS_PER_CODE_LINE = 4;

const words = (text: string): number => text.split(/\s+/).filter(Boolean).length;
const codeWords = (code: LessonCode | undefined): number =>
  code ? code.source.split('\n').filter((l) => l.trim() !== '').length * WORDS_PER_CODE_LINE : 0;

/** Every piece of prose in a lesson, for reading time, search and leak checks. */
export function lessonTexts(lesson: LessonSource): string[] {
  const texts: string[] = [lesson.summary, ...(lesson.objectives ?? [])];
  for (const b of lesson.introduction) {
    if (b.kind === 'paragraph' || b.kind === 'note') texts.push(b.text);
    else if (b.kind === 'list') texts.push(...b.items);
    else if (b.caption) texts.push(b.caption);
  }
  for (const c of lesson.concepts) texts.push(c.term, c.text);
  for (const s of lesson.syntax ?? []) texts.push(s.title, s.text ?? '');
  for (const e of lesson.examples) texts.push(e.title, e.goal, ...e.steps);
  for (const m of lesson.mistakes) texts.push(m.title, m.text);
  for (const a of lesson.api ?? []) texts.push(a.name, a.signature ?? '', a.summary);
  for (const p of lesson.patterns ?? []) texts.push(p.title, p.text);
  return texts.filter((t) => t !== '');
}

/** Every code sample in a lesson, with a path for error messages. */
export function lessonCode(lesson: LessonSource): { path: string; code: LessonCode }[] {
  const out: { path: string; code: LessonCode }[] = [];
  lesson.introduction.forEach((b, i) => {
    if (b.kind === 'code') out.push({ path: `introduction[${i}]`, code: b.code });
  });
  lesson.concepts.forEach((c, i) => {
    if (c.code) out.push({ path: `concepts[${i}]`, code: c.code });
  });
  (lesson.syntax ?? []).forEach((s, i) => out.push({ path: `syntax[${i}]`, code: s.code }));
  lesson.examples.forEach((e, i) => out.push({ path: `examples[${i}]`, code: e.code }));
  lesson.mistakes.forEach((m, i) => {
    if (m.wrong) out.push({ path: `mistakes[${i}].wrong`, code: m.wrong });
    if (m.right) out.push({ path: `mistakes[${i}].right`, code: m.right });
  });
  (lesson.patterns ?? []).forEach((p, i) => {
    if (p.code) out.push({ path: `patterns[${i}]`, code: p.code });
  });
  return out;
}

/** Minutes to read a lesson (at least 1), from its words and lines of code. */
export function readingMinutes(lesson: LessonSource): number {
  const total =
    lessonTexts(lesson).reduce((n, t) => n + words(t), 0) +
    lessonCode(lesson).reduce((n, c) => n + codeWords(c.code), 0);
  return Math.max(1, Math.round(total / WORDS_PER_MINUTE));
}
