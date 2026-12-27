import { describe, expect, it } from 'vitest';
import {
  allocateByWeight,
  type CertificationSource,
  computeCoverage,
  isFullyCovered,
  MIN_FAMILIES_PER_OBJECTIVE,
  publishCertification,
  validateCertifications,
} from './certification';
import type { LessonSource } from './lesson';
import type { QuestionSource, TrackSource } from './skill';

const p = (text: string) => [{ kind: 'paragraph' as const, text }];

function questions(skill: string, families: number): QuestionSource[] {
  return Array.from({ length: families }, (_, i) => ({
    id: `${skill}-q${i}`,
    family: `${skill}-f${i}`,
    version: 1,
    difficulty: 2 as const,
    format: 'multiple-choice' as const,
    prompt: p(`Question ${i} of ${skill}.`),
    options: [
      { id: 'a', text: 'A' },
      { id: 'b', text: 'B' },
    ],
    selection: 'single' as const,
    answer: { correct: ['a'] },
    hints: [],
    explanation: p('Because.'),
  }));
}

const track = (families: Record<string, number>): TrackSource => ({
  id: 'cloud',
  name: 'Cloud',
  category: 'cloud',
  description: 'Cloud.',
  topics: [
    {
      id: 'topic',
      name: 'Topic',
      description: 'Topic.',
      skills: Object.entries(families).map(([id, n]) => ({
        id,
        name: `Skill ${id}`,
        description: 'Skill.',
        questions: questions(id, n),
      })),
    },
  ],
});

const lesson = (skillId: string): LessonSource => ({
  skillId,
  version: 1,
  summary: 'Summary.',
  introduction: [],
  concepts: [],
  examples: [],
  mistakes: [],
  docs: [],
  versions: 'now',
});

const objective = (
  id: string,
  skills: CertificationSource['domains'][number]['objectives'][number]['skills'],
  extra: Partial<CertificationSource['domains'][number]['objectives'][number]> = {},
) => ({
  id,
  officialReference: `Task ${id}`,
  title: `Objective ${id}`,
  summary: 'Summary.',
  requiredDepth: 'explain' as const,
  skills,
  ...extra,
});

const cert = (overrides: Partial<CertificationSource> = {}): CertificationSource => ({
  id: 'demo',
  version: 1,
  provider: 'aws',
  title: 'Demo',
  examCode: 'DEMO-01',
  level: 'foundational',
  examStatus: 'active',
  availability: 'available',
  summary: 'Summary.',
  audience: 'Anyone.',
  prerequisites: [],
  source: {
    guideUrl: 'https://docs.aws.amazon.com/guide.html',
    certificationUrl: 'https://aws.amazon.com/certification/demo/',
    checkedAt: '2026-12-27',
  },
  examFormat: { questionTypes: ['Multiple choice'], notes: [] },
  mockExam: { questionCount: 10, durationMinutes: 20, benchmarkPercent: 75 },
  domains: [
    {
      id: 'd1',
      title: 'One',
      officialWeightPercent: 60,
      objectives: [objective('o1', [{ skillId: 's1', depth: 'explain' }])],
    },
    {
      id: 'd2',
      title: 'Two',
      officialWeightPercent: 40,
      objectives: [objective('o2', [{ skillId: 's2', depth: 'explain' }])],
    },
  ],
  ...overrides,
});

const FULL = track({ s1: 12, s2: 8 });
const LESSONS = [lesson('s1'), lesson('s2')];
const errors = (c: CertificationSource, t = FULL, l = LESSONS) =>
  validateCertifications([c], [t], l)
    .filter((i) => i.severity === 'error')
    .map((i) => i.message);

describe('allocateByWeight', () => {
  const domains = (weights: number[]) =>
    weights.map((w, i) => ({ id: `d${i}`, officialWeightPercent: w }));

  it('splits an exam by official weight and always adds up', () => {
    // The CLF-C02 blueprint: 24 / 30 / 34 / 12 over 65 questions.
    const counts = [...allocateByWeight(domains([24, 30, 34, 12]), 65).values()];
    expect(counts).toEqual([16, 19, 22, 8]);
    expect(counts.reduce((a, b) => a + b, 0)).toBe(65);
    for (const n of [1, 7, 20, 50, 65]) {
      const total = [...allocateByWeight(domains([30, 26, 22, 22]), n).values()];
      expect(total.reduce((a, b) => a + b, 0)).toBe(n);
    }
  });

  it('uses the middle of a published range, and equal shares without weights', () => {
    const ranged = allocateByWeight(
      [
        { id: 'a', officialWeightRange: [25, 30] },
        { id: 'b', officialWeightRange: [35, 40] },
        { id: 'c', officialWeightRange: [30, 35] },
      ],
      40,
    );
    expect([...ranged.values()]).toEqual([11, 16, 13]);
    expect([...allocateByWeight([{ id: 'a' }, { id: 'b' }], 5).values()]).toEqual([3, 2]);
  });
});

describe('computeCoverage', () => {
  it('counts an objective as covered only with a lesson and enough distinct families', () => {
    const coverage = computeCoverage(cert(), [FULL], LESSONS);
    expect(coverage).toMatchObject({
      objectiveCount: 2,
      coveredCount: 2,
      weightedPercent: 100,
      families: 20,
      questions: 20,
    });
    expect(isFullyCovered(coverage)).toBe(true);
    expect(coverage.objectives.every((o) => o.gaps.length === 0)).toBe(true);
  });

  it('reports a missing lesson as a content gap', () => {
    const coverage = computeCoverage(cert(), [FULL], [lesson('s1')]);
    expect(coverage.objectives[1]).toMatchObject({ content: 'none', practice: 'covered' });
    expect(coverage.objectives[1]?.gaps).toEqual(['1 of 1 mapped skills have no lesson']);
    expect(coverage).toMatchObject({
      coveredCount: 1,
      contentCoveredCount: 1,
      weightedPercent: 60,
    });
  });

  it('reports too few question families as a practice gap', () => {
    const thin = track({ s1: 12, s2: MIN_FAMILIES_PER_OBJECTIVE - 1 });
    const coverage = computeCoverage(cert(), [thin], LESSONS);
    expect(coverage.objectives[1]).toMatchObject({ content: 'covered', practice: 'partial' });
    expect(coverage.practiceCoveredCount).toBe(1);
  });

  it('does not let a shallow skill cover a deeper objective', () => {
    const c = cert({
      domains: [
        {
          id: 'd1',
          title: 'One',
          officialWeightPercent: 100,
          objectives: [
            objective('o1', [{ skillId: 's1', depth: 'awareness' }], { requiredDepth: 'apply' }),
          ],
        },
      ],
    });
    const [o] = computeCoverage(c, [FULL], LESSONS).objectives;
    expect(o).toMatchObject({ content: 'partial', practice: 'none', families: 0 });
    expect(o?.gaps[0]).toContain('stop short of the required depth (apply)');
  });

  it('never covers a performance-based objective with questions alone', () => {
    const c = cert({
      domains: [
        {
          id: 'd1',
          title: 'One',
          officialWeightPercent: 100,
          objectives: [
            objective('o1', [{ skillId: 's1', depth: 'execute' }], {
              requiredDepth: 'execute',
              requiresHandsOn: true,
            }),
          ],
        },
      ],
    });
    const coverage = computeCoverage(c, [FULL], LESSONS);
    expect(coverage.objectives[0]).toMatchObject({
      content: 'covered',
      practice: 'covered',
      handsOn: 'none',
    });
    expect(coverage).toMatchObject({
      coveredCount: 0,
      handsOnRequiredCount: 1,
      handsOnCoveredCount: 0,
    });
    expect(coverage.objectives[0]?.gaps).toContain(
      'needs a hands-on lab in a real environment; none exists',
    );
  });

  it('counts how many full mock exams the bank supports without reusing a family', () => {
    // 10 questions: 6 from d1 (12 families) and 4 from d2 (8 families).
    expect(computeCoverage(cert(), [FULL], LESSONS).mockForms).toBe(2);
    expect(computeCoverage(cert(), [track({ s1: 12, s2: 7 })], LESSONS).mockForms).toBe(1);
    expect(computeCoverage(cert({ mockExam: undefined }), [FULL], LESSONS).mockForms).toBe(0);
  });
});

describe('validateCertifications', () => {
  it('accepts an available certification whose objectives are all covered', () => {
    expect(errors(cert())).toEqual([]);
  });

  it('refuses "available" when any objective has a gap', () => {
    expect(errors(cert(), FULL, [lesson('s1')])).toEqual([
      'listed as available, but: 1 of 1 mapped skills have no lesson',
    ]);
    expect(errors(cert(), track({ s1: 12, s2: 2 }))).toContainEqual(
      expect.stringContaining('2 distinct question families at the required depth'),
    );
  });

  it('refuses "available" without a bank for repeatable mock exams', () => {
    expect(errors(cert(), track({ s1: 12, s2: 7 }))).toEqual([
      'the question bank supports 1 full mock exam(s) without reusing a family; 2 are required',
    ]);
    expect(errors(cert({ mockExam: undefined }))).toEqual([
      'an available certification needs a mock exam blueprint',
    ]);
  });

  it('allows gaps in planned and in-progress certifications', () => {
    expect(errors(cert({ availability: 'planned' }), FULL, [])).toEqual([]);
    expect(errors(cert({ availability: 'in-progress' }), FULL, [lesson('s1')])).toEqual([]);
  });

  it('refuses "available" for a hands-on exam without labs, and warns about in progress only when nothing is written', () => {
    const handsOn = (availability: CertificationSource['availability']) =>
      cert({
        availability,
        domains: [
          {
            id: 'd1',
            title: 'One',
            officialWeightPercent: 100,
            objectives: [
              objective('o1', [{ skillId: 's1', depth: 'explain' }], { requiresHandsOn: true }),
            ],
          },
        ],
      });
    expect(errors(handsOn('available')).join(' ')).toContain('needs a hands-on lab');
    const warnings = (t: typeof FULL, l: typeof LESSONS) =>
      validateCertifications([handsOn('in-progress')], [t], l).filter(
        (i) => i.severity === 'warning',
      );
    // Lessons and practice exist; only the lab is missing: not a warning.
    expect(warnings(FULL, LESSONS)).toEqual([]);
    expect(warnings(track({}), [])).toHaveLength(1);
  });

  it('requires a retired exam to be listed as not offered, with its retirement date', () => {
    expect(errors(cert({ examStatus: 'retired' }))).toEqual([
      'a retired exam must be listed as not-offered',
      'a retired exam needs its retirement date (retiresAt)',
    ]);
    const retired = cert({ examStatus: 'retired', availability: 'not-offered' });
    expect(errors({ ...retired, source: { ...retired.source, retiresAt: '2026-07-31' } })).toEqual(
      [],
    );
  });

  it('checks sources, weights and references', () => {
    const c = cert();
    expect(
      errors({
        ...c,
        source: { ...c.source, guideUrl: 'https://example.com/dump', checkedAt: 'today' },
      }),
    ).toEqual([
      'guideUrl must be an https page on the provider’s official site',
      'checkedAt must be an ISO date (YYYY-MM-DD)',
    ]);
    expect(
      errors({ ...c, domains: c.domains.map((d) => ({ ...d, officialWeightPercent: 30 })) }),
    ).toContain('official domain weights add up to 60, not 100');
    const unknown = cert({
      availability: 'planned',
      domains: [
        {
          id: 'd1',
          title: 'One',
          objectives: [
            objective('o1', [
              { skillId: 'nope', depth: 'explain' },
              { skillId: 's1', depth: 'explain' },
              { skillId: 's1', depth: 'apply' },
            ]),
            objective('o1', []),
          ],
        },
      ],
    });
    expect(errors(unknown)).toEqual([
      'unknown skill "nope"',
      'skill "s1" is mapped twice',
      'duplicate objective id',
    ]);
  });
});

describe('publishCertification', () => {
  it('publishes resolved skills and computed coverage, never private question content', () => {
    const { certification, summary } = publishCertification(cert(), [FULL], [lesson('s1')]);
    expect(certification.domains[0]?.objectives[0]?.resolvedSkills).toEqual([
      {
        skillId: 's1',
        technologyId: 'cloud',
        name: 'Skill s1',
        depth: 'explain',
        hasLesson: true,
        questionCount: 12,
      },
    ]);
    expect(summary).toMatchObject({ objectiveCount: 2, coveredCount: 1, hasMockExam: true });
    const text = JSON.stringify(certification);
    expect(text).not.toContain('Question 0 of s1');
    expect(text).not.toContain('Because.');
    expect(text).not.toContain('"answer"');
  });

  it('publishes the reason for an availability when one is given', () => {
    const { certification } = publishCertification(
      cert({ availability: 'in-progress', availabilityNote: 'Needs a cluster.' }),
      [FULL],
      LESSONS,
    );
    expect(certification.availabilityNote).toBe('Needs a cluster.');
    expect(publishCertification(cert(), [FULL], LESSONS).certification).not.toHaveProperty(
      'availabilityNote',
    );
  });

  it('offers no mock exam unless the certification is available', () => {
    expect(
      publishCertification(cert({ availability: 'planned' }), [FULL], LESSONS).summary.hasMockExam,
    ).toBe(false);
  });
});
