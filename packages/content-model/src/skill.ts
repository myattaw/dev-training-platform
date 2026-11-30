import type { InstructionBlock } from './instruction';
import type { LessonSummary } from './lesson';
import type { SqlDatabase, SqlResultSet, SqlTable } from './sql';

/**
 * Skill Mastery hierarchy: Technology → Topic → Skill → Questions.
 *
 * Only the catalog (technologies, topics, skills) is public. Questions are
 * served one at a time by the API, so the whole question bank, including the
 * question text, ships only in the private bundle.
 */
/** Sections of the Skill Mastery catalog. */
export type TechnologyCategory = 'languages' | 'frameworks' | 'databases' | 'cloud' | 'enterprise';

/** Catalog sections, in display order. */
export const TECHNOLOGY_CATEGORIES: readonly {
  readonly id: TechnologyCategory;
  readonly name: string;
  readonly description: string;
}[] = [
  {
    id: 'languages',
    name: 'Programming languages',
    description: 'The languages you write every day.',
  },
  {
    id: 'frameworks',
    name: 'Frameworks and web development',
    description: 'Front-end and back-end frameworks for web applications.',
  },
  {
    id: 'databases',
    name: 'Databases and SQL',
    description: 'Query, design and tune relational databases.',
  },
  {
    id: 'cloud',
    name: 'Cloud platforms',
    description: 'Build and ship applications on the major clouds.',
  },
  {
    id: 'enterprise',
    name: 'Enterprise and engineering',
    description: 'Business applications and the practices teams rely on.',
  },
];

export interface Technology {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  /** Catalog section. */
  readonly category: TechnologyCategory;
  /**
   * Names of the learning roadmap's stages, left to right (roadmap.ts). Used when
   * the roadmap has exactly this many stages; otherwise generic names are used.
   */
  readonly roadmapStages?: readonly string[];
}

export interface Topic {
  readonly id: string;
  readonly technologyId: string;
  readonly name: string;
  readonly description: string;
  /**
   * Roadmap layout hint: the earliest stage (1-based) the topic belongs to.
   * Prerequisites still decide: a topic never comes before what it builds on.
   */
  readonly stage?: number;
}

export interface Skill {
  readonly id: string;
  readonly topicId: string;
  readonly name: string;
  readonly description: string;
  /**
   * Skills (earlier in the same track) worth practicing first. Advisory: the
   * catalog recommends skills whose prerequisites are under way, but nothing is
   * locked.
   */
  readonly prerequisites?: readonly string[];
  /**
   * What a learner can do after mastering the skill (short, action-oriented
   * sentences). Shown on the skill page.
   */
  readonly objectives?: readonly string[];
}

/**
 * 1 (Beginner) to 5 (Expert); the tier names are in @pracstack/scoring
 * (DIFFICULTY_TIERS). A learner's current tier decides which difficulty is served.
 */
export type QuestionDifficulty = 1 | 2 | 3 | 4 | 5;

export const QUESTION_DIFFICULTIES: readonly QuestionDifficulty[] = [1, 2, 3, 4, 5];

/**
 * Display language of a code snippet. TypeScript, C#, Java, Python and Swift
 * snippets are compiled (and run, where they are programs) by content checks.
 */
export type CodeLanguage =
  | 'typescript'
  | 'sql'
  | 'html'
  | 'css'
  | 'csharp'
  | 'java'
  | 'python'
  | 'swift'
  | 'yaml'
  | 'json'
  | 'text';

export interface CodeSnippet {
  readonly language: CodeLanguage;
  readonly source: string;
}

/** Fields every question has, public and authored. */
interface QuestionBase {
  /** Stable id, unique across all skills. Never reuse or rename. */
  readonly id: string;
  readonly version: number;
  readonly skillId: string;
  /**
   * The question family: one concept, possibly with several variants (different
   * datasets, values or edge cases). Selection prefers unseen families. Questions
   * written on their own form a family of one, with their own id.
   */
  readonly familyId: string;
  readonly difficulty: QuestionDifficulty;
  readonly prompt: readonly InstructionBlock[];
}

export interface ChoiceOption {
  readonly id: string;
  /** Plain text; `backticks` render as inline code. */
  readonly text: string;
}

/* ---------- Public question shapes (what a learner sees) ---------- */

export interface MultipleChoiceQuestion extends QuestionBase {
  readonly format: 'multiple-choice';
  readonly code?: CodeSnippet;
  readonly options: readonly ChoiceOption[];
  readonly selection: 'single' | 'multiple';
}

export interface PredictOutputQuestion extends QuestionBase {
  readonly format: 'predict-output';
  readonly code: CodeSnippet;
}

export interface FillInBlankQuestion extends QuestionBase {
  readonly format: 'fill-in-blank';
  /** Code containing blanks written as `{{blank:<id>}}`. */
  readonly template: CodeSnippet;
}

/** SQL dialects with a practice engine. */
export type SqlDialect = 'postgresql' | 'oracle' | 'sqlserver';
export const SQL_DIALECTS: readonly SqlDialect[] = ['postgresql', 'oracle', 'sqlserver'];
export const SQL_DIALECT_LABELS: Readonly<Record<SqlDialect, string>> = {
  postgresql: 'PostgreSQL',
  oracle: 'Oracle',
  sqlserver: 'SQL Server',
};

export interface SqlQueryQuestion extends QuestionBase {
  readonly format: 'sql-query';
  readonly dialect: SqlDialect;
  /** CREATE TABLE statements of the practice database. */
  readonly schema: string;
  /** Sample data the learner can see and query. */
  readonly sampleTables: readonly SqlTable[];
  /** The task asks for a specific row order (ORDER BY), so order is graded. */
  readonly ordered: boolean;
}

export type Question =
  MultipleChoiceQuestion | PredictOutputQuestion | FillInBlankQuestion | SqlQueryQuestion;
export type QuestionFormat = Question['format'];

export const QUESTION_FORMATS: readonly QuestionFormat[] = [
  'multiple-choice',
  'predict-output',
  'fill-in-blank',
  'sql-query',
];

/** Public question plus how many hints exist (the hints themselves are private). */
export type PublicQuestion = Question & { readonly hintCount: number };

/* ---------- Private answer data ---------- */

export interface BlankAnswer {
  /** Any of these is correct. Compared after trimming and collapsing whitespace. */
  readonly accepted: readonly string[];
  readonly caseSensitive?: boolean;
}

export type QuestionAnswer =
  | { readonly format: 'multiple-choice'; readonly correct: readonly string[] }
  | { readonly format: 'predict-output'; readonly output: string }
  | { readonly format: 'fill-in-blank'; readonly blanks: Readonly<Record<string, BlankAnswer>> }
  | {
      readonly format: 'sql-query';
      /** A correct query; results are compared, not SQL text. */
      readonly referenceQuery: string;
      /** Require the reference query's column names (when the task names them). */
      readonly checkColumnNames: boolean;
      /** Extra datasets the submission must also pass (same tables as the sample). */
      readonly hiddenData: readonly (readonly SqlTable[])[];
      /**
       * The reference query's results on the sample and on each hidden
       * dataset, in that order, recorded by the content build (which runs
       * every reference query anyway). The API grades against these instead
       * of running the reference query again; without them it runs it.
       */
      readonly expected?: readonly SqlResultSet[];
    };

/** Private: grading data, hints and explanation, revealed only by the API. */
export interface QuestionGrading {
  readonly questionId: string;
  readonly version: number;
  readonly answer: QuestionAnswer;
  readonly hints: readonly string[];
  readonly explanation: readonly InstructionBlock[];
}

/* ---------- Authoring shapes (what a content author writes) ---------- */

/** Set by family helpers; questions written on their own are a family of one. */
interface FamilyMember {
  readonly family?: string;
}

type Authored<Q extends Question, A extends QuestionAnswer> = Omit<Q, 'skillId' | 'familyId'> &
  FamilyMember & {
    readonly answer: Omit<A, 'format'>;
    readonly hints: readonly string[];
    readonly explanation: readonly InstructionBlock[];
  };

/**
 * Build-time validation of a multiple-choice answer key with the TypeScript
 * compiler (strict). Never published.
 * - `compiles`: options are `yes` / `no`; the key must match whether `code` compiles.
 * - `options-compile`: every option is a declaration; the correct options must be
 *   exactly those that compile (after `prelude`).
 * - `type-equals`: every option is a type; the correct options must be exactly
 *   those identical to the type of `expression` (after `prelude`).
 */
export type TypeScriptKeyCheck =
  | { readonly kind: 'compiles' }
  | { readonly kind: 'options-compile'; readonly prelude?: string }
  | { readonly kind: 'type-equals'; readonly prelude: string; readonly expression: string }
  | AngularRuntimeCheck;

/**
 * What a learner does to a rendered component before the check reads it:
 * click an element (`times` clicks), or type a value into an input (sets the
 * value and dispatches `input`). Selectors are CSS selectors; `nth` picks the
 * n-th match (0-based, default 0).
 */
export type RenderAction =
  | { readonly click: string; readonly nth?: number; readonly times?: number }
  | { readonly input: string; readonly value: string; readonly nth?: number };

/**
 * Validation of Angular (and RxJS) code by running it: the snippet is compiled
 * with the Angular compiler (AOT, strict templates) and run with the real
 * framework in a DOM (content/src/checks/angular-snippets.ts). Never published.
 * - `renders`: `component` (an exported component class, default `App`) is
 *   rendered and `actions` applied; the single correct option, without its
 *   backticks, must equal the rendered text (whitespace collapsed, one space
 *   between elements) and no wrong option may.
 * - `logs`: the code is run (and `component` rendered when given); the single
 *   correct option must equal what it logs, lines joined by `, `.
 * - `throws`: running or rendering must fail with an error whose message
 *   contains `error` (e.g. `NG0201` or `No provider`).
 */
export type AngularRuntimeCheck =
  | {
      readonly kind: 'renders';
      readonly component?: string;
      readonly actions?: readonly RenderAction[];
    }
  | {
      readonly kind: 'logs';
      readonly component?: string;
      readonly actions?: readonly RenderAction[];
    }
  | {
      readonly kind: 'throws';
      readonly error: string;
      readonly component?: string;
      readonly actions?: readonly RenderAction[];
    };

/**
 * Validation of a C# multiple-choice answer key with the real C# runner (.NET 10,
 * C# 14, nullable enabled; content/src/checks/csharp-snippets.ts). Never published.
 * - `compiles`: options start with Yes / No; the key must match whether `code` compiles.
 * - `options-compile`: every option is code; the correct options must be exactly
 *   those that compile (after `prelude`).
 */
export type CSharpKeyCheck =
  { readonly kind: 'compiles' } | { readonly kind: 'options-compile'; readonly prelude?: string };

/** SQL questions reference a shared practice database instead of repeating it. */
export type SqlQuestionSource = Omit<
  SqlQueryQuestion,
  'skillId' | 'familyId' | 'schema' | 'sampleTables'
> &
  FamilyMember & {
    readonly database: SqlDatabase;
    readonly answer: { readonly referenceQuery: string; readonly checkColumnNames?: boolean };
    readonly hints: readonly string[];
    readonly explanation: readonly InstructionBlock[];
  };

/**
 * Validation of PL/SQL code shown with a multiple-choice question, on Oracle
 * Database Free (content/src/checks/plsql-snippets.ts). Never published.
 * Without one, the code must run without error. `fails`: the code must fail
 * with this error, e.g. `ORA-01403` or `compile` ("what is wrong here?").
 */
export interface PlsqlKeyCheck {
  readonly kind: 'fails';
  readonly error: string;
}

/**
 * Validation of a Java, Python or Swift multiple-choice answer key with the
 * real runner (content/src/checks/program-snippets.ts). Never published.
 * Without one, code shown with the question must compile and run without error
 * (Java code without a `main` method must only compile).
 * - `compiles`: options start with Yes / No; the key must match whether `code` compiles.
 * - `options-compile`: every option is code; the correct options must be exactly
 *   those that compile (after `prelude`).
 * - `output`: the single correct option, without its backticks, must be exactly
 *   what `code` prints ("which output?" questions).
 * - `fails`: `code` must compile and then fail at run time with an error whose
 *   text contains `error`, e.g. `KeyError` or `NullPointerException`.
 */
export type ProgramKeyCheck =
  | { readonly kind: 'compiles' }
  | {
      readonly kind: 'options-compile';
      readonly language: 'java' | 'python' | 'swift';
      readonly prelude?: string;
    }
  | { readonly kind: 'output' }
  | { readonly kind: 'fails'; readonly error: string };

export type QuestionSource =
  | (Authored<MultipleChoiceQuestion, Extract<QuestionAnswer, { format: 'multiple-choice' }>> & {
      readonly typeCheck?: TypeScriptKeyCheck;
      readonly csharpCheck?: CSharpKeyCheck;
      readonly plsqlCheck?: PlsqlKeyCheck;
      readonly codeCheck?: ProgramKeyCheck;
    })
  | Authored<PredictOutputQuestion, Extract<QuestionAnswer, { format: 'predict-output' }>>
  | Authored<FillInBlankQuestion, Extract<QuestionAnswer, { format: 'fill-in-blank' }>>
  | SqlQuestionSource;

export interface SkillSource extends Skill {
  readonly questions: readonly QuestionSource[];
}

export interface TopicSource extends Omit<Topic, 'technologyId'> {
  readonly skills: readonly Omit<SkillSource, 'topicId'>[];
}

export interface TrackSource extends Technology {
  readonly topics: readonly TopicSource[];
}

/** Public catalog for one technology (no questions). */
export interface TrackCatalog {
  readonly technology: Technology;
  readonly topics: readonly Topic[];
  readonly skills: readonly CatalogSkill[];
}

/** A skill in the public catalog. */
export type CatalogSkill = Skill & {
  readonly questionCount: number;
  /** Present only when the skill has a finished lesson (lessons/<skill>@<version>.json). */
  readonly lesson?: LessonSummary;
};

export const BLANK_PATTERN = /\{\{blank:([a-z0-9-]+)\}\}/g;

/** Ids of the blanks in a template, in order of appearance. */
export function blankIds(template: string): string[] {
  return [...template.matchAll(BLANK_PATTERN)].map((m) => m[1] ?? '');
}

/**
 * Option texts that stand for an empty result. An empty string is a legitimate
 * answer to "what does this render / log / print?", but an option written as
 * empty inline code (two backticks) shows the learner a blank choice. Builders
 * write one of these labels instead, and the answer-key checks read them as the
 * empty string. The content validator rejects options with no visible text.
 */
export const EMPTY_RESULT_OPTIONS = {
  /** "What text does the component render?" */
  renders: 'Nothing: no text is rendered',
  /** "What is logged?" */
  logs: 'Nothing is logged',
  /** "What does the program print / return?" */
  output: 'Nothing: the output is empty',
} as const;

const EMPTY_RESULT_LABELS: ReadonlySet<string> = new Set(Object.values(EMPTY_RESULT_OPTIONS));

/** Whether an option's text is one of the explicit "empty result" labels. */
export function isEmptyResultOption(text: string): boolean {
  return EMPTY_RESULT_LABELS.has(text.trim());
}

/**
 * The value an option stands for when it is compared with what code produces:
 * its text without the surrounding inline-code backticks, or `''` for an
 * explicit empty-result label.
 */
export function optionValue(text: string): string {
  if (isEmptyResultOption(text)) return '';
  return text.trim().replace(/^`([\s\S]*)`$/, '$1');
}
