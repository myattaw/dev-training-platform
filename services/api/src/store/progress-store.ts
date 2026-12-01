import type {
  AnswerPayload,
  AnswerResponse,
  AnswerResult,
  KnowledgeCheckSummary,
  PracticeMode,
  ChallengeProgress,
  SubmissionSummary,
} from '@pracstack/api-contracts';
import type { MasteryState } from '@pracstack/scoring';

/*
 * Persistence model. Shaped for DynamoDB (Phase 6): every record is keyed by
 * user, and an answer is one conditional transaction (token + attempt +
 * mastery + XP), so a token can never be scored twice.
 */

export interface MasteryRecord {
  readonly userId: string;
  readonly skillId: string;
  readonly technologyId: string;
  readonly state: MasteryState;
  /** Incremented on every write; used for optimistic concurrency. */
  readonly revision: number;
  readonly lastPracticedAt: string;
  /** Knowledge Check results (independent performance), once a check is completed. */
  readonly knowledgeCheck?: KnowledgeCheckSummary;
}

/** A question served to a learner. Single use. */
export interface QuestionToken {
  readonly id: string;
  readonly userId: string;
  readonly skillId: string;
  readonly questionId: string;
  readonly questionVersion: number;
  readonly issuedAt: string;
  readonly expiresAt: string;
  /** Hints revealed so far. Tracked on the server, so hint use can't be hidden. */
  readonly hintsRevealed: number;
  /** Set once answered; the attempt holds the stored response. */
  readonly attemptId?: string;
  /** Absent means `practice` (tokens issued before modes existed). */
  readonly mode?: PracticeMode;
  /** Knowledge Check this question belongs to, and the check's length. */
  readonly checkId?: string;
  readonly checkLength?: number;
}

export interface AttemptRecord {
  readonly attemptId: string;
  readonly userId: string;
  readonly skillId: string;
  readonly questionId: string;
  readonly questionVersion: number;
  readonly contentVersion: string;
  readonly difficulty: number;
  readonly result: AnswerResult;
  readonly hintsUsed: number;
  /** The reference was open while answering (credit reduced like one more hint). */
  readonly referenceUsed?: boolean;
  readonly scoreBefore: number;
  readonly scoreAfter: number;
  readonly xpAwarded: number;
  readonly answeredAt: string;
  /** The full result (in a Knowledge Check, revealed only in the review). */
  readonly response: AnswerResponse;
  /** Absent means `practice`. */
  readonly mode?: PracticeMode;
  readonly checkId?: string;
  /** The check's length (from when this was added; older check answers lack it). */
  readonly checkLength?: number;
  /** What the learner submitted; kept for Knowledge Check reviews. */
  readonly submitted?: AnswerPayload;
}

export interface RecordAnswer {
  readonly tokenId: string;
  readonly attempt: AttemptRecord;
  readonly mastery: MasteryRecord;
  /** Revision of the mastery record the answer was computed from (0 = none). */
  readonly expectedRevision: number;
}

export type RecordAnswerOutcome =
  | { readonly kind: 'recorded' }
  /** The token was answered meanwhile; here is that attempt. */
  | { readonly kind: 'already-answered'; readonly attempt: AttemptRecord }
  /** Mastery changed meanwhile (another answer); recompute and retry. */
  | { readonly kind: 'conflict' };

/** A stored coding-challenge submission, including the learner's code. */
export interface SubmissionRecord extends SubmissionSummary {
  readonly userId: string;
  readonly code: string;
}

export interface ChallengeProgressRecord extends ChallengeProgress {
  readonly userId: string;
}

export interface ProgressStore {
  getMastery(userId: string, skillId: string): Promise<MasteryRecord | undefined>;
  listMastery(userId: string): Promise<readonly MasteryRecord[]>;
  getXp(userId: string): Promise<number>;

  putToken(token: QuestionToken): Promise<void>;
  getToken(tokenId: string): Promise<QuestionToken | undefined>;
  /**
   * The newest unanswered token for this user, skill and mode, if any. Each mode
   * has its own open question, so starting a Knowledge Check never discards (or
   * rerolls) the open practice question, and the other way round.
   */
  findOpenToken(
    userId: string,
    skillId: string,
    mode?: PracticeMode,
  ): Promise<QuestionToken | undefined>;
  /** Increments `hintsRevealed` if still unanswered; returns the updated token. */
  revealHint(tokenId: string, maxHints: number): Promise<QuestionToken | undefined>;
  deleteToken(tokenId: string): Promise<void>;

  getAttempt(attemptId: string): Promise<AttemptRecord | undefined>;
  /** Most recent first. */
  listAttempts(userId: string, skillId: string, limit: number): Promise<readonly AttemptRecord[]>;

  /** Atomically: mark the token answered, store the attempt, update mastery and XP. */
  recordAnswer(input: RecordAnswer): Promise<RecordAnswerOutcome>;

  /**
   * Atomically stores a submission and updates the challenge progress
   * (attempt count; "solved" is sticky once set). Returns the new progress.
   */
  recordSubmission(submission: SubmissionRecord): Promise<ChallengeProgressRecord>;
  /** Most recent first. */
  listSubmissions(
    userId: string,
    challengeId: string,
    limit: number,
  ): Promise<readonly SubmissionRecord[]>;
  listChallengeProgress(userId: string): Promise<readonly ChallengeProgressRecord[]>;
}
