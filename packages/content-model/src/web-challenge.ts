import type { Difficulty } from './challenge';
import type { InstructionBlock } from './instruction';
import type { MockApiSpec, UiWebTest } from './web-ui';

/**
 * Web Development Challenges: real application projects (several files, a
 * framework, HTTP endpoints) built and run in isolated containers and graded
 * by sending real HTTP requests. Distinct from algorithm Coding Challenges.
 *
 * One canonical challenge (a business problem and its HTTP contract) can have
 * several framework implementations, each with its own starter project and
 * reference solution. A challenge supported by three frameworks is still one
 * challenge.
 *
 * Public: catalog metadata, instructions, the HTTP contract, visible tests,
 * and the starter project (served by the API, never bundled in the web app).
 * Private: hidden tests and reference solutions.
 */

export type WebFramework = 'aspnetcore' | 'spring-boot' | 'django' | 'angular';

export const WEB_FRAMEWORKS: readonly WebFramework[] = [
  'aspnetcore',
  'spring-boot',
  'django',
  'angular',
];

export const WEB_FRAMEWORK_LABELS: Readonly<Record<WebFramework, string>> = {
  aspnetcore: 'ASP.NET Core',
  'spring-boot': 'Spring Boot',
  django: 'Django REST Framework',
  angular: 'Angular',
};

export type WebChallengeCategory =
  | 'rest-apis'
  | 'backend'
  | 'frontend'
  | 'full-stack'
  | 'database'
  | 'debugging'
  | 'testing'
  | 'security'
  | 'refactoring'
  | 'business-logic'
  | 'auth'
  | 'performance'
  | 'architecture';

export const WEB_CATEGORY_LABELS: Readonly<Record<WebChallengeCategory, string>> = {
  'rest-apis': 'REST APIs',
  backend: 'Backend development',
  frontend: 'Frontend development',
  'full-stack': 'Full-stack development',
  database: 'Database integration',
  debugging: 'Debugging',
  testing: 'Testing',
  security: 'Security',
  refactoring: 'Refactoring',
  'business-logic': 'Business logic',
  auth: 'Authentication and authorization',
  performance: 'Performance',
  architecture: 'Application architecture',
};

/** Who may open a challenge. Enforced by the API (never by the browser). */
export type WebChallengeAccess = 'free' | 'pro';

/** Where a framework implementation stands. Only `available` ones can be run. */
export type WebImplementationStatus = 'available' | 'coming-soon';

/** The database an implementation uses, stated plainly to learners. */
export type WebDatabase = 'in-memory' | 'sqlite' | 'h2' | 'mock-api' | 'none';

export const WEB_DATABASE_LABELS: Readonly<Record<WebDatabase, string>> = {
  'in-memory': 'In-memory store (no database)',
  sqlite: 'SQLite (fresh file per run)',
  h2: 'H2 in-memory database',
  'mock-api': 'Mock REST API (deterministic, reset for every test)',
  none: 'No API (data in the application)',
};

/**
 * What a learner may do with a starter file (explicit metadata, never guessed from names):
 *
 * - `editable`: the learner completes it; with region markers, only the regions
 *   (see web-regions.ts), otherwise the whole file;
 * - `read-only`: provided code to read and use (models, repositories, helpers);
 * - `configuration`: build files, dependencies, settings and bootstrap code the
 *   project needs to run; read-only in guided assignments.
 *
 * Hidden files (tests, references, mutants) are never part of the starter project.
 */
export type WebFileAccess = 'editable' | 'read-only' | 'configuration';

/** One file of a project. */
export interface WebProjectFile {
  /** Project-relative path with forward slashes, e.g. `Controllers/EmployeesController.cs`. */
  readonly path: string;
  readonly content: string;
  /** Learners may change only editable files; the rest is the trusted template. */
  readonly editable: boolean;
  readonly access: WebFileAccess;
}

/* ---------- Guided assignments ---------- */

/** How much help an assignment gives (see docs/guided-assignments.md). */
export type WebGuidanceMode = 'guided' | 'interview' | 'open';

/** One step of an assignment's checklist, tied to the code region where it is done. */
export interface WebTask {
  /** Stable id (kebab-case), unique in the implementation. */
  readonly id: string;
  readonly title: string;
  /** What to build, in a sentence or two (inline `code` allowed). */
  readonly description: string;
  readonly file: string;
  /** The editable region (marker id) in `file` where the task is done. */
  readonly region: string;
  /** Observable behavior that counts as done. */
  readonly acceptance: readonly string[];
  /** Framework and language concepts practiced. */
  readonly concepts: readonly string[];
  /**
   * Progressive hints: 1) the idea, without code; 2) the APIs and helpers to use;
   * 3) implementation guidance (pseudocode or a partial line, never the whole answer).
   */
  readonly hints: readonly [string, string, string];
  /** Reference topics (ids in the implementation's guide) relevant to this task. */
  readonly references: readonly string[];
  /**
   * The tests that verify the task: visible test ids (the challenge's or this
   * implementation's task tests), and `hidden:<category>` for hidden tests. At
   * least one must be visible: a task shows as passing when its visible tests
   * pass, and as verified when its hidden categories passed in a submission too.
   */
  readonly verifiedBy: readonly string[];
  /**
   * Tasks this task's tests go through (e.g. the endpoint that calls the service
   * method). While one of them is not passing, a failure of this task's tests
   * is shown as "blocked" rather than as a mistake in this task.
   */
  readonly requires?: readonly string[];
}

/** An entry of the in-IDE reference panel (original text; links to official documentation). */
export interface WebReferenceTopic {
  readonly id: string;
  readonly title: string;
  /** Framework API, code provided by PracStack in the project, or the language's standard library. */
  readonly source: 'framework' | 'project' | 'language';
  /** Grouping in the panel, e.g. `Returning HTTP responses`. */
  readonly section: string;
  readonly summary: string;
  /** Signatures as they appear in the project's language. */
  readonly signatures?: readonly string[];
  /** A small generic example (never the assignment's solution). */
  readonly example?: string;
  readonly docUrl?: string;
}

/** Guidance for one framework implementation: tasks, hints and reference material. */
export interface WebImplementationGuide {
  readonly modes: readonly WebGuidanceMode[];
  readonly tasks: readonly WebTask[];
  readonly references: readonly WebReferenceTopic[];
}

/**
 * Why each part of an assignment is there: what the learner implements
 * (primary), what they need and are helped with (supporting), what is provided
 * (infrastructure), and what is left as an optional extension.
 */
export interface WebLearningDesign {
  readonly primary: readonly string[];
  readonly supporting: readonly string[];
  readonly provided: readonly string[];
  readonly extensions?: readonly string[];
}

/** An HTTP endpoint of the challenge's contract (documentation and the HTTP client's examples). */
export interface HttpEndpoint {
  readonly method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  readonly path: string;
  readonly summary: string;
  /** Example request body (JSON text). */
  readonly exampleBody?: string;
  /** Status codes and what they mean, e.g. `201 Created with the employee`. */
  readonly responses: readonly string[];
}

/* ---------- HTTP tests ---------- */

/** One assertion on a JSON response; `path` is a dot path (`items.0.name`, `length`). */
export type JsonAssertion =
  | { readonly path: string; readonly equals: unknown }
  | { readonly path: string; readonly exists: boolean }
  | {
      readonly path: string;
      readonly type: 'string' | 'number' | 'boolean' | 'array' | 'object' | 'null';
    }
  /** An array (at `path`) has an element whose fields include these values. */
  | { readonly path: string; readonly contains: Readonly<Record<string, unknown>> }
  /** An array (at `path`) has no element whose fields include these values. */
  | { readonly path: string; readonly notContains: Readonly<Record<string, unknown>> };

export interface HeaderAssertion {
  readonly name: string;
  /** A regular expression the header must match; omit to require only presence. */
  readonly matches?: string;
}

/** A request and what must come back. */
export interface HttpTestStep {
  readonly request: {
    readonly method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
    readonly path: string;
    readonly headers?: Readonly<Record<string, string>>;
    /** Raw body text (JSON for most steps). */
    readonly body?: string;
  };
  readonly expect: {
    /** One status, or any of several equally correct ones. */
    readonly status: number | readonly number[];
    readonly json?: readonly JsonAssertion[];
    readonly headers?: readonly HeaderAssertion[];
  };
  /** Values from this response's JSON (dot paths) usable as `{{name}}` in later steps. */
  readonly capture?: Readonly<Record<string, string>>;
}

/**
 * A test: a sequence of requests against the running application. Tests run
 * in order against ONE application instance per run, like an API contract
 * suite, so they must not depend on absolute counts that earlier tests change.
 */
export interface HttpWebTest {
  readonly kind?: 'http';
  readonly id: string;
  readonly description: string;
  /** Hidden tests report only their category (e.g. `validation`) to learners. */
  readonly category: string;
  readonly steps: readonly HttpTestStep[];
}

/**
 * A test of a web challenge: HTTP requests against a backend application
 * (HttpWebTest), or a browser scenario against a frontend application
 * (UiWebTest, see web-ui.ts).
 */
export type WebTest = HttpWebTest | UiWebTest;

export const isUiTest = (t: WebTest): t is UiWebTest => t.kind === 'ui';
export const isHttpTest = (t: WebTest): t is HttpWebTest => t.kind !== 'ui';

/**
 * Which part of an application a challenge is about: an API (backend), a
 * browser application (frontend), or both together (full-stack).
 */
export type WebStack = 'frontend' | 'backend' | 'full-stack';

export const WEB_STACKS: readonly WebStack[] = ['frontend', 'backend', 'full-stack'];

export const WEB_STACK_LABELS: Readonly<Record<WebStack, string>> = {
  frontend: 'Frontend',
  backend: 'Backend',
  'full-stack': 'Full-stack',
};

/* ---------- Public shapes ---------- */

/** Public part of one framework implementation. */
export interface WebImplementation {
  readonly framework: WebFramework;
  readonly status: WebImplementationStatus;
  /** Human-readable runtime, e.g. `.NET 10 · ASP.NET Core 10`. */
  readonly runtime: string;
  readonly database: WebDatabase;
  /** The starter project (editable and read-only files). Served by the API only. */
  readonly files: readonly WebProjectFile[];
  /** The file opened first in the workspace. */
  readonly entryFile: string;
  /** Tasks, hints and reference topics (guided assignments). */
  readonly guide?: WebImplementationGuide;
  /**
   * Visible tests of this implementation only, run with the visible tests (not in
   * submissions): they check one task in isolation, often through probe
   * endpoints the server adds to the project for test runs.
   */
  readonly taskTests?: readonly WebTest[];
}

/** Catalog row (in the public manifest). */
export interface WebChallengeSummary {
  readonly id: string;
  readonly version: number;
  readonly title: string;
  readonly summary: string;
  readonly difficulty: Difficulty;
  readonly category: WebChallengeCategory;
  readonly estimatedMinutes: number;
  readonly access: WebChallengeAccess;
  readonly competencies: readonly string[];
  /** Frontend, backend or full-stack (catalog tabs). */
  readonly stack: WebStack;
  /** Frameworks with a verified, runnable implementation. */
  readonly frameworks: readonly WebFramework[];
  /** Frameworks announced but not runnable yet (never counted as available). */
  readonly comingSoon: readonly WebFramework[];
  /** Skill Mastery skills worth practicing first (`technology/skill`), as on the detail page. */
  readonly prerequisiteSkills?: readonly string[];
}

/**
 * How a frontend challenge's application is shown and tested: the mock API it
 * talks to (served in the preview and by the browser probe; public data only),
 * and the page the preview opens first.
 */
export interface WebFrontendSetup {
  readonly mockApi: MockApiSpec;
  /** Default `/`. */
  readonly previewPath?: string;
}

/**
 * Metadata for full-stack challenges (prepared, not runnable yet; see
 * docs/full-stack-challenges.md): which frontend and backend frameworks are
 * paired, and the backend challenge whose API contract the frontend uses.
 */
export interface WebFullStackPairing {
  readonly frontend: WebFramework;
  readonly backend: WebFramework;
  /** Id of the backend web challenge that defines the API contract. */
  readonly apiChallenge: string;
}

/** Everything a learner sees for a challenge (without the project files). */
export interface WebChallenge {
  readonly id: string;
  readonly version: number;
  readonly title: string;
  readonly summary: string;
  readonly difficulty: Difficulty;
  readonly category: WebChallengeCategory;
  /** Frontend, backend or full-stack; default backend. */
  readonly stack?: WebStack;
  /** Frontend challenges: the mock API and the preview. */
  readonly frontend?: WebFrontendSetup;
  /** Full-stack challenges (future): the paired frameworks and API contract. */
  readonly fullStack?: readonly WebFullStackPairing[];
  readonly estimatedMinutes: number;
  readonly access: WebChallengeAccess;
  /** Taxonomy term ids (job analyzer, roles), e.g. `rest-apis`, `input-validation`. */
  readonly competencies: readonly string[];
  /** Skill Mastery skill ids worth practicing first (`technology/skill`). */
  readonly prerequisiteSkills: readonly string[];
  readonly objectives: readonly string[];
  /** What is taught, supported, provided and optional (guided assignments). */
  readonly learning?: WebLearningDesign;
  /** Business scenario and requirements. */
  readonly instructions: readonly InstructionBlock[];
  readonly endpoints: readonly HttpEndpoint[];
  readonly hints: readonly string[];
  readonly visibleTests: readonly WebTest[];
  /** Hidden tests: categories and counts only. */
  readonly hiddenTestCategories: readonly { readonly category: string; readonly count: number }[];
  readonly implementations: readonly Omit<WebImplementation, 'files' | 'guide'>[];
}

/* ---------- Private grading data ---------- */

export interface WebImplementationGrading {
  readonly framework: WebFramework;
  /** Reference versions of the editable files (proven to pass every test by the build checks). */
  readonly referenceFiles: Readonly<Record<string, string>>;
  /**
   * Probe files added (by the trusted server) to the project for runs: small
   * test-only endpoints that call one task's code directly, for task tests.
   * They hold no expected values; they are not shown in the workspace.
   */
  readonly probes?: Readonly<Record<string, string>>;
  /** Spring Boot: the main class and the runner library set. */
  readonly spring?: {
    readonly mainClass: string;
    readonly librarySet: 'core' | 'jpa' | 'security';
  };
}

export interface WebChallengeGrading {
  readonly challengeId: string;
  readonly version: number;
  readonly hiddenTests: readonly WebTest[];
  readonly implementations: readonly WebImplementationGrading[];
}

/* ---------- Authoring shape ---------- */

export interface WebImplementationSource {
  readonly framework: WebFramework;
  readonly status: WebImplementationStatus;
  readonly runtime: string;
  readonly database: WebDatabase;
  /** Starter project files (all of them), path → content. */
  readonly starter: Readonly<Record<string, string>>;
  /** Paths of the starter files learners may edit. */
  readonly editable: readonly string[];
  /**
   * Build, dependency, settings and bootstrap files. The other non-editable
   * starter files are read-only reference code.
   */
  readonly configuration?: readonly string[];
  readonly guide?: WebImplementationGuide;
  readonly taskTests?: readonly WebTest[];
  /** Probe files (path → content), see WebImplementationGrading.probes. */
  readonly probes?: Readonly<Record<string, string>>;
  /** Reference versions of editable files, path → content. */
  readonly reference: Readonly<Record<string, string>>;
  readonly entryFile: string;
  readonly spring?: WebImplementationGrading['spring'];
}

export interface WebChallengeSource {
  readonly challenge: Omit<WebChallenge, 'implementations' | 'hiddenTestCategories'>;
  readonly hiddenTests: readonly WebTest[];
  readonly implementations: readonly WebImplementationSource[];
}

/** A starter file's access, from the implementation's explicit lists. */
export function fileAccess(
  impl: Pick<WebImplementationSource, 'editable' | 'configuration'>,
  path: string,
): WebFileAccess {
  if (impl.editable.includes(path)) return 'editable';
  return impl.configuration?.includes(path) ? 'configuration' : 'read-only';
}

/** The public challenge, the private grading data, and the starter projects. */
export function splitWebChallenge(source: WebChallengeSource): {
  readonly challenge: WebChallenge;
  readonly summary: WebChallengeSummary;
  readonly projects: readonly WebImplementation[];
  readonly grading: WebChallengeGrading;
} {
  const c = source.challenge;
  const categories = new Map<string, number>();
  for (const t of source.hiddenTests)
    categories.set(t.category, (categories.get(t.category) ?? 0) + 1);
  const projects: WebImplementation[] = source.implementations.map((impl) => ({
    framework: impl.framework,
    status: impl.status,
    runtime: impl.runtime,
    database: impl.database,
    entryFile: impl.entryFile,
    files: Object.keys(impl.starter)
      .sort()
      .map((path) => ({
        path,
        content: impl.starter[path] ?? '',
        editable: impl.editable.includes(path),
        access: fileAccess(impl, path),
      })),
    ...(impl.guide ? { guide: impl.guide } : {}),
    ...(impl.taskTests?.length ? { taskTests: impl.taskTests } : {}),
  }));
  const challenge: WebChallenge = {
    id: c.id,
    version: c.version,
    title: c.title,
    summary: c.summary,
    difficulty: c.difficulty,
    category: c.category,
    stack: c.stack ?? 'backend',
    ...(c.frontend ? { frontend: c.frontend } : {}),
    ...(c.fullStack ? { fullStack: c.fullStack } : {}),
    estimatedMinutes: c.estimatedMinutes,
    access: c.access,
    competencies: [...c.competencies],
    prerequisiteSkills: [...c.prerequisiteSkills],
    objectives: [...c.objectives],
    ...(c.learning ? { learning: c.learning } : {}),
    instructions: c.instructions,
    endpoints: c.endpoints,
    hints: [...c.hints],
    visibleTests: c.visibleTests,
    hiddenTestCategories: [...categories].map(([category, count]) => ({ category, count })),
    implementations: projects.map((p) => ({
      framework: p.framework,
      status: p.status,
      runtime: p.runtime,
      database: p.database,
      entryFile: p.entryFile,
    })),
  };
  const available = source.implementations.filter((i) => i.status === 'available');
  return {
    challenge,
    projects,
    summary: {
      id: c.id,
      version: c.version,
      title: c.title,
      summary: c.summary,
      difficulty: c.difficulty,
      category: c.category,
      estimatedMinutes: c.estimatedMinutes,
      access: c.access,
      competencies: [...c.competencies],
      stack: c.stack ?? 'backend',
      frameworks: available.map((i) => i.framework),
      comingSoon: source.implementations
        .filter((i) => i.status === 'coming-soon')
        .map((i) => i.framework),
      ...(c.prerequisiteSkills.length ? { prerequisiteSkills: [...c.prerequisiteSkills] } : {}),
    },
    grading: {
      challengeId: c.id,
      version: c.version,
      hiddenTests: source.hiddenTests,
      implementations: source.implementations.map((i) => ({
        framework: i.framework,
        referenceFiles: i.reference,
        ...(i.spring ? { spring: i.spring } : {}),
        ...(i.probes && Object.keys(i.probes).length > 0 ? { probes: i.probes } : {}),
      })),
    },
  };
}
