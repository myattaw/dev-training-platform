import type { Provider } from '@angular/core';
import {
  type Certification,
  type CertificationsFile,
  type Challenge,
  callTests,
  type JobRole,
  type Lesson,
  type PublicManifest,
  type RolesFile,
  type Scenario,
  scenarioSummary,
  type ScenariosFile,
  SCHEMA_VERSION,
  splitChallenge,
  type TaxonomyFile,
  type TaxonomyTerm,
  type TrackCatalog,
} from '@pracstack/content-model';
import { ContentRepository } from '../app/core/content/content-repository';

/**
 * Small, stable test fixtures. Unit tests use these instead of the real
 * content, so editing content never breaks UI tests.
 */
const challenge = (
  id: string,
  title: string,
  overrides: Partial<Challenge> & Pick<Challenge, 'category' | 'difficulty'>,
): Challenge => ({
  id,
  version: 1,
  title,
  summary: `${title} summary.`,
  tags: [],
  instructions: [{ kind: 'paragraph', text: `Solve ${title}.` }],
  languages: {
    typescript: {
      entryPoint: 'solve',
      starterCode: 'export function solve(input: string): string {\n  return input;\n}\n',
    },
  },
  visibleTests: callTests<(input: string) => string>([
    { description: 'returns the input', input: ['a'], expected: 'a' },
  ]),
  ...overrides,
});

export const FIXTURE_CHALLENGES: readonly Challenge[] = [
  challenge('pangram', 'Pangram', { category: 'strings', difficulty: 'easy', tags: ['sets'] }),
  challenge('reverse-string', 'Reverse String', { category: 'strings', difficulty: 'easy' }),
  challenge('balanced-brackets', 'Balanced Brackets', {
    category: 'parsing',
    difficulty: 'medium',
    tags: ['stacks'],
  }),
  challenge('merge-intervals', 'Merge Intervals', { category: 'arrays', difficulty: 'medium' }),
];

export const FIXTURE_TRACK: TrackCatalog = {
  technology: {
    id: 'typescript',
    name: 'TypeScript',
    description: 'Types for JavaScript.',
    category: 'languages',
  },
  topics: [
    { id: 'basics', technologyId: 'typescript', name: 'Basics', description: 'The basics.' },
    { id: 'narrowing', technologyId: 'typescript', name: 'Narrowing', description: 'Narrowing.' },
  ],
  skills: [
    {
      id: 'primitives',
      topicId: 'basics',
      name: 'Primitive types',
      description: 'Primitives.',
      questionCount: 5,
      lesson: { version: 1, readingMinutes: 4 },
    },
    {
      id: 'unions',
      topicId: 'basics',
      name: 'Union types',
      description: 'Unions.',
      prerequisites: ['primitives'],
      questionCount: 5,
    },
    {
      id: 'typeof',
      topicId: 'narrowing',
      name: 'typeof narrowing',
      description: 'typeof.',
      prerequisites: ['unions'],
      questionCount: 5,
    },
  ],
};

export const FIXTURE_TAXONOMY: readonly TaxonomyTerm[] = [
  {
    id: 'typescript',
    label: 'TypeScript',
    category: 'language',
    aliases: [],
    practice: [
      { kind: 'skill', skillId: 'primitives' },
      { kind: 'skill', skillId: 'unions' },
    ],
    tracks: ['typescript'],
  },
  {
    id: 'csharp',
    label: 'C#',
    category: 'language',
    aliases: [],
    practice: [{ kind: 'challenge', challengeId: 'pangram', language: 'typescript' }],
  },
  {
    id: 'sql-server',
    label: 'SQL Server',
    category: 'database',
    aliases: [],
    variants: ['T-SQL'],
    practice: [],
    relatedPractice: [{ kind: 'skill', skillId: 'unions' }],
    gap: {
      notCovered: 'T-SQL is not practiced.',
      resources: [{ label: 'SQL Server docs', url: 'https://learn.microsoft.com/en-us/sql/' }],
    },
  },
  {
    id: 'azure-devops',
    label: 'Azure DevOps',
    category: 'devops',
    aliases: [],
    ambiguity: {
      aliases: ['ADO'],
      context: ['pipeline'],
      note: 'Only with pipeline words.',
    },
    matchCase: ['ADO'],
    practice: [],
    gap: { notCovered: 'Pipelines are not practiced.' },
  },
  {
    id: 'power-automate',
    label: 'Power Automate',
    category: 'business-apps',
    aliases: [],
    variants: ['Microsoft Flow'],
    practice: [],
    gap: { notCovered: 'Flows are not practiced.' },
    note: 'Formerly Microsoft Flow.',
  },
];

export const FIXTURE_ROLES: readonly JobRole[] = [
  {
    id: 'ts-developer',
    version: 1,
    status: 'available',
    title: 'TypeScript Developer',
    summary: 'Typed front-end code.',
    description: 'Writes TypeScript.',
    technologies: ['typescript'],
    competencies: [
      {
        id: 'basics',
        name: 'Basics',
        description: 'The basics.',
        activities: [
          { kind: 'skill', skillId: 'primitives' },
          { kind: 'skill', skillId: 'unions' },
        ],
      },
      {
        id: 'narrowing',
        name: 'Narrowing',
        description: 'Narrowing.',
        activities: [{ kind: 'skill', skillId: 'typeof' }],
      },
      {
        id: 'problems',
        name: 'Problem solving',
        description: 'Challenges.',
        activities: [
          { kind: 'challenge', challengeId: 'pangram', language: 'typescript' },
          { kind: 'challenge', challengeId: 'merge-intervals' },
        ],
      },
      { id: 'testing', name: 'Testing', description: 'Tests.', activities: [] },
    ],
  },
  {
    id: 'sql-developer',
    version: 1,
    status: 'coming-soon',
    title: 'SQL Server Developer',
    summary: 'T-SQL work.',
    technologies: ['sql-server', 'typescript'],
  },
];

/** A small mixed scenario: one challenge task, one question task. */
export const FIXTURE_SCENARIO: Scenario = {
  id: 'orders-api',
  version: 1,
  title: 'Orders API',
  summary: 'Fix the orders service.',
  difficulty: 'medium',
  estimatedMinutes: 30,
  technologies: ['C#'],
  relatedSkillIds: [],
  context: [{ kind: 'paragraph', text: 'The orders team needs help.' }],
  requirements: [{ kind: 'paragraph', text: 'Return 404 for unknown orders.' }],
  acceptanceCriteria: ['Unknown orders return 404.'],
  artifacts: [
    {
      id: 'log',
      title: 'Error log',
      description: 'From production.',
      snippet: { language: 'text', source: 'GET /orders/9 500' },
    },
  ],
  assessment: 'mixed',
  tasks: [
    {
      kind: 'challenge',
      id: 'build',
      title: 'Build the endpoint',
      brief: [{ kind: 'paragraph', text: 'Implement it.' }],
      challengeId: 'reverse-string',
      language: 'csharp',
    },
    {
      kind: 'question',
      id: 'status',
      title: 'Pick the status code',
      question: {
        id: 'orders-api-status',
        version: 1,
        skillId: 'scenario:orders-api',
        familyId: 'orders-api-status',
        difficulty: 2,
        prompt: [{ kind: 'paragraph', text: 'Which status for a missing order?' }],
        format: 'multiple-choice',
        options: [
          { id: 'a', text: '404' },
          { id: 'b', text: '500' },
        ],
        selection: 'single',
        hintCount: 0,
      },
    },
  ],
};

/** The lesson of the `primitives` fixture skill. */
export const FIXTURE_LESSON: Lesson = {
  skillId: 'primitives',
  technologyId: 'typescript',
  version: 1,
  versions: 'TypeScript 5 and later',
  summary: 'The basic types every value has.',
  objectives: ['Annotate variables with primitive types.', 'Tell `number` from `Number`.'],
  readingMinutes: 4,
  introduction: [
    { kind: 'paragraph', text: 'Every value has a type such as `number` or `string`.' },
    { kind: 'note', tone: 'tip', text: 'Let TypeScript infer types of initialized variables.' },
  ],
  concepts: [
    { term: 'Type annotation', text: 'Write `: type` after a name to declare its type.' },
    { term: 'Inference', text: 'Without an annotation, the initializer decides the type.' },
  ],
  examples: [
    {
      title: 'Counting items',
      goal: 'Keep a count.',
      code: {
        language: 'typescript',
        source: 'let items: number = 3;\nconsole.log(items + 1);',
        output: '4',
      },
      steps: ['`items` is a `number`.', 'Adding 1 prints 4.'],
    },
  ],
  mistakes: [{ title: 'Using wrapper types', text: 'Annotate with `number`, not `Number`.' }],
  api: [{ name: 'typeof', signature: 'typeof value', summary: 'The runtime type as a string.' }],
  docs: [
    {
      title: 'TypeScript: Everyday types',
      url: 'https://www.typescriptlang.org/docs/handbook/2/everyday-types.html',
    },
  ],
};

const fixtureCoverage = {
  objectiveId: 'demo-1-1',
  content: 'covered',
  practice: 'covered',
  handsOn: 'not-required',
  lessons: 1,
  skills: 1,
  families: 6,
  questions: 12,
  gaps: [],
} as const;

/** A small available certification: two domains, one objective each. */
export const FIXTURE_CERTIFICATION: Certification = {
  id: 'demo-cert',
  version: 1,
  provider: 'aws',
  title: 'Demo Cloud Certification',
  examCode: 'DEMO-01',
  level: 'foundational',
  examStatus: 'active',
  availability: 'available',
  summary: 'A demo certification.',
  audience: 'People new to the cloud.',
  prerequisites: ['Nothing.'],
  source: {
    guideUrl: 'https://docs.aws.amazon.com/guide',
    certificationUrl: 'https://aws.amazon.com/certification/',
    guideVersion: '1.0',
    checkedAt: '2026-12-27',
  },
  examFormat: {
    scoredQuestions: 50,
    unscoredQuestions: 15,
    durationMinutes: 90,
    questionTypes: ['Multiple choice'],
    passingScore: { score: 700, scaleMin: 100, scaleMax: 1000 },
    notes: ['Unanswered questions count as incorrect.'],
  },
  mockExam: { questionCount: 4, durationMinutes: 10, benchmarkPercent: 75 },
  domains: [
    {
      id: 'demo-concepts',
      title: 'Cloud Concepts',
      officialWeightPercent: 60,
      objectives: [
        {
          id: 'demo-1-1',
          officialReference: 'Task Statement 1.1',
          title: 'Define the benefits of the cloud',
          summary: 'Why organizations use the cloud.',
          requiredDepth: 'explain',
          skills: [{ skillId: 'primitives', depth: 'explain' }],
          coverage: fixtureCoverage,
          resolvedSkills: [
            {
              skillId: 'primitives',
              technologyId: 'typescript',
              name: 'Benefits of the cloud',
              depth: 'explain',
              hasLesson: true,
              questionCount: 12,
            },
          ],
        },
      ],
    },
    {
      id: 'demo-security',
      title: 'Security',
      officialWeightPercent: 40,
      objectives: [
        {
          id: 'demo-2-1',
          officialReference: 'Task Statement 2.1',
          title: 'Understand shared responsibility',
          summary: 'Who secures what.',
          requiredDepth: 'explain',
          skills: [],
          coverage: {
            ...fixtureCoverage,
            objectiveId: 'demo-2-1',
            content: 'none',
            practice: 'none',
            lessons: 0,
            skills: 0,
            families: 0,
            questions: 0,
            gaps: ['no skill is mapped to this objective'],
          },
          resolvedSkills: [],
        },
      ],
    },
  ],
  coverage: {
    objectives: [],
    objectiveCount: 2,
    coveredCount: 1,
    contentCoveredCount: 1,
    practiceCoveredCount: 1,
    handsOnRequiredCount: 0,
    handsOnCoveredCount: 0,
    weightedPercent: 60,
    families: 6,
    questions: 12,
    mockForms: 2,
  },
};

/** The same certification as a retired exam that is not offered. */
export const FIXTURE_RETIRED_CERTIFICATION: Certification = {
  ...FIXTURE_CERTIFICATION,
  id: 'old-cert',
  title: 'Old Certification',
  examCode: 'OLD-01',
  examStatus: 'retired',
  availability: 'not-offered',
  source: {
    ...FIXTURE_CERTIFICATION.source,
    retiresAt: '2026-07-31',
    statusNote: 'Retired on July 31, 2026.',
  },
};

const FIXTURE_CERTIFICATIONS = [FIXTURE_CERTIFICATION, FIXTURE_RETIRED_CERTIFICATION];

export class InMemoryContentRepository extends ContentRepository {
  constructor(
    private readonly challenges: readonly Challenge[] = FIXTURE_CHALLENGES,
    private readonly failure?: Error,
  ) {
    super();
  }

  override manifest(): Promise<PublicManifest> {
    if (this.failure) return Promise.reject(this.failure);
    return Promise.resolve({
      schemaVersion: SCHEMA_VERSION,
      contentVersion: 'test',
      challenges: this.challenges.map(
        (c) => splitChallenge({ challenge: c, hiddenTests: [] }).summary,
      ),
      technologies: [{ ...FIXTURE_TRACK.technology, skillCount: FIXTURE_TRACK.skills.length }],
    });
  }

  override track(technologyId: string): Promise<TrackCatalog> {
    if (this.failure) return Promise.reject(this.failure);
    return technologyId === FIXTURE_TRACK.technology.id
      ? Promise.resolve(FIXTURE_TRACK)
      : Promise.reject(new Error(`No fixture track ${technologyId}`));
  }

  override roles(): Promise<RolesFile> {
    if (this.failure) return Promise.reject(this.failure);
    return Promise.resolve({ roles: FIXTURE_ROLES });
  }

  override taxonomy(): Promise<TaxonomyFile> {
    if (this.failure) return Promise.reject(this.failure);
    return Promise.resolve({ terms: FIXTURE_TAXONOMY });
  }

  override certifications(): Promise<CertificationsFile> {
    if (this.failure) return Promise.reject(this.failure);
    return Promise.resolve({
      certifications: FIXTURE_CERTIFICATIONS.map((c) => ({
        id: c.id,
        version: c.version,
        provider: c.provider,
        title: c.title,
        examCode: c.examCode,
        level: c.level,
        examStatus: c.examStatus,
        availability: c.availability,
        summary: c.summary,
        checkedAt: c.source.checkedAt,
        ...(c.source.retiresAt ? { retiresAt: c.source.retiresAt } : {}),
        domainCount: c.domains.length,
        objectiveCount: c.coverage.objectiveCount,
        coveredCount: c.coverage.coveredCount,
        questions: c.coverage.questions,
        hasMockExam: c.availability === 'available',
      })),
    });
  }

  override certification(id: string): Promise<Certification> {
    if (this.failure) return Promise.reject(this.failure);
    const found = FIXTURE_CERTIFICATIONS.find((c) => c.id === id);
    return found
      ? Promise.resolve(found)
      : Promise.reject(new Error(`No fixture certification ${id}`));
  }

  override scenarios(): Promise<ScenariosFile> {
    if (this.failure) return Promise.reject(this.failure);
    return Promise.resolve({ scenarios: [scenarioSummary(FIXTURE_SCENARIO)] });
  }

  override scenario(id: string, version: number): Promise<Scenario> {
    return id === FIXTURE_SCENARIO.id && version === FIXTURE_SCENARIO.version
      ? Promise.resolve(FIXTURE_SCENARIO)
      : Promise.reject(new Error(`No fixture scenario ${id}@${version}`));
  }

  override lesson(skillId: string, version: number): Promise<Lesson> {
    if (this.failure) return Promise.reject(this.failure);
    return skillId === FIXTURE_LESSON.skillId && version === FIXTURE_LESSON.version
      ? Promise.resolve(FIXTURE_LESSON)
      : Promise.reject(new Error(`No fixture lesson ${skillId}@${version}`));
  }

  override challenge(id: string, version: number): Promise<Challenge> {
    const found = this.challenges.find((c) => c.id === id && c.version === version);
    return found
      ? Promise.resolve(found)
      : Promise.reject(new Error(`No fixture ${id}@${version}`));
  }
}

export function provideTestContent(
  challenges: readonly Challenge[] = FIXTURE_CHALLENGES,
  failure?: Error,
): Provider {
  return {
    provide: ContentRepository,
    useValue: new InMemoryContentRepository(challenges, failure),
  };
}
