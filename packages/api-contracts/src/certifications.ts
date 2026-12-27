import type { InstructionBlock, MultipleChoiceQuestion } from '@pracstack/content-model';

/*
 * Certification practice exams.
 *
 * An attempt is a fixed set of questions chosen by the server when it starts.
 * While it is open the browser gets the questions and the learner's own saved
 * answers, never answer keys, explanations or per-question results. Grading
 * happens once, on the server, when the attempt is submitted or its deadline
 * passes. The clock is the server's.
 */

/**
 * - `mock`: a full exam, weighted by the official blueprint, with the exam's time limit.
 * - `diagnostic`: a shorter weighted sample, timed in proportion.
 * - `domain`: questions from one domain, untimed.
 * - `weak-areas`: questions from the objectives answered worst so far, untimed.
 */
export type CertificationAttemptMode = 'mock' | 'diagnostic' | 'domain' | 'weak-areas';

export const CERTIFICATION_ATTEMPT_MODES: readonly CertificationAttemptMode[] = [
  'mock',
  'diagnostic',
  'domain',
  'weak-areas',
];

/** Questions in the shorter modes (fewer when the bank is smaller). */
export const DIAGNOSTIC_LENGTH = 20;
export const DOMAIN_QUIZ_LENGTH = 10;
export const WEAK_AREAS_LENGTH = 15;

/** Most options a learner can select in one question. */
export const MAX_SELECTED_OPTIONS = 10;

/** POST /api/certifications/:id/attempts */
export interface CreateCertificationAttemptRequest {
  readonly mode: CertificationAttemptMode;
  /** Required for `domain`. */
  readonly domainId?: string;
  /** A UUID from the browser: retrying the request returns the same attempt. */
  readonly clientRequestId: string;
}

/** A question as shown during an attempt: no answer, hints or explanation. */
export interface ExamQuestion {
  /** 1-based position in the attempt. */
  readonly number: number;
  readonly domainId: string;
  /** Options are in this attempt's own order. */
  readonly question: MultipleChoiceQuestion;
}

export interface SavedExamAnswer {
  /** Option ids; empty when the question is only flagged. */
  readonly selected: readonly string[];
  /** Marked for review by the learner. */
  readonly flagged: boolean;
}

export type CertificationAttemptStatus = 'active' | 'submitted';

export interface CertificationAttempt {
  readonly id: string;
  readonly certificationId: string;
  /** The certification definition the attempt was drawn from. */
  readonly certificationVersion: number;
  readonly examCode: string;
  readonly title: string;
  readonly mode: CertificationAttemptMode;
  readonly domainId?: string;
  readonly status: CertificationAttemptStatus;
  readonly startedAt: string;
  /** Absent for untimed modes. Set by the server and never moved. */
  readonly deadline?: string;
  readonly submittedAt?: string;
  /** The deadline passed before the learner submitted. */
  readonly timedOut?: boolean;
  readonly questionCount: number;
  /** While the attempt is active. */
  readonly questions?: readonly ExamQuestion[];
  /** By question id; while the attempt is active. */
  readonly answers?: Readonly<Record<string, SavedExamAnswer>>;
  /** After it is submitted. */
  readonly result?: CertificationAttemptResult;
}

/** POST /api/certifications/:id/attempts, GET /api/certification-attempts/:id, POST …/submit */
export interface CertificationAttemptResponse {
  readonly attempt: CertificationAttempt;
  /** For correcting the browser's clock when showing the time left. */
  readonly serverTime: string;
}

/** PUT /api/certification-attempts/:id/answers */
export interface SaveExamAnswerRequest {
  readonly questionId: string;
  readonly selected: readonly string[];
  readonly flagged: boolean;
}

export interface SaveExamAnswerResponse {
  readonly questionId: string;
  readonly answer: SavedExamAnswer;
  /** Questions with at least one option selected. */
  readonly answered: number;
  readonly serverTime: string;
}

export type ExamQuestionResult = 'correct' | 'incorrect' | 'unanswered';

export interface ExamTally {
  readonly correct: number;
  readonly total: number;
  /** 0 to 100, rounded. */
  readonly percent: number;
}

export interface ExamDomainResult extends ExamTally {
  readonly domainId: string;
  readonly title: string;
}

export interface ExamObjectiveResult extends ExamTally {
  readonly objectiveId: string;
  readonly officialReference: string;
  readonly title: string;
  readonly domainId: string;
  /** Skills to study for this objective. */
  readonly skills: readonly {
    readonly skillId: string;
    readonly technologyId: string;
    readonly name: string;
    readonly hasLesson: boolean;
  }[];
}

/** One question after grading. */
export interface ExamReviewItem {
  readonly number: number;
  readonly result: ExamQuestionResult;
  readonly domainId: string;
  readonly objectiveId: string;
  readonly flagged: boolean;
  /**
   * The question, the correct options and the explanation. Absent when the
   * question was changed or removed after the attempt: the result still counts.
   */
  readonly detail?: {
    readonly question: MultipleChoiceQuestion;
    readonly selected: readonly string[];
    readonly correct: readonly string[];
    readonly explanation: readonly InstructionBlock[];
  };
}

export interface CertificationAttemptResult extends ExamTally {
  readonly unanswered: number;
  readonly timeUsedSeconds: number;
  /**
   * PracStack's practice benchmark (full mock exams only), as a percentage of
   * questions correct. Not the provider's scaled passing score.
   */
  readonly benchmarkPercent?: number;
  readonly metBenchmark?: boolean;
  readonly domains: readonly ExamDomainResult[];
  /** Weakest first. */
  readonly objectives: readonly ExamObjectiveResult[];
  readonly review: readonly ExamReviewItem[];
}

/** An attempt in a list: no questions. */
export interface CertificationAttemptSummary {
  readonly id: string;
  readonly certificationId: string;
  readonly mode: CertificationAttemptMode;
  readonly domainId?: string;
  readonly status: CertificationAttemptStatus;
  readonly startedAt: string;
  readonly deadline?: string;
  readonly submittedAt?: string;
  readonly questionCount: number;
  /** After it is submitted. */
  readonly correct?: number;
  readonly percent?: number;
  readonly metBenchmark?: boolean;
}

/** GET /api/certifications/:id/attempts */
export interface CertificationHistoryResponse {
  /** Most recent first. */
  readonly attempts: readonly CertificationAttemptSummary[];
  /** The open attempt, if there is one: resume it before starting another. */
  readonly activeAttemptId?: string;
  /** Results per objective over the submitted attempts, weakest first. */
  readonly objectives: readonly (ExamTally & { readonly objectiveId: string })[];
  /** Whether a weak-areas quiz can be started (needs answered questions). */
  readonly canPracticeWeakAreas: boolean;
}

/** GET /api/certifications/progress */
export interface CertificationProgressResponse {
  /** Only certifications with at least one attempt. */
  readonly certifications: readonly {
    readonly certificationId: string;
    readonly attempts: number;
    readonly mockExams: number;
    readonly bestMockPercent?: number;
    readonly lastMockPercent?: number;
    readonly activeAttemptId?: string;
    readonly lastActivityAt: string;
  }[];
}
