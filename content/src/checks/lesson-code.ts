import {
  lessonCode,
  type LessonCode,
  type LessonSource,
  type QuestionSource,
  type TrackSource,
} from '@pracstack/content-model';

/**
 * Lesson code is checked by the same compilers and runtimes as questions:
 * each sample becomes a question the existing checkers already understand,
 * in a synthetic track that is checked but never published.
 *
 * - A sample with an `output` becomes a predict-output question: it must
 *   compile, run and print exactly that.
 * - Any other TypeScript (and Angular) or C# sample must compile.
 * - Java, Python and Swift samples must compile and run without error (Java
 *   without a `main` method only compiles), like code shown with a question.
 * - `check: false` fragments, and languages without a checker (HTML, CSS,
 *   SQL, YAML, JSON, plain text), are reviewed by hand.
 */

const CHECKED = new Set(['typescript', 'csharp', 'java', 'python', 'swift']);

export const isCheckedLessonCode = (code: LessonCode): boolean =>
  code.check !== false && CHECKED.has(code.language);

const YES_NO = [
  { id: 'a', text: 'Yes, it compiles' },
  { id: 'b', text: 'No' },
];

function sampleQuestion(id: string, code: LessonCode): QuestionSource | undefined {
  if (!isCheckedLessonCode(code)) return undefined;
  const base = {
    id,
    version: 1,
    difficulty: 1,
    prompt: [{ kind: 'paragraph', text: 'Lesson sample.' }],
    hints: [],
    explanation: [{ kind: 'paragraph', text: 'Lesson sample.' }],
  } as const;
  const snippet = { language: code.language, source: code.source };
  if (code.output !== undefined)
    return { ...base, format: 'predict-output', code: snippet, answer: { output: code.output } };
  const mc = {
    ...base,
    format: 'multiple-choice',
    code: snippet,
    options: YES_NO,
    selection: 'single',
  } as const;
  switch (code.language) {
    case 'typescript':
      return { ...mc, answer: { correct: ['a'] }, typeCheck: { kind: 'compiles' } };
    case 'csharp':
      return { ...mc, answer: { correct: ['a'] }, csharpCheck: { kind: 'compiles' } };
    default:
      // Java, Python, Swift: shown code must compile and run (see program-snippets).
      return { ...mc, answer: { correct: ['a'] } };
  }
}

const sampleId = (skillId: string, index: number): string => `lesson-${skillId}-sample-${index}`;

/** Rewrites checker paths (synthetic question ids) to lesson paths, e.g. `lesson:ng-signals/examples[0]`. */
export function lessonIssuePaths<I extends { readonly path: string }>(
  issues: readonly I[],
  lessons: readonly LessonSource[],
): I[] {
  const names = new Map<string, string>();
  for (const lesson of lessons)
    lessonCode(lesson).forEach(({ path }, i) =>
      names.set(sampleId(lesson.skillId, i), `lesson:${lesson.skillId}/${path}`),
    );
  return issues.map((issue) => {
    const id = /lesson-[a-z0-9-]+-sample-[0-9]+/.exec(issue.path)?.[0];
    const name = id ? names.get(id) : undefined;
    return name ? { ...issue, path: issue.path.replace(/^track:[^ ]*/, name) } : issue;
  });
}

/** One synthetic track per lesson technology, holding every checked sample as a question. */
export function lessonCodeTracks(
  lessons: readonly LessonSource[],
  technologyOf: (skillId: string) => string | undefined,
): TrackSource[] {
  const bySkill = new Map<string, QuestionSource[]>();
  for (const lesson of lessons) {
    const questions = lessonCode(lesson).flatMap(({ code }, i) => {
      const q = sampleQuestion(sampleId(lesson.skillId, i), code);
      return q ? [q] : [];
    });
    if (questions.length) bySkill.set(lesson.skillId, questions);
  }
  const tracks = new Map<string, TrackSource['topics'][number]['skills'][number][]>();
  for (const [skillId, questions] of bySkill) {
    const tech = technologyOf(skillId) ?? 'unknown';
    const list = tracks.get(tech) ?? [];
    list.push({
      id: `lesson-${skillId}`,
      name: skillId,
      description: 'Lesson samples.',
      questions,
    });
    tracks.set(tech, list);
  }
  return [...tracks].map(([tech, skills]) => ({
    id: `lessons-${tech}`,
    name: `Lessons: ${tech}`,
    description: 'Lesson samples (checked, never published).',
    category: 'languages',
    topics: [{ id: `lessons-${tech}`, name: 'Lessons', description: 'Lesson samples.', skills }],
  }));
}
