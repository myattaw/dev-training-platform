import { DockerCodeRunner } from '@pracstack/code-runner';
import {
  type LessonSource,
  lessonCode,
  readingMinutes,
  validateLessons,
} from '@pracstack/content-model';
import { describe, expect, it } from 'vitest';
import { LESSONS } from '../lessons';
import { TRACKS } from '../skill-mastery';
import { checkCSharpSnippets, collectCSharpSnippets } from './csharp-snippets';
import { isCheckedLessonCode, lessonCodeTracks, lessonIssuePaths } from './lesson-code';
import {
  checkProgramSnippets,
  collectProgramSnippets,
  PROGRAM_LANGUAGES,
} from './program-snippets';
import { checkTypeScriptSnippets } from './typescript-snippets';

const skipDocker = process.env['PRACSTACK_SKIP_DOCKER_TESTS'] === '1';
const technologyOf = new Map(
  TRACKS.flatMap((t) => t.topics.flatMap((x) => x.skills.map((s) => [s.id, t.id] as const))),
);
const tracks = lessonCodeTracks(LESSONS, (id) => technologyOf.get(id));

const lesson = (overrides: Partial<LessonSource> = {}): LessonSource => ({
  skillId: 'ts-primitive-types',
  version: 1,
  versions: 'TypeScript 5 and later',
  summary: 'Primitive types.',
  objectives: ['Annotate primitives.'],
  introduction: [{ kind: 'paragraph', text: 'Use `number` and `string`.' }],
  concepts: [
    { term: 'number', text: 'All numbers.' },
    { term: 'string', text: 'Text.' },
  ],
  examples: [
    {
      title: 'Add',
      goal: 'Add two numbers.',
      code: { language: 'typescript', source: 'console.log(1 + 2);', output: '3' },
      steps: ['Adds.'],
    },
  ],
  mistakes: [{ title: 'Number vs number', text: 'Use the primitive.' }],
  docs: [
    {
      title: 'Handbook',
      url: 'https://www.typescriptlang.org/docs/handbook/2/everyday-types.html',
    },
  ],
  ...overrides,
});

describe('lesson validation', () => {
  it('accepts a complete lesson', () => {
    const errors = validateLessons([lesson()], TRACKS).filter((i) => i.severity === 'error');
    expect(errors).toEqual([]);
  });

  it('rejects unknown skills, missing sections, bad links and Markdown', () => {
    const issues = validateLessons(
      [
        lesson({ skillId: 'no-such-skill' }),
        lesson({
          concepts: [],
          docs: [
            { title: 'Blog', url: 'https://example.com/angular' },
            { title: 'Insecure', url: 'http://angular.dev/guide' },
          ],
          summary: 'Use **bold** and an empty `` span.',
        }),
      ],
      TRACKS,
    ).map((i) => i.message);
    expect(issues).toEqual(
      expect.arrayContaining([
        '"no-such-skill" is not a skill',
        'concepts: at least 2 needed',
        'documentation link to an unlisted host: example.com',
        'documentation link must use https: http://angular.dev/guide',
        'Markdown formatting is not supported; use plain text and `code`',
        'empty `code` span renders as nothing',
      ]),
    );
  });

  it('rejects a lesson that repeats a question of its skill (code or explanation)', () => {
    const skill = TRACKS.flatMap((t) => t.topics.flatMap((x) => x.skills)).find(
      (s) => s.id === 'ts-primitive-types',
    );
    const q = skill?.questions.find((x) => x.format === 'predict-output');
    if (q?.format !== 'predict-output') throw new Error('fixture: no predict-output question');
    const explanation = q.explanation.map((b) => ('text' in b ? b.text : '')).join(' ');
    const messages = validateLessons(
      [
        lesson({
          examples: [{ title: 'Copied', goal: 'g', code: { ...q.code }, steps: [explanation] }],
        }),
      ],
      TRACKS,
    ).map((i) => i.message);
    expect(messages).toContain(`repeats the code of question ${q.id}`);
    if (explanation.length >= 40)
      expect(messages).toContain(`repeats private text of question ${q.id}`);
  });

  it('estimates reading time from words and code lines', () => {
    const long = lesson({
      introduction: [{ kind: 'paragraph', text: 'word '.repeat(1000) }],
    });
    expect(readingMinutes(lesson())).toBe(1);
    expect(readingMinutes(long)).toBe(5);
  });

  it('turns checked samples into questions, and maps issues back to lesson paths', () => {
    const synthetic = lessonCodeTracks([lesson()], () => 'typescript');
    const questions = synthetic.flatMap((t) =>
      t.topics.flatMap((x) => x.skills.flatMap((s) => s.questions)),
    );
    expect(questions.map((q) => q.format)).toEqual(['predict-output']);
    const wrong = lesson({
      examples: [
        {
          title: 'Wrong',
          goal: 'g',
          code: { language: 'typescript', source: 'console.log(1 + 2);', output: '4' },
          steps: ['s'],
        },
      ],
    });
    const issues = lessonIssuePaths(
      checkTypeScriptSnippets(lessonCodeTracks([wrong], () => 'typescript')),
      [wrong],
    );
    expect(issues.map((i) => i.path)).toEqual(['lesson:ts-primitive-types/examples[0]']);
  });
});

describe('the real lessons', () => {
  it('validate, and every TypeScript sample compiles (and prints its output)', () => {
    const errors = validateLessons(LESSONS, TRACKS).filter((i) => i.severity === 'error');
    expect(errors).toEqual([]);
    expect(lessonIssuePaths(checkTypeScriptSnippets(tracks), LESSONS)).toEqual([]);
  });

  it('compile most of their code (fragments are the exception, not the rule)', () => {
    const samples = LESSONS.flatMap(lessonCode);
    const checkable = samples.filter((s) =>
      ['typescript', 'java', 'python', 'swift', 'csharp'].includes(s.code.language),
    );
    const checked = checkable.filter((s) => isCheckedLessonCode(s.code));
    expect(checked.length / Math.max(1, checkable.length)).toBeGreaterThan(0.5);
  });
});

describe.skipIf(skipDocker)('lesson samples in Java, Python, Swift and C# (real runners)', () => {
  it('compile and run', { timeout: 1_800_000 }, async () => {
    const runner = new DockerCodeRunner({
      maxConcurrent: 4,
      maxQueue: 100_000,
      limits: {
        java: { timeoutMs: 90_000 },
        python: { timeoutMs: 60_000 },
        swift: { timeoutMs: 120_000 },
      },
    });
    const status = await runner.check();
    if (!status.ok)
      throw new Error(`${status.message} (set PRACSTACK_SKIP_DOCKER_TESTS=1 to skip)`);
    const program = collectProgramSnippets(tracks).length
      ? await checkProgramSnippets(tracks, runner, { concurrency: 4, languages: PROGRAM_LANGUAGES })
      : [];
    const csharp = collectCSharpSnippets(tracks).length
      ? await checkCSharpSnippets(tracks, runner)
      : [];
    expect(
      lessonIssuePaths([...program, ...csharp], LESSONS).map((i) => `${i.path}: ${i.message}`),
    ).toEqual([]);
  });
});
