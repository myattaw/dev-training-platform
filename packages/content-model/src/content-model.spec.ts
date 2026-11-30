import { describe, expect, it } from 'vitest';
import { type ChallengeSource, callTests, operationTests } from './challenge';
import {
  EMPTY_RESULT_OPTIONS,
  isEmptyResultOption,
  optionValue,
  type QuestionSource,
  type TrackSource,
} from './skill';
import { splitChallenge, splitTrack } from './split';
import { validateChallenges, validateTracks } from './validate';

const challenge = (overrides: Partial<ChallengeSource['challenge']> = {}): ChallengeSource => ({
  challenge: {
    id: 'add',
    version: 1,
    title: 'Add',
    summary: 'Add two numbers.',
    category: 'arrays',
    difficulty: 'easy',
    tags: ['math'],
    instructions: [{ kind: 'paragraph', text: 'Implement `add`.' }],
    languages: {
      typescript: {
        entryPoint: 'add',
        starterCode: 'export function add(a: number, b: number): number {}',
      },
    },
    visibleTests: callTests<(a: number, b: number) => number>([
      { description: 'one plus one', input: [1, 1], expected: 2 },
    ]),
    ...overrides,
  },
  hiddenTests: callTests<(a: number, b: number) => number>([
    { description: 'negatives', input: [-1, -2], expected: -3 },
  ]),
});

const mcq = (overrides: Partial<Extract<QuestionSource, { format: 'multiple-choice' }>> = {}) =>
  ({
    id: 'q-one',
    version: 1,
    difficulty: 1,
    format: 'multiple-choice',
    prompt: [{ kind: 'paragraph', text: 'Pick one.' }],
    options: [
      { id: 'a', text: 'A' },
      { id: 'b', text: 'B' },
    ],
    selection: 'single',
    answer: { correct: ['a'] },
    hints: ['Think.'],
    explanation: [{ kind: 'paragraph', text: 'Because A is right.' }],
    ...overrides,
  }) satisfies QuestionSource;

const track = (questions: QuestionSource[]): TrackSource => ({
  id: 'ts',
  name: 'TypeScript',
  category: 'languages',
  description: 'Types.',
  topics: [
    {
      id: 'basics',
      name: 'Basics',
      description: 'Basics.',
      skills: [{ id: 'unions', name: 'Unions', description: 'Union types.', questions }],
    },
  ],
});

/** Three distinct questions (identical copies would be rejected as duplicates). */
const three = (q: QuestionSource): QuestionSource[] => [
  q,
  { ...q, id: `${q.id}-2`, prompt: [...q.prompt, { kind: 'paragraph', text: 'Variant 2.' }] },
  { ...q, id: `${q.id}-3`, prompt: [...q.prompt, { kind: 'paragraph', text: 'Variant 3.' }] },
];

const errors = (issues: { severity: string; message: string }[]) =>
  issues.filter((i) => i.severity === 'error').map((i) => i.message);

describe('validateChallenges', () => {
  it('accepts a valid challenge', () => {
    expect(validateChallenges([challenge()])).toEqual([]);
  });

  it('rejects bad ids, duplicate ids and bad versions', () => {
    const issues = validateChallenges([
      challenge({ id: 'Bad_Id', version: 0 }),
      challenge(),
      challenge(),
    ]);
    expect(errors(issues)).toEqual(
      expect.arrayContaining([
        'duplicate challenge id',
        'id "Bad_Id" must be lowercase kebab-case',
        'version must be a positive integer (got 0)',
      ]),
    );
  });

  it('requires starter code to export the entry point', () => {
    const issues = validateChallenges([
      challenge({
        languages: { typescript: { entryPoint: 'add', starterCode: 'function add() {}' } },
      }),
    ]);
    expect(errors(issues)).toContain('starter code must export "add"');
  });

  it('requires hidden tests and rejects mixed test kinds', () => {
    const source: ChallengeSource = {
      ...challenge(),
      hiddenTests: [],
    };
    expect(errors(validateChallenges([source]))).toContain(
      'at least one hidden test is required for server-side grading',
    );

    type Counter = new () => { inc(): number };
    const mixed: ChallengeSource = {
      ...challenge(),
      hiddenTests: operationTests<Counter>([
        {
          description: 'counts',
          constructorArgs: [],
          steps: [{ call: 'inc', args: [], expected: 1 }],
        },
      ]),
    };
    expect(errors(validateChallenges([mixed]))).toContain(
      'all tests must be the same kind (either "call" or "operations")',
    );
  });

  it('warns when a hidden test duplicates a visible one', () => {
    const source: ChallengeSource = {
      ...challenge(),
      hiddenTests: challenge().challenge.visibleTests.map((t) => ({ ...t, description: 'copy' })),
    };
    expect(validateChallenges([source])).toContainEqual(
      expect.objectContaining({
        severity: 'warning',
        message: 'duplicates a visible test, so it hides nothing',
      }),
    );
  });

  it('rejects unbalanced backticks in instructions', () => {
    const issues = validateChallenges([
      challenge({ instructions: [{ kind: 'paragraph', text: 'Use `add' }] }),
    ]);
    expect(errors(issues)).toContain('unbalanced backticks');
  });
});

describe('validateTracks', () => {
  it('accepts a valid track (warning only for missing difficulty levels)', () => {
    const issues = validateTracks([track(three(mcq()))]);
    expect(errors(issues)).toEqual([]);
    expect(issues[0]?.message).toContain('no questions at difficulty 2, 3, 4, 5');
  });

  it('rejects variants that are the same exercise under another id', () => {
    const q = mcq();
    expect(errors(validateTracks([track([...three(q), { ...q, id: 'copy' }])]))).toContain(
      `same exercise as ${q.id} (prompt, code, data and answer are identical)`,
    );
  });

  it('requires the variants of a family to share a format', () => {
    const [a, b, c] = three(mcq());
    const mixed = [
      { ...a!, family: 'fam' },
      { ...b!, family: 'fam' },
      {
        id: 'po',
        version: 1,
        family: 'fam',
        difficulty: 1,
        format: 'predict-output',
        prompt: [{ kind: 'paragraph', text: 'p' }],
        code: { language: 'typescript', source: 'x' },
        answer: { output: '1' },
        hints: [],
        explanation: [],
      } as QuestionSource,
      c!,
    ];
    expect(errors(validateTracks([track(mixed)]))).toContain(
      'family "fam" mixes multiple-choice and predict-output questions',
    );
  });

  it('requires a minimum number of questions per skill', () => {
    expect(errors(validateTracks([track([mcq()])]))).toContain('needs at least 3 questions');
  });

  it('checks multiple-choice answer keys', () => {
    const issues = validateTracks([
      track([
        mcq({ id: 'x1', answer: { correct: ['z'] } }),
        mcq({ id: 'x2', answer: { correct: ['a', 'b'] } }),
        mcq({
          id: 'x3',
          options: [
            { id: 'a', text: 'A' },
            { id: 'a', text: 'B' },
          ],
        }),
      ]),
    ]);
    expect(errors(issues)).toEqual(
      expect.arrayContaining([
        'correct answer "z" is not an option',
        'single-selection questions need exactly one correct option',
        'duplicate option id "a"',
      ]),
    );
  });

  // Regression: an Angular "what does it render?" question showed a blank fourth option,
  // because an empty result was written as an empty inline-code span (two backticks).
  it('rejects options a learner would see as blank, invisible or identical', () => {
    const options = (...texts: string[]) => texts.map((text, i) => ({ id: `o${i}`, text }));
    const issues = validateTracks([
      track([
        mcq({
          id: 'x1',
          options: options('`Corner Books`', '`SHOP_NAME`', '``'),
          answer: { correct: ['o0'] },
        }),
        mcq({ id: 'x2', options: options('A', '   '), answer: { correct: ['o0'] } }),
        mcq({ id: 'x3', options: options('A', 'B\u200B'), answer: { correct: ['o0'] } }),
        mcq({
          id: 'x4',
          options: options('`Map<string, number>`', 'Map<string,  number>'),
          answer: { correct: ['o0'] },
        }),
      ]),
    ]);
    expect(errors(issues)).toEqual(
      expect.arrayContaining([
        'empty `code` span renders as nothing',
        'option has no visible text; write an explicit label (EMPTY_RESULT_OPTIONS) for an empty result',
        'contains invisible (zero-width) characters',
        'options look identical: "Map<string, number>"',
      ]),
    );
  });

  it('accepts the explicit empty-result labels, and checks read them as the empty string', () => {
    const issues = validateTracks([
      track([
        mcq({
          id: 'x1',
          options: [
            { id: 'a', text: '`Hi`' },
            { id: 'b', text: EMPTY_RESULT_OPTIONS.renders },
          ],
        }),
        mcq({
          id: 'x2',
          options: [
            { id: 'a', text: '`1`' },
            { id: 'b', text: EMPTY_RESULT_OPTIONS.logs },
          ],
        }),
        mcq({
          id: 'x3',
          options: [
            { id: 'a', text: '`1`' },
            { id: 'b', text: EMPTY_RESULT_OPTIONS.output },
          ],
        }),
      ]),
    ]);
    expect(errors(issues)).toEqual([]);
    expect(optionValue(EMPTY_RESULT_OPTIONS.renders)).toBe('');
    expect(optionValue('`a <b>`')).toBe('a <b>');
    expect(isEmptyResultOption('Nothing')).toBe(false);
  });

  it('checks that fill-in-blank answers match the template', () => {
    const blank: QuestionSource = {
      id: 'blank',
      version: 1,
      difficulty: 2,
      format: 'fill-in-blank',
      prompt: [{ kind: 'paragraph', text: 'Fill it.' }],
      template: { language: 'typescript', source: 'let x: {{blank:type}} = 1;' },
      answer: { blanks: { kind: { accepted: ['number'] } } },
      hints: [],
      explanation: [{ kind: 'paragraph', text: 'Numbers.' }],
    };
    const issues = validateTracks([track(three(blank))]);
    expect(errors(issues)).toEqual(
      expect.arrayContaining([
        'blank "type" has no accepted answers',
        'answer for unknown blank "kind"',
      ]),
    );
  });

  it('accepts prerequisites on earlier skills, and rejects unknown, later or self references', () => {
    const t = track(three(mcq()));
    const withSkills = (prerequisites: string[]): TrackSource => ({
      ...t,
      topics: [
        {
          ...t.topics[0]!,
          skills: [
            t.topics[0]!.skills[0]!,
            {
              id: 'narrowing',
              name: 'Narrowing',
              description: 'Narrowing.',
              prerequisites,
              questions: three(mcq({ id: 'q-two', prompt: [{ kind: 'paragraph', text: 'Two.' }] })),
            },
          ],
        },
      ],
    });
    expect(errors(validateTracks([withSkills(['unions'])]))).toEqual([]);
    for (const bad of ['missing', 'narrowing'])
      expect(errors(validateTracks([withSkills([bad])]))).toEqual([
        `prerequisite "${bad}" must be a skill earlier in the same track`,
      ]);
    const { catalog } = splitTrack(withSkills(['unions']));
    expect(catalog.skills[1]).toMatchObject({ id: 'narrowing', prerequisites: ['unions'] });
    expect(catalog.skills[0]).not.toHaveProperty('prerequisites');
  });

  it('rejects question ids reused across skills', () => {
    const t = track(three(mcq()));
    const twice: TrackSource = { ...t, topics: [...t.topics, { ...t.topics[0]!, id: 'other' }] };
    expect(errors(validateTracks([twice]))).toEqual(
      expect.arrayContaining(['duplicate question id', 'duplicate skill id']),
    );
  });
});

describe('splitChallenge', () => {
  it('keeps hidden tests out of the public challenge and summary', () => {
    const { challenge: pub, summary, grading } = splitChallenge(challenge());
    expect(JSON.stringify([pub, summary])).not.toContain('negatives');
    expect(grading.hiddenTests).toHaveLength(1);
    expect(grading.limits).toEqual({ timeoutMs: 5000, memoryMb: 256, outputKb: 64 });
    expect(summary).toMatchObject({ languages: ['typescript'], visibleTestCount: 1 });
  });

  it('whitelists public fields, so unknown authoring fields stay private', () => {
    const source = challenge();
    const withExtra = {
      ...source,
      challenge: { ...source.challenge, referenceSolution: 'SECRET' },
    };
    expect(JSON.stringify(splitChallenge(withExtra))).not.toContain('SECRET');
  });
});

describe('splitTrack', () => {
  it('publishes the catalog without questions, and keeps answers, hints and explanations private', () => {
    const { catalog, questionsBySkill } = splitTrack(track(three(mcq())));
    expect(catalog.skills).toEqual([
      {
        id: 'unions',
        topicId: 'basics',
        name: 'Unions',
        description: 'Union types.',
        questionCount: 3,
      },
    ]);
    expect(JSON.stringify(catalog)).not.toContain('Pick one.');

    const [first] = questionsBySkill['unions']!;
    expect(first!.question).not.toHaveProperty('answer');
    expect(first!.question).not.toHaveProperty('hints');
    expect(first!.question).not.toHaveProperty('explanation');
    expect(first!.question).toMatchObject({ skillId: 'unions', hintCount: 1 });
    expect(first!.grading).toMatchObject({
      questionId: 'q-one',
      answer: { format: 'multiple-choice', correct: ['a'] },
    });
  });
});
