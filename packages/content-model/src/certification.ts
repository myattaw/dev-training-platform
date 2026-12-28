import type { LessonSource } from './lesson';
import type { TrackSource } from './skill';
import { ID_PATTERN, type ValidationIssue } from './validate';

/**
 * Certification preparation paths.
 *
 * A certification is a versioned list of the exam's official objectives. Each
 * objective points at Skill Mastery skills: the lessons and questions belong
 * to the skills, so one concept is written once and can serve several
 * certifications at different depths.
 *
 * Coverage is computed from what exists (a lesson, distinct question families,
 * labs), never declared. A certification may only be published as `available`
 * when the computed coverage is complete (validateCertifications).
 *
 * Everything here is public: it describes the exam and the learning material,
 * never questions or answers.
 */

export type CertificationProvider =
  'aws' | 'microsoft' | 'linux-foundation' | 'hashicorp' | 'red-hat' | 'other';

export const CERTIFICATION_PROVIDERS: Readonly<Record<CertificationProvider, string>> = {
  aws: 'Amazon Web Services',
  microsoft: 'Microsoft',
  'linux-foundation': 'The Linux Foundation',
  hashicorp: 'HashiCorp',
  'red-hat': 'Red Hat',
  other: 'Other',
};

/**
 * `performance-based` is for exams with no published level that are solved by
 * doing tasks in a live environment (CKA, CKAD) instead of answering questions.
 */
export type CertificationLevel =
  'foundational' | 'associate' | 'professional' | 'specialty' | 'performance-based';

/** Whether the exam itself can still be taken, as checked on `source.checkedAt`. */
export type ExamStatus = 'active' | 'retired';

/**
 * What PracStack offers for the exam.
 * - `available`: every objective is covered and mock exams can be taken.
 * - `in-progress`: partly written; the syllabus shows what is and is not covered.
 * - `planned`: objectives are mapped, little or nothing is written yet.
 * - `not-offered`: listed for information only (a retired exam).
 */
export type CertificationAvailability = 'available' | 'in-progress' | 'planned' | 'not-offered';

/**
 * How deeply an objective must be mastered, and how deeply a skill teaches it.
 * Ordered: each level includes the ones before it.
 */
export type ObjectiveDepth = 'awareness' | 'explain' | 'apply' | 'troubleshoot' | 'execute';

export const OBJECTIVE_DEPTHS: readonly ObjectiveDepth[] = [
  'awareness',
  'explain',
  'apply',
  'troubleshoot',
  'execute',
];

export const depthRank = (depth: ObjectiveDepth): number => OBJECTIVE_DEPTHS.indexOf(depth);

/** Where the objectives come from, and when that was last checked. */
export interface CertificationSourceInfo {
  /** The official exam guide or study guide. */
  readonly guideUrl: string;
  /** The official certification page. */
  readonly certificationUrl: string;
  /** Guide version, when the provider publishes one. */
  readonly guideVersion?: string;
  /** ISO date the guide (or its skills outline) was published or last revised, when shown. */
  readonly guidePublishedAt?: string;
  /** ISO date PracStack last read the official pages. */
  readonly checkedAt: string;
  /** ISO date the exam retires or retired, when announced. */
  readonly retiresAt?: string;
  /** Anything a learner should know about the exam's status. */
  readonly statusNote?: string;
}

/** Facts about the real exam, as published by the provider. */
export interface ExamFormat {
  /** Questions that count toward the score. */
  readonly scoredQuestions?: number;
  /** Unscored (pretest) questions mixed in. */
  readonly unscoredQuestions?: number;
  readonly durationMinutes?: number;
  readonly questionTypes: readonly string[];
  /** The provider's passing mark on its own scale, e.g. 700 on 100 to 1000. */
  readonly passingScore?: {
    readonly score: number;
    readonly scaleMin: number;
    readonly scaleMax: number;
  };
  /** Other published facts (delivery, price, validity), each a short sentence. */
  readonly notes: readonly string[];
}

/** One skill that teaches (part of) an objective. */
export interface ObjectiveSkill {
  readonly skillId: string;
  /** The depth this skill's lesson and questions reach for this objective. */
  readonly depth: ObjectiveDepth;
}

export interface CertificationObjective {
  /** Stable id, unique within the certification, e.g. `clf-1-1`. */
  readonly id: string;
  /** The provider's own reference, e.g. `Task Statement 1.1`. */
  readonly officialReference: string;
  /** The objective, in the provider's (short) wording. */
  readonly title: string;
  /** What it asks for, in our own words. */
  readonly summary: string;
  /** The depth the exam expects. */
  readonly requiredDepth: ObjectiveDepth;
  /** Skills that teach it. Empty when nothing is written yet. */
  readonly skills: readonly ObjectiveSkill[];
  /**
   * The exam tests this by doing (commands in a live environment), so
   * questions alone can never cover it: it needs `labIds`.
   */
  readonly requiresHandsOn?: boolean;
  /** Hands-on labs for this objective. None exist yet; reserved. */
  readonly labIds?: readonly string[];
}

export interface CertificationDomain {
  readonly id: string;
  readonly title: string;
  /** Share of scored content, when the provider publishes exact weights. */
  readonly officialWeightPercent?: number;
  /** The provider's weight range (Microsoft publishes ranges), e.g. [25, 30]. */
  readonly officialWeightRange?: readonly [number, number];
  readonly objectives: readonly CertificationObjective[];
}

/** How PracStack's own practice exam for this certification is put together. */
export interface MockExamBlueprint {
  /** Questions in a full mock exam. */
  readonly questionCount: number;
  readonly durationMinutes: number;
  /**
   * PracStack's practice benchmark as a percentage of questions correct. It is
   * not the provider's passing score (which is scaled) and is labeled as such.
   */
  readonly benchmarkPercent: number;
}

export interface CertificationSource {
  /** Stable id, e.g. `aws-clf-c02`. */
  readonly id: string;
  /** Increment when objectives or mappings change. Attempts record it. */
  readonly version: number;
  readonly provider: CertificationProvider;
  readonly title: string;
  readonly examCode: string;
  readonly level: CertificationLevel;
  readonly examStatus: ExamStatus;
  readonly availability: CertificationAvailability;
  /**
   * Why the certification has this availability, when the general note for it
   * would mislead: for example an exam that stays `in-progress` because it
   * needs hands-on labs, not because lessons are still being written.
   */
  readonly availabilityNote?: string;
  readonly summary: string;
  readonly audience: string;
  /** Recommended before starting, in plain sentences. */
  readonly prerequisites: readonly string[];
  readonly source: CertificationSourceInfo;
  readonly examFormat: ExamFormat;
  readonly domains: readonly CertificationDomain[];
  /** Required for `available` certifications. */
  readonly mockExam?: MockExamBlueprint;
}

/* ---------- Coverage (computed by the content build) ---------- */

/** Fewer distinct question families than this cannot assess an objective. */
export const MIN_FAMILIES_PER_OBJECTIVE = 5;
/** A full mock exam must be drawable this many times over without reusing a family. */
export const MIN_MOCK_FORMS = 2;

export type ObjectiveCoverageLevel = 'covered' | 'partial' | 'none';

export interface ObjectiveCoverage {
  readonly objectiveId: string;
  /** A lesson exists for every mapped skill, at the required depth. */
  readonly content: ObjectiveCoverageLevel;
  /** Enough distinct question families at the required depth. */
  readonly practice: ObjectiveCoverageLevel;
  /** `not-required` unless the objective is performance-based. */
  readonly handsOn: ObjectiveCoverageLevel | 'not-required';
  /** Skills with a lesson / all mapped skills. */
  readonly lessons: number;
  readonly skills: number;
  /** Distinct question families and questions across the mapped skills. */
  readonly families: number;
  readonly questions: number;
  /** Why it is not fully covered, for the report. Empty when covered. */
  readonly gaps: readonly string[];
}

export interface CertificationCoverage {
  readonly objectives: readonly ObjectiveCoverage[];
  readonly objectiveCount: number;
  /** Objectives whose content, practice and hands-on are all covered. */
  readonly coveredCount: number;
  readonly contentCoveredCount: number;
  readonly practiceCoveredCount: number;
  /** Objectives that need hands-on labs, and how many have them. */
  readonly handsOnRequiredCount: number;
  readonly handsOnCoveredCount: number;
  /** Covered share of the exam by official weight (0 to 100), when weights are published. */
  readonly weightedPercent?: number;
  /** Distinct question families and questions across the whole certification. */
  readonly families: number;
  readonly questions: number;
  /** How many full mock exams can be drawn without reusing a question family. */
  readonly mockForms: number;
}

/** Whether every objective is fully covered. */
export const isFullyCovered = (c: CertificationCoverage): boolean =>
  c.objectiveCount > 0 && c.coveredCount === c.objectiveCount;

/* ---------- Published shapes ---------- */

export const CERTIFICATIONS_FILE = 'certifications.json';

export const certificationFile = (id: string): string => `certifications/${id}.json`;

/** An objective as published: the definition plus where its material is. */
export interface PublishedObjective extends CertificationObjective {
  readonly coverage: ObjectiveCoverage;
  /** The mapped skills, resolved for linking. */
  readonly resolvedSkills: readonly {
    readonly skillId: string;
    readonly technologyId: string;
    readonly name: string;
    readonly depth: ObjectiveDepth;
    readonly hasLesson: boolean;
    readonly questionCount: number;
  }[];
}

export interface PublishedDomain extends Omit<CertificationDomain, 'objectives'> {
  readonly objectives: readonly PublishedObjective[];
}

/** certifications/<id>.json */
export interface Certification extends Omit<CertificationSource, 'domains'> {
  readonly domains: readonly PublishedDomain[];
  readonly coverage: CertificationCoverage;
}

/** An entry of certifications.json (the catalog). */
export interface CertificationSummary {
  readonly id: string;
  readonly version: number;
  readonly provider: CertificationProvider;
  readonly title: string;
  readonly examCode: string;
  readonly level: CertificationLevel;
  readonly examStatus: ExamStatus;
  readonly availability: CertificationAvailability;
  readonly summary: string;
  readonly checkedAt: string;
  readonly retiresAt?: string;
  readonly domainCount: number;
  readonly objectiveCount: number;
  readonly coveredCount: number;
  readonly weightedPercent?: number;
  readonly questions: number;
  readonly hasMockExam: boolean;
}

export interface CertificationsFile {
  readonly certifications: readonly CertificationSummary[];
}

/* ---------- Coverage computation ---------- */

interface SkillFacts {
  readonly technologyId: string;
  readonly name: string;
  readonly hasLesson: boolean;
  readonly families: ReadonlySet<string>;
  readonly questionCount: number;
}

function skillFacts(
  tracks: readonly TrackSource[],
  lessons: readonly LessonSource[],
): Map<string, SkillFacts> {
  const withLesson = new Set(lessons.map((l) => l.skillId));
  const facts = new Map<string, SkillFacts>();
  for (const track of tracks) {
    for (const topic of track.topics) {
      for (const skill of topic.skills) {
        facts.set(skill.id, {
          technologyId: track.id,
          name: skill.name,
          hasLesson: withLesson.has(skill.id),
          families: new Set(skill.questions.map((q) => q.family ?? q.id)),
          questionCount: skill.questions.length,
        });
      }
    }
  }
  return facts;
}

const objectivesOf = (c: CertificationSource): CertificationObjective[] =>
  c.domains.flatMap((d) => d.objectives);

/** A domain's weight: the exact one, else the middle of the range. */
export function domainWeight(domain: CertificationDomain): number | undefined {
  if (domain.officialWeightPercent !== undefined) return domain.officialWeightPercent;
  const range = domain.officialWeightRange;
  return range ? (range[0] + range[1]) / 2 : undefined;
}

/**
 * How many questions of an `n`-question exam come from each domain, by
 * official weight (largest-remainder rounding, so the counts add up to `n`).
 * Domains without weights share equally.
 */
export function allocateByWeight(
  domains: readonly Pick<
    CertificationDomain,
    'id' | 'officialWeightPercent' | 'officialWeightRange'
  >[],
  n: number,
): Map<string, number> {
  const weights = domains.map((d) => domainWeight(d as CertificationDomain) ?? 1);
  const total = weights.reduce((a, b) => a + b, 0);
  const exact = weights.map((w) => (total > 0 ? (w / total) * n : 0));
  const counts = exact.map(Math.floor);
  let left = n - counts.reduce((a, b) => a + b, 0);
  const order = exact
    .map((x, i) => ({ i, rest: x - Math.floor(x) }))
    .sort((a, b) => b.rest - a.rest || a.i - b.i);
  for (const { i } of order) {
    if (left <= 0) break;
    counts[i] = (counts[i] ?? 0) + 1;
    left--;
  }
  return new Map(domains.map((d, i) => [d.id, counts[i] ?? 0]));
}

export function computeCoverage(
  certification: CertificationSource,
  tracks: readonly TrackSource[],
  lessons: readonly LessonSource[],
  labIds: ReadonlySet<string> = new Set(),
): CertificationCoverage {
  const facts = skillFacts(tracks, lessons);
  const required = (o: CertificationObjective) => depthRank(o.requiredDepth);

  const coverageOf = (o: CertificationObjective): ObjectiveCoverage => {
    const gaps: string[] = [];
    const mapped = o.skills.filter((s) => facts.has(s.skillId));
    // Only skills that reach the required depth count as covering the objective.
    const deep = mapped.filter((s) => depthRank(s.depth) >= required(o));
    const lessons = mapped.filter((s) => facts.get(s.skillId)?.hasLesson).length;
    const deepWithLesson = deep.filter((s) => facts.get(s.skillId)?.hasLesson);
    const families = new Set(deep.flatMap((s) => [...(facts.get(s.skillId)?.families ?? [])]));
    const questions = deep.reduce((n, s) => n + (facts.get(s.skillId)?.questionCount ?? 0), 0);

    let content: ObjectiveCoverageLevel;
    if (mapped.length === 0) {
      content = 'none';
      gaps.push('no skill is mapped to this objective');
    } else if (deep.length === 0) {
      content = 'partial';
      gaps.push(`mapped skills stop short of the required depth (${o.requiredDepth})`);
    } else if (deepWithLesson.length < deep.length || lessons < mapped.length) {
      content = lessons === 0 ? 'none' : 'partial';
      gaps.push(`${mapped.length - lessons} of ${mapped.length} mapped skills have no lesson`);
    } else {
      content = 'covered';
    }

    let practice: ObjectiveCoverageLevel;
    if (families.size >= MIN_FAMILIES_PER_OBJECTIVE) {
      practice = 'covered';
    } else {
      practice = families.size === 0 ? 'none' : 'partial';
      gaps.push(
        `${families.size} distinct question ${families.size === 1 ? 'family' : 'families'} at the required depth (needs ${MIN_FAMILIES_PER_OBJECTIVE})`,
      );
    }

    let handsOn: ObjectiveCoverage['handsOn'] = 'not-required';
    if (o.requiresHandsOn) {
      const labs = (o.labIds ?? []).filter((id) => labIds.has(id));
      handsOn = labs.length > 0 ? 'covered' : 'none';
      if (labs.length === 0) gaps.push('needs a hands-on lab in a real environment; none exists');
    }

    return {
      objectiveId: o.id,
      content,
      practice,
      handsOn,
      lessons,
      skills: mapped.length,
      families: families.size,
      questions,
      gaps,
    };
  };

  const objectives = objectivesOf(certification).map(coverageOf);
  const byId = new Map(objectives.map((o) => [o.objectiveId, o]));
  const full = (o: ObjectiveCoverage): boolean =>
    o.content === 'covered' &&
    o.practice === 'covered' &&
    (o.handsOn === 'covered' || o.handsOn === 'not-required');

  // Weighted coverage: each domain's weight is shared equally by its objectives.
  let weightedPercent: number | undefined;
  const weights = certification.domains.map(domainWeight);
  if (weights.length > 0 && weights.every((w) => w !== undefined)) {
    const total = weights.reduce<number>((a, w) => a + (w ?? 0), 0);
    let covered = 0;
    certification.domains.forEach((d, i) => {
      if (d.objectives.length === 0) return;
      const done = d.objectives.filter((o) => full(byId.get(o.id) as ObjectiveCoverage)).length;
      covered += ((weights[i] ?? 0) * done) / d.objectives.length;
    });
    weightedPercent = total > 0 ? Math.round((covered / total) * 1000) / 10 : 0;
  }

  // The bank: every skill that reaches the depth of an objective it is mapped to, once.
  // Related material below that depth is not counted as practice for this exam.
  const skillIds = new Set(
    objectivesOf(certification).flatMap((o) =>
      o.skills.filter((x) => depthRank(x.depth) >= required(o)).map((x) => x.skillId),
    ),
  );
  const allFamilies = new Set<string>();
  let questions = 0;
  for (const id of skillIds) {
    const f = facts.get(id);
    if (!f) continue;
    for (const family of f.families) allFamilies.add(family);
    questions += f.questionCount;
  }

  return {
    objectives,
    objectiveCount: objectives.length,
    coveredCount: objectives.filter(full).length,
    contentCoveredCount: objectives.filter((o) => o.content === 'covered').length,
    practiceCoveredCount: objectives.filter((o) => o.practice === 'covered').length,
    handsOnRequiredCount: objectives.filter((o) => o.handsOn !== 'not-required').length,
    handsOnCoveredCount: objectives.filter((o) => o.handsOn === 'covered').length,
    ...(weightedPercent !== undefined ? { weightedPercent } : {}),
    families: allFamilies.size,
    questions,
    mockForms: mockForms(certification, facts),
  };
}

/**
 * How many full mock exams the bank supports without reusing a question
 * family: the scarcest domain decides. A skill mapped to several domains is
 * counted for the first one only, as the exam engine does.
 */
function mockForms(certification: CertificationSource, facts: Map<string, SkillFacts>): number {
  if (!certification.mockExam) return 0;
  const allocation = allocateByWeight(certification.domains, certification.mockExam.questionCount);
  const claimed = new Set<string>();
  let forms = Infinity;
  for (const domain of certification.domains) {
    const families = new Set<string>();
    for (const o of domain.objectives) {
      for (const s of o.skills) {
        if (claimed.has(s.skillId)) continue;
        for (const f of facts.get(s.skillId)?.families ?? []) families.add(f);
      }
    }
    for (const o of domain.objectives) for (const s of o.skills) claimed.add(s.skillId);
    const needed = allocation.get(domain.id) ?? 0;
    if (needed > 0) forms = Math.min(forms, Math.floor(families.size / needed));
  }
  return Number.isFinite(forms) ? forms : 0;
}

/** The published certification: the source, resolved skills and computed coverage. */
export function publishCertification(
  certification: CertificationSource,
  tracks: readonly TrackSource[],
  lessons: readonly LessonSource[],
): { readonly certification: Certification; readonly summary: CertificationSummary } {
  const facts = skillFacts(tracks, lessons);
  const coverage = computeCoverage(certification, tracks, lessons);
  const byId = new Map(coverage.objectives.map((o) => [o.objectiveId, o]));
  const domains: PublishedDomain[] = certification.domains.map((d) => ({
    id: d.id,
    title: d.title,
    ...(d.officialWeightPercent !== undefined
      ? { officialWeightPercent: d.officialWeightPercent }
      : {}),
    ...(d.officialWeightRange ? { officialWeightRange: d.officialWeightRange } : {}),
    objectives: d.objectives.map((o) => ({
      id: o.id,
      officialReference: o.officialReference,
      title: o.title,
      summary: o.summary,
      requiredDepth: o.requiredDepth,
      skills: o.skills.map((s) => ({ skillId: s.skillId, depth: s.depth })),
      ...(o.requiresHandsOn ? { requiresHandsOn: true } : {}),
      ...(o.labIds?.length ? { labIds: [...o.labIds] } : {}),
      coverage: byId.get(o.id) as ObjectiveCoverage,
      resolvedSkills: o.skills.flatMap((s) => {
        const f = facts.get(s.skillId);
        return f
          ? [
              {
                skillId: s.skillId,
                technologyId: f.technologyId,
                name: f.name,
                depth: s.depth,
                hasLesson: f.hasLesson,
                questionCount: f.questionCount,
              },
            ]
          : [];
      }),
    })),
  }));
  const published: Certification = {
    id: certification.id,
    version: certification.version,
    provider: certification.provider,
    title: certification.title,
    examCode: certification.examCode,
    level: certification.level,
    examStatus: certification.examStatus,
    availability: certification.availability,
    ...(certification.availabilityNote ? { availabilityNote: certification.availabilityNote } : {}),
    summary: certification.summary,
    audience: certification.audience,
    prerequisites: [...certification.prerequisites],
    source: certification.source,
    examFormat: certification.examFormat,
    ...(certification.mockExam ? { mockExam: certification.mockExam } : {}),
    domains,
    coverage,
  };
  const summary: CertificationSummary = {
    id: certification.id,
    version: certification.version,
    provider: certification.provider,
    title: certification.title,
    examCode: certification.examCode,
    level: certification.level,
    examStatus: certification.examStatus,
    availability: certification.availability,
    summary: certification.summary,
    checkedAt: certification.source.checkedAt,
    ...(certification.source.retiresAt ? { retiresAt: certification.source.retiresAt } : {}),
    domainCount: certification.domains.length,
    objectiveCount: coverage.objectiveCount,
    coveredCount: coverage.coveredCount,
    ...(coverage.weightedPercent !== undefined
      ? { weightedPercent: coverage.weightedPercent }
      : {}),
    questions: coverage.questions,
    hasMockExam: certification.availability === 'available' && !!certification.mockExam,
  };
  return { certification: published, summary };
}

/* ---------- Validation ---------- */

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const OFFICIAL_HOSTS: Readonly<Record<CertificationProvider, readonly string[]>> = {
  aws: ['docs.aws.amazon.com', 'aws.amazon.com'],
  microsoft: ['learn.microsoft.com'],
  'linux-foundation': ['training.linuxfoundation.org', 'www.cncf.io', 'github.com'],
  hashicorp: ['developer.hashicorp.com', 'www.hashicorp.com'],
  'red-hat': ['www.redhat.com'],
  other: [],
};

function officialUrl(provider: CertificationProvider, url: string): boolean {
  try {
    const parsed = new URL(url);
    const hosts = OFFICIAL_HOSTS[provider];
    return parsed.protocol === 'https:' && (hosts.length === 0 || hosts.includes(parsed.host));
  } catch {
    return false;
  }
}

/**
 * Structure, references and honesty of certification definitions.
 *
 * The honesty rules are errors, so they stop the build: an `available`
 * certification must be an active exam with every objective fully covered by
 * evidence (lessons, enough distinct question families, labs where the exam is
 * performance-based) and a bank large enough for repeatable mock exams.
 */
export function validateCertifications(
  certifications: readonly CertificationSource[],
  tracks: readonly TrackSource[],
  lessons: readonly LessonSource[],
): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const error = (path: string, message: string): void =>
    void issues.push({ severity: 'error', path, message });
  const warning = (path: string, message: string): void =>
    void issues.push({ severity: 'warning', path, message });
  const skillIds = new Set(
    tracks.flatMap((t) => t.topics.flatMap((x) => x.skills.map((s) => s.id))),
  );

  const seen = new Set<string>();
  for (const c of certifications) {
    const path = `certification:${c.id}`;
    if (!ID_PATTERN.test(c.id)) error(path, `id "${c.id}" must be lowercase kebab-case`);
    if (seen.has(c.id)) error(path, 'duplicate certification id');
    seen.add(c.id);
    if (!Number.isInteger(c.version) || c.version < 1)
      error(path, 'version must be a positive integer');
    for (const [field, value] of [
      ['title', c.title],
      ['examCode', c.examCode],
      ['summary', c.summary],
      ['audience', c.audience],
    ] as const) {
      if (value.trim() === '') error(path, `${field} must not be empty`);
    }

    // Sources: official pages only, with the date they were read.
    if (!officialUrl(c.provider, c.source.guideUrl)) {
      error(`${path}/source`, 'guideUrl must be an https page on the provider’s official site');
    }
    if (!officialUrl(c.provider, c.source.certificationUrl)) {
      error(
        `${path}/source`,
        'certificationUrl must be an https page on the provider’s official site',
      );
    }
    for (const [field, value] of [
      ['checkedAt', c.source.checkedAt],
      ['guidePublishedAt', c.source.guidePublishedAt],
      ['retiresAt', c.source.retiresAt],
    ] as const) {
      if (value !== undefined && !ISO_DATE.test(value)) {
        error(`${path}/source`, `${field} must be an ISO date (YYYY-MM-DD)`);
      }
    }

    // Domains and objectives.
    if (c.domains.length === 0) error(path, 'a certification needs at least one domain');
    const exact = c.domains.filter((d) => d.officialWeightPercent !== undefined);
    if (exact.length > 0 && exact.length < c.domains.length) {
      error(path, 'give every domain an exact weight, or none');
    }
    if (exact.length === c.domains.length && c.domains.length > 0) {
      const total = exact.reduce((n, d) => n + (d.officialWeightPercent ?? 0), 0);
      if (total !== 100) error(path, `official domain weights add up to ${total}, not 100`);
    }
    const domainIds = new Set<string>();
    const objectiveIds = new Set<string>();
    for (const d of c.domains) {
      const domainPath = `${path}/${d.id}`;
      if (!ID_PATTERN.test(d.id)) error(domainPath, 'domain id must be lowercase kebab-case');
      if (domainIds.has(d.id)) error(domainPath, 'duplicate domain id');
      domainIds.add(d.id);
      if (d.officialWeightRange && d.officialWeightRange[0] > d.officialWeightRange[1]) {
        error(domainPath, 'officialWeightRange must be [low, high]');
      }
      if (d.objectives.length === 0) error(domainPath, 'a domain needs at least one objective');
      for (const o of d.objectives) {
        const objectivePath = `${domainPath}/${o.id}`;
        if (!ID_PATTERN.test(o.id))
          error(objectivePath, 'objective id must be lowercase kebab-case');
        if (objectiveIds.has(o.id)) error(objectivePath, 'duplicate objective id');
        objectiveIds.add(o.id);
        if (o.title.trim() === '' || o.summary.trim() === '' || o.officialReference.trim() === '') {
          error(objectivePath, 'title, summary and officialReference must not be empty');
        }
        const mapped = new Set<string>();
        for (const s of o.skills) {
          if (!skillIds.has(s.skillId)) error(objectivePath, `unknown skill "${s.skillId}"`);
          if (mapped.has(s.skillId)) error(objectivePath, `skill "${s.skillId}" is mapped twice`);
          mapped.add(s.skillId);
        }
        if (o.labIds?.length) {
          error(objectivePath, 'labIds refers to hands-on labs, which do not exist yet');
        }
      }
    }

    // Honesty: what is claimed must be what exists.
    const coverage = computeCoverage(c, tracks, lessons);
    if (c.examStatus === 'retired' && c.availability !== 'not-offered') {
      error(path, 'a retired exam must be listed as not-offered');
    }
    if (c.examStatus === 'retired' && !c.source.retiresAt) {
      error(`${path}/source`, 'a retired exam needs its retirement date (retiresAt)');
    }
    if (c.availability === 'available') {
      for (const o of coverage.objectives) {
        if (o.gaps.length > 0) {
          error(`${path}/${o.objectiveId}`, `listed as available, but: ${o.gaps.join('; ')}`);
        }
      }
      if (!c.mockExam) {
        error(path, 'an available certification needs a mock exam blueprint');
      } else {
        if (coverage.mockForms < MIN_MOCK_FORMS) {
          error(
            path,
            `the question bank supports ${coverage.mockForms} full mock exam(s) without reusing a family; ${MIN_MOCK_FORMS} are required`,
          );
        }
        if (c.mockExam.benchmarkPercent <= 0 || c.mockExam.benchmarkPercent > 100) {
          error(path, 'mockExam.benchmarkPercent must be between 1 and 100');
        }
        if (c.mockExam.questionCount < 1 || c.mockExam.durationMinutes < 1) {
          error(path, 'mockExam needs a positive question count and duration');
        }
      }
    } else if (
      c.availability === 'in-progress' &&
      coverage.contentCoveredCount === 0 &&
      coverage.practiceCoveredCount === 0
    ) {
      // An exam that waits only for hands-on labs has lessons and practice, and is not warned about.
      warning(path, 'listed as in progress, but no objective has lessons or practice yet');
    }
  }
  return issues;
}
