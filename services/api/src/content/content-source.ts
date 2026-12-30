import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  type CatalogSkill,
  type Certification,
  certificationFile,
  CERTIFICATIONS_FILE,
  type CertificationsFile,
  type Challenge,
  challengeFile,
  type ChallengeGrading,
  COMPANY_INDEX_FILE,
  type CompanyContent,
  companyFile,
  type CompanyIndexFile,
  type JobRole,
  type Lesson,
  lessonFile,
  type PlannedChallenge,
  MANIFEST_FILE,
  type RolesFile,
  type Scenario,
  scenarioFile,
  type ScenarioGrading,
  type ScenariosFile,
  type TaxonomyFile,
  type PublicManifest,
  type Skill,
  type SplitQuestion,
  trackFile,
  type TrackCatalog,
  type WebChallenge,
  webChallengeFile,
  type WebChallengeGrading,
  webChallengeGradingFile,
  type WebImplementation,
} from '@pracstack/content-model';

/**
 * The content the API needs: the public catalogs plus the private question
 * bank (answers, hints, explanations). Loaded once at startup.
 */
export interface ContentSource {
  readonly contentVersion: string;
  hasTechnology(technologyId: string): boolean;
  findSkill(skillId: string): { readonly technologyId: string; readonly skill: Skill } | undefined;
  /** A lesson that is not a public file (a certification uses it): for signed-in users. */
  findPrivateLesson(skillId: string): Lesson | undefined;
  /** The ids of a technology's skills. */
  skillIds(technologyId: string): readonly string[];
  questions(skillId: string): readonly SplitQuestion[];
  findQuestion(questionId: string): SplitQuestion | undefined;
  /** A coding challenge with its private grading data (hidden tests). */
  findChallenge(challengeId: string): ChallengeWithGrading | undefined;
  /** Company search index and data sources. Private: served to signed-in users. */
  companyIndex(): CompanyIndexFile;
  findCompany(companyId: string): CompanyContent | undefined;
  /** Announced challenges (Coming soon); metadata only. */
  findPlannedChallenge(id: string): PlannedChallenge | undefined;
  /** Job roles (public content). */
  findRole(id: string): JobRole | undefined;
  /** Whether a taxonomy term id exists (saved plans store term ids). */
  hasTerm(termId: string): boolean;
  /** An Enterprise Scenario with its private answer keys. */
  findScenario(id: string): ScenarioWithGrading | undefined;
  /** Scenario ids, in catalog order. */
  scenarioIds(): readonly string[];
  /** A Web Development Challenge with its starter projects and private grading data. */
  findWebChallenge(id: string): WebChallengeWithGrading | undefined;
  /** Web challenge ids, in catalog order. */
  webChallengeIds(): readonly string[];
  /** A certification path: objectives, the skills mapped to them and its mock exam blueprint. */
  findCertification(id: string): Certification | undefined;
  /** The certification catalog. Private: served to signed-in users. */
  certificationCatalog(): CertificationsFile;
  /** Certification ids, in catalog order. */
  certificationIds(): readonly string[];
}

export interface WebChallengeWithGrading {
  readonly challenge: WebChallenge;
  readonly projects: readonly WebImplementation[];
  readonly grading: WebChallengeGrading;
}

export interface ScenarioWithGrading {
  readonly scenario: Scenario;
  readonly grading: ScenarioGrading;
}

/** Job roles and taxonomy term ids, for validating preparation choices. */
export interface PreparationContent {
  readonly roles: readonly JobRole[];
  readonly termIds: readonly string[];
}

const NO_PREPARATION: PreparationContent = { roles: [], termIds: [] };

export interface CompanyData {
  readonly index: CompanyIndexFile;
  readonly companies: readonly CompanyContent[];
}

const NO_COMPANIES: CompanyData = { index: { sources: [], companies: [] }, companies: [] };

export interface ChallengeWithGrading {
  readonly challenge: Challenge;
  readonly grading: ChallengeGrading;
}

export function createContentSource(
  contentVersion: string,
  catalogs: readonly TrackCatalog[],
  questionsBySkill: Readonly<Record<string, readonly SplitQuestion[]>>,
  challenges: readonly ChallengeWithGrading[] = [],
  companies: CompanyData = NO_COMPANIES,
  planned: readonly PlannedChallenge[] = [],
  preparation: PreparationContent = NO_PREPARATION,
  scenarios: readonly ScenarioWithGrading[] = [],
  webChallenges: readonly WebChallengeWithGrading[] = [],
  certifications: readonly Certification[] = [],
  certificationCatalog: CertificationsFile = { certifications: [] },
  readPrivateLesson: (skillId: string, version: number) => Lesson | undefined = () => undefined,
): ContentSource {
  const certificationMap = new Map(certifications.map((c) => [c.id, c]));
  const webMap = new Map(webChallenges.map((w) => [w.challenge.id, w]));
  const scenarioMap = new Map(scenarios.map((s) => [s.scenario.id, s]));
  const roleMap = new Map(preparation.roles.map((r) => [r.id, r]));
  const termIds = new Set(preparation.termIds);
  const companyMap = new Map(companies.companies.map((c) => [c.company.id, c]));
  const plannedMap = new Map(planned.map((p) => [p.id, p]));
  const challengeMap = new Map(challenges.map((c) => [c.challenge.id, c]));
  const skills = new Map<string, { technologyId: string; skill: CatalogSkill }>();
  for (const catalog of catalogs) {
    for (const skill of catalog.skills) {
      skills.set(skill.id, { technologyId: catalog.technology.id, skill });
    }
  }
  const questions = new Map<string, SplitQuestion>();
  for (const list of Object.values(questionsBySkill)) {
    for (const q of list) questions.set(q.question.id, q);
  }
  const technologies = new Set(catalogs.map((c) => c.technology.id));

  return {
    contentVersion,
    hasTechnology: (id) => technologies.has(id),
    findSkill: (id) => skills.get(id),
    findPrivateLesson: (skillId) => {
      // Only ids and versions from the catalog reach the reader, never request input.
      const skill = skills.get(skillId)?.skill;
      return skill?.lesson?.signInRequired
        ? readPrivateLesson(skill.id, skill.lesson.version)
        : undefined;
    },
    skillIds: (technologyId) =>
      [...skills.entries()].filter(([, s]) => s.technologyId === technologyId).map(([id]) => id),
    questions: (skillId) => questionsBySkill[skillId] ?? [],
    findQuestion: (id) => questions.get(id),
    findChallenge: (id) => challengeMap.get(id),
    companyIndex: () => companies.index,
    findCompany: (id) => companyMap.get(id),
    findPlannedChallenge: (id) => plannedMap.get(id),
    findRole: (id) => roleMap.get(id),
    hasTerm: (id) => termIds.has(id),
    findScenario: (id) => scenarioMap.get(id),
    scenarioIds: () => scenarios.map((s) => s.scenario.id),
    findWebChallenge: (id) => webMap.get(id),
    webChallengeIds: () => webChallenges.map((w) => w.challenge.id),
    findCertification: (id) => certificationMap.get(id),
    certificationCatalog: () => certificationCatalog,
    certificationIds: () => certifications.map((c) => c.id),
  };
}

/** Reads the generated content (`npm run content:build`) from `content/dist`. */
export function loadContentSource(contentDist: string): ContentSource {
  const read = <T>(...parts: string[]): T =>
    JSON.parse(readFileSync(join(contentDist, ...parts), 'utf8')) as T;

  let manifest: PublicManifest;
  try {
    manifest = read<PublicManifest>('public', MANIFEST_FILE);
  } catch {
    throw new Error(`No generated content in ${contentDist}. Run "npm run content:build" first.`);
  }

  const catalogs = manifest.technologies.map((t) => read<TrackCatalog>('public', trackFile(t.id)));
  const questionsBySkill: Record<string, SplitQuestion[]> = {};
  for (const catalog of catalogs) {
    const dir = join(contentDist, 'private', 'skill-mastery', catalog.technology.id);
    for (const file of readdirSync(dir).filter((f) => f.endsWith('.questions.json'))) {
      questionsBySkill[file.replace(/\.questions\.json$/, '')] = read<SplitQuestion[]>(
        'private',
        'skill-mastery',
        catalog.technology.id,
        file,
      );
    }
  }
  const challenges = manifest.challenges.map((summary) => ({
    challenge: read<Challenge>('public', challengeFile(summary.id, summary.version)),
    grading: read<ChallengeGrading>(
      'private',
      'challenges',
      `${summary.id}@${summary.version}.grading.json`,
    ),
  }));
  let companies = NO_COMPANIES;
  if (existsSync(join(contentDist, 'private', COMPANY_INDEX_FILE))) {
    const index = read<CompanyIndexFile>('private', COMPANY_INDEX_FILE);
    companies = {
      index,
      companies: index.companies.map((c) => read<CompanyContent>('private', companyFile(c.id))),
    };
  }
  let preparation = NO_PREPARATION;
  if (manifest.preparation) {
    preparation = {
      roles: read<RolesFile>('public', manifest.preparation.rolesFile).roles,
      termIds: read<TaxonomyFile>('public', manifest.preparation.taxonomyFile).terms.map(
        (t) => t.id,
      ),
    };
  }
  let scenarios: ScenarioWithGrading[] = [];
  if (manifest.scenariosFile) {
    scenarios = read<ScenariosFile>('public', manifest.scenariosFile).scenarios.map((s) => ({
      scenario: read<Scenario>('public', scenarioFile(s.id, s.version)),
      grading: read<ScenarioGrading>('private', 'scenarios', `${s.id}@${s.version}.grading.json`),
    }));
  }
  const webChallenges: WebChallengeWithGrading[] = (manifest.webChallenges ?? []).map((w) => {
    const detail = read<{ challenge: WebChallenge; projects: WebImplementation[] }>(
      'private',
      webChallengeFile(w.id, w.version),
    );
    return {
      ...detail,
      grading: read<WebChallengeGrading>('private', webChallengeGradingFile(w.id, w.version)),
    };
  });
  const certificationCatalog: CertificationsFile = existsSync(
    join(contentDist, 'private', CERTIFICATIONS_FILE),
  )
    ? read<CertificationsFile>('private', CERTIFICATIONS_FILE)
    : { certifications: [] };
  const certifications = certificationCatalog.certifications.map((c) =>
    read<Certification>('private', certificationFile(c.id)),
  );
  return createContentSource(
    manifest.contentVersion,
    catalogs,
    questionsBySkill,
    challenges,
    companies,
    manifest.plannedChallenges ?? [],
    preparation,
    scenarios,
    webChallenges,
    certifications,
    certificationCatalog,
    // Read when asked for: most requests need no lesson, and startup stays fast.
    (skillId, version) => read<Lesson>('private', lessonFile(skillId, version)),
  );
}
