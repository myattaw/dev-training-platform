import { SQL_DIALECT_LABELS, SQL_DIALECTS, type SqlDialect } from '@pracstack/content-model';
import {
  type AnswerRequest,
  type AnswerResponse,
  type AttemptSummary,
  type CheckAnswerResponse,
  type CheckReviewResponse,
  KNOWLEDGE_CHECK_LENGTH,
  type KnowledgeCheckSummary,
  type PracticeMode,
  type HintResponse,
  type HistoryResponse,
  type NextQuestionResponse,
  type ProgressResponse,
  type RunSqlRequest,
  type RunSqlResponse,
  type SkillProgress,
  type UserInfo,
} from '@pracstack/api-contracts';
import type { SqlEngine } from '@pracstack/sql-engine';
import {
  applyAttempt,
  DEFAULT_SCORING_CONFIG,
  initialState,
  type MasteryState,
  migrateState,
  type ScoringConfig,
  targetDifficulty,
} from '@pracstack/scoring';
import type { ContentSource } from '../content/content-source';
import { ApiError, badRequest, notFound } from '../http';
import type {
  AttemptRecord,
  MasteryRecord,
  ProgressStore,
  QuestionToken,
} from '../store/progress-store';
import { gradeAnswer } from './grading';
import {
  countUnseen,
  type HistoryEntry,
  REVIEW_AFTER,
  REVIEW_NOTE,
  selectQuestion,
} from './select-question';
import { shuffleOptions } from './shuffle-options';
import { SqlGrader } from './sql-grading';

export const TOKEN_TTL_MS = 30 * 60 * 1000;
/** Attempts considered when choosing questions (the whole history of most learners). */
const SELECTION_HISTORY_LIMIT = 1000;
const HISTORY_LIMIT = 50;
const MAX_CONFLICT_RETRIES = 3;

export interface PracticeDeps {
  readonly content: ContentSource;
  readonly store: ProgressStore;
  readonly now: () => Date;
  readonly random: () => number;
  readonly newId: () => string;
  readonly scoring?: ScoringConfig;
  /** Runs SQL questions. Without it, SQL questions cannot be answered. */
  /** PostgreSQL engine (shorthand for `sqlEngines.postgresql`). */
  readonly sqlEngine?: SqlEngine;
  /** Engines per SQL dialect. SQL questions of a dialect without one are not served. */
  readonly sqlEngines?: Partial<Record<SqlDialect, SqlEngine>>;
}

/**
 * Skill Mastery practice. All scoring happens here, on the server:
 *
 * - The server picks the question and issues a single-use token. Asking for
 *   the next question while one is unanswered returns the same question, so
 *   learners cannot reroll for an easier one.
 * - Hints are revealed and counted by the server.
 * - Answering a token twice returns the original result without scoring again.
 */
export class PracticeService {
  private readonly scoring: ScoringConfig;
  private readonly sql: Partial<Record<SqlDialect, SqlGrader>> = {};

  constructor(private readonly deps: PracticeDeps) {
    this.scoring = deps.scoring ?? DEFAULT_SCORING_CONFIG;
    const engines = { postgresql: deps.sqlEngine, ...deps.sqlEngines };
    for (const dialect of SQL_DIALECTS) {
      const engine = engines[dialect];
      if (engine) this.sql[dialect] = new SqlGrader(engine);
    }
  }

  async progress(user: UserInfo, technologyId: string): Promise<ProgressResponse> {
    if (!this.deps.content.hasTechnology(technologyId)) throw notFound('Unknown technology.');
    const records = await this.deps.store.listMastery(user.id);
    const missing = new Set<SqlDialect>();
    for (const skillId of this.deps.content.skillIds(technologyId)) {
      for (const { question } of this.deps.content.questions(skillId)) {
        if (question.format === 'sql-query' && !this.sql[question.dialect])
          missing.add(question.dialect);
      }
    }
    return {
      technologyId,
      skills: records.filter((r) => r.technologyId === technologyId).map(toSkillProgress),
      sqlComingSoon: SQL_DIALECTS.filter((d) => missing.has(d)).map((d) => SQL_DIALECT_LABELS[d]),
    };
  }

  /**
   * Serves the next question. `check` mode serves the questions of a Knowledge
   * Check: `checkId` continues one; without it, an unfinished check with an open
   * question resumes, otherwise a new check starts. Each mode has its own open
   * question, so switching modes never rerolls a question.
   */
  async next(
    user: UserInfo,
    skillId: string,
    options: { readonly mode?: PracticeMode; readonly checkId?: string } = {},
  ): Promise<NextQuestionResponse> {
    const mode = options.mode ?? 'practice';
    const found = this.deps.content.findSkill(skillId);
    if (!found) throw notFound('Unknown skill.');
    const mastery = await this.deps.store.getMastery(user.id, skillId);
    const skill = toSkillProgress(
      mastery ?? this.emptyRecord(user.id, skillId, found.technologyId),
    );

    const history = await this.deps.store.listAttempts(user.id, skillId, SELECTION_HISTORY_LIMIT);

    // Resume an unanswered question instead of serving a new one.
    const open = await this.deps.store.findOpenToken(user.id, skillId, mode);
    if (open) {
      const served = this.deps.content.findQuestion(open.questionId);
      const sameCheck = !options.checkId || open.checkId === options.checkId;
      if (
        served &&
        served.question.version === open.questionVersion &&
        !this.isExpired(open) &&
        sameCheck
      ) {
        return {
          token: open.id,
          question: shuffleOptions(served.question, open.id),
          skill,
          hintsRevealed: served.grading.hints.slice(0, open.hintsRevealed),
          expiresAt: open.expiresAt,
          selection: resumedSelection(open.questionId, history),
          ...(open.checkId
            ? { check: checkProgress(open.checkId, open.checkLength ?? 0, history) }
            : {}),
        };
      }
      // Expired, changed, or part of an abandoned check: discard it.
      await this.deps.store.deleteToken(open.id);
    }

    const state = mastery?.state ?? initialState(this.scoring);
    // Without a SQL engine (e.g. a deployment without the SQL runner), SQL questions can't be graded.
    const available = this.servable(skillId);
    if (available.length === 0)
      throw new ApiError('unavailable', 'SQL practice is not available here yet.');

    let check: { checkId: string; length: number } | undefined;
    if (mode === 'check') {
      // A check never repeats a question already answered: it draws only on unseen
      // questions (other variants of a concept count as unseen). Its length is fixed
      // when it starts; every question it served was unseen then, so unseen now plus
      // answered in this check is the pool it started with.
      const checkId = options.checkId ?? this.deps.newId();
      const inCheck = history.filter((a) => a.checkId === checkId);
      const unseen = countUnseen(available, history);
      const length =
        inCheck.find((a) => a.checkLength !== undefined)?.checkLength ??
        Math.min(KNOWLEDGE_CHECK_LENGTH, unseen + inCheck.length);
      if (inCheck.length > 0 && inCheck.length >= length)
        throw new ApiError('conflict', 'This Knowledge Check is complete. Open its review.');
      if (unseen === 0)
        throw new ApiError(
          'conflict',
          inCheck.length > 0
            ? 'No unseen questions are left in this skill to finish this Knowledge Check.'
            : "You have answered every question in this skill, so a Knowledge Check has nothing new to ask. A check only uses questions you haven't seen, so it measures what you know rather than what you remember.",
        );
      check = { checkId, length };
    }
    // Deterministic: the same learner, skill and number of answers gives the same choice.
    const chosen = selectQuestion(
      available,
      targetDifficulty(state),
      history.map((a) => ({ questionId: a.questionId, result: a.result })),
      `${user.id}|${skillId}|${history.length}`,
      { unseenOnly: mode === 'check' },
    );

    const now = this.deps.now();
    const token: QuestionToken = {
      id: this.deps.newId(),
      userId: user.id,
      skillId,
      questionId: chosen.question.question.id,
      questionVersion: chosen.question.question.version,
      issuedAt: now.toISOString(),
      expiresAt: new Date(now.getTime() + TOKEN_TTL_MS).toISOString(),
      hintsRevealed: 0,
      ...(check ? { mode, checkId: check.checkId, checkLength: check.length } : {}),
    };
    await this.deps.store.putToken(token);
    return {
      token: token.id,
      question: shuffleOptions(chosen.question.question, token.id),
      skill,
      hintsRevealed: [],
      expiresAt: token.expiresAt,
      selection: { reason: chosen.reason, ...(chosen.note ? { note: chosen.note } : {}) },
      ...(check ? { check: checkProgress(check.checkId, check.length, history) } : {}),
    };
  }

  async hint(user: UserInfo, tokenId: string): Promise<HintResponse> {
    const token = await this.ownedToken(user, tokenId);
    if (token.attemptId) throw new ApiError('conflict', 'This question has already been answered.');
    if (token.mode === 'check') throw badRequest('Hints are not available in a Knowledge Check.');
    const served = this.servedQuestion(token);
    const hints = served.grading.hints;
    if (token.hintsRevealed >= hints.length)
      throw badRequest('There are no more hints for this question.');

    const updated = await this.deps.store.revealHint(token.id, hints.length);
    const index = (updated?.hintsRevealed ?? token.hintsRevealed + 1) - 1;
    return { hint: hints[index] ?? '', index, remaining: hints.length - index - 1 };
  }

  /**
   * Grades and scores an answer. In a Knowledge Check the result is recorded
   * but not revealed (CheckAnswerResponse); the review shows it once the check
   * is complete. Check answers score like hint-free practice answers: the
   * mastery rules are the same in both modes.
   */
  async answer(
    user: UserInfo,
    request: AnswerRequest,
  ): Promise<AnswerResponse | CheckAnswerResponse> {
    const token = await this.ownedToken(user, request.token);

    // Idempotent: replay the stored result instead of scoring twice.
    if (token.attemptId) {
      const attempt = await this.deps.store.getAttempt(token.attemptId);
      if (attempt) return this.reply(token, attempt.response, user);
    }
    const served = this.servedQuestion(token);
    const grade = await this.grade(served, request.answer);
    const found = this.deps.content.findSkill(token.skillId);
    if (!found) throw notFound('Unknown skill.');

    // A question answered correctly before is a repeat: reduced credit, no mastery progress,
    // but only while the skill still has questions the learner has never seen. Once every
    // question is answered, repeats are all there is, and they count in full.
    const history = await this.deps.store.listAttempts(
      user.id,
      token.skillId,
      SELECTION_HISTORY_LIMIT,
    );
    const answeredCorrectly = history.some(
      (a) => a.questionId === token.questionId && a.result === 'correct',
    );
    const repeat = answeredCorrectly && countUnseen(this.servable(token.skillId), history) > 0;
    // A Knowledge Check is complete with this answer when it is the last of its questions.
    const inCheck = token.checkId ? history.filter((a) => a.checkId === token.checkId) : [];
    const completesCheck =
      token.mode === 'check' && inCheck.length + 1 >= (token.checkLength ?? KNOWLEDGE_CHECK_LENGTH);
    // Opening the reference costs as much as one hint (and, like a hint, the answer no
    // longer shows independent knowledge). A check has no reference.
    const referenceUsed = token.mode !== 'check' && request.referenceUsed === true;

    for (let tries = 0; tries < MAX_CONFLICT_RETRIES; tries++) {
      const current = await this.deps.store.getMastery(user.id, token.skillId);
      const before = current ?? this.emptyRecord(user.id, token.skillId, found.technologyId);
      const outcome = applyAttempt(
        before.state,
        {
          result: grade.result,
          difficulty: served.question.difficulty,
          hintsUsed: token.hintsRevealed + (referenceUsed ? 1 : 0),
          repeat,
          // New, or missed until now: getting it right always earns points.
          firstCorrect: !answeredCorrectly,
        },
        this.scoring,
      );
      const now = this.deps.now().toISOString();
      const mastery: MasteryRecord = {
        ...before,
        state: outcome.state,
        revision: before.revision + 1,
        lastPracticedAt: now,
        ...(completesCheck
          ? {
              knowledgeCheck: nextCheckSummary(before.knowledgeCheck, {
                correct:
                  inCheck.filter((a) => a.result === 'correct').length +
                  (grade.result === 'correct' ? 1 : 0),
                total: inCheck.length + 1,
                at: now,
              }),
            }
          : {}),
      };
      const response: AnswerResponse = {
        result: grade.result,
        ...(grade.note ? { resultNote: grade.note } : {}),
        correctAnswer: grade.revealed,
        explanation: served.grading.explanation,
        scoreBefore: before.state.score,
        scoreAfter: outcome.state.score,
        xpAwarded: outcome.xpAwarded,
        masteredNow: outcome.masteredNow,
        ...(outcome.checkpointReached !== undefined
          ? { checkpointReached: outcome.checkpointReached }
          : {}),
        skill: toSkillProgress(mastery),
        tierBefore: migrateState(before.state).tier,
        tierAfter: outcome.state.tier,
        repeat,
        ...(referenceUsed ? { referenceUsed: true } : {}),
        cappedByTier: outcome.cappedByTier,
      };
      const attempt: AttemptRecord = {
        attemptId: this.deps.newId(),
        userId: user.id,
        skillId: token.skillId,
        questionId: token.questionId,
        questionVersion: token.questionVersion,
        contentVersion: this.deps.content.contentVersion,
        difficulty: served.question.difficulty,
        result: grade.result,
        hintsUsed: token.hintsRevealed,
        ...(referenceUsed ? { referenceUsed: true } : {}),
        scoreBefore: before.state.score,
        scoreAfter: outcome.state.score,
        xpAwarded: outcome.xpAwarded,
        answeredAt: now,
        response,
        ...(token.mode === 'check'
          ? {
              mode: 'check' as const,
              checkId: token.checkId,
              ...(token.checkLength !== undefined ? { checkLength: token.checkLength } : {}),
              submitted: request.answer,
            }
          : {}),
      };

      const result = await this.deps.store.recordAnswer({
        tokenId: token.id,
        attempt,
        mastery,
        expectedRevision: current?.revision ?? 0,
      });
      if (result.kind === 'recorded')
        return this.reply(token, response, user, [attempt, ...history]);
      if (result.kind === 'already-answered')
        return this.reply(token, result.attempt.response, user);
      // Conflict: another answer changed mastery first. Recompute from the new state.
    }
    throw new ApiError('conflict', 'Your progress changed while answering. Please try again.');
  }

  /** "Run query": executes SQL on the sample data of the served question. Not graded or scored. */
  async runSql(user: UserInfo, request: RunSqlRequest): Promise<RunSqlResponse> {
    const token = await this.ownedToken(user, request.token);
    const served = this.servedQuestion(token);
    if (served.question.format !== 'sql-query')
      throw badRequest('This question is not a SQL question.');
    return this.sqlGrader(served.question.dialect).preview(served.question, request.query);
  }

  /** The review of a completed Knowledge Check: every question with its result. */
  async checkReview(
    user: UserInfo,
    skillId: string,
    checkId: string,
  ): Promise<CheckReviewResponse> {
    const found = this.deps.content.findSkill(skillId);
    if (!found) throw notFound('Unknown skill.');
    const history = await this.deps.store.listAttempts(user.id, skillId, SELECTION_HISTORY_LIMIT);
    // Oldest first: the order the questions were answered.
    const attempts = history.filter((a) => a.checkId === checkId).reverse();
    if (attempts.length === 0) throw notFound('Unknown Knowledge Check.');
    const first = attempts[0];
    const length =
      first?.checkLength ??
      Math.min(KNOWLEDGE_CHECK_LENGTH, this.deps.content.questions(skillId).length);
    if (attempts.length < length)
      throw new ApiError('conflict', 'Finish the Knowledge Check to see its review.');
    const mastery = await this.deps.store.getMastery(user.id, skillId);
    const last = attempts[attempts.length - 1];
    return {
      checkId,
      skillId,
      correct: attempts.filter((a) => a.result === 'correct').length,
      total: attempts.length,
      scoreBefore: first?.scoreBefore ?? 0,
      scoreAfter: last?.scoreAfter ?? 0,
      xpAwarded: attempts.reduce((n, a) => n + a.xpAwarded, 0),
      completedAt: last?.answeredAt ?? '',
      items: attempts.map((a) => {
        const served = this.deps.content.findQuestion(a.questionId);
        return {
          ...(served ? { question: served.question } : {}),
          ...(a.submitted ? { submitted: a.submitted } : {}),
          response: a.response,
        };
      }),
      skill: toSkillProgress(mastery ?? this.emptyRecord(user.id, skillId, found.technologyId)),
    };
  }

  /** What the learner gets back for an answer: in a Knowledge Check, only the progress. */
  private async reply(
    token: QuestionToken,
    response: AnswerResponse,
    user: UserInfo,
    knownHistory?: readonly AttemptRecord[],
  ): Promise<AnswerResponse | CheckAnswerResponse> {
    if (token.mode !== 'check' || !token.checkId) return response;
    const history =
      knownHistory ??
      (await this.deps.store.listAttempts(user.id, token.skillId, SELECTION_HISTORY_LIMIT));
    const length = token.checkLength ?? KNOWLEDGE_CHECK_LENGTH;
    const progress = checkProgress(token.checkId, length, history);
    return { mode: 'check', check: { ...progress, complete: progress.answered >= length } };
  }

  async history(user: UserInfo, skillId: string): Promise<HistoryResponse> {
    const found = this.deps.content.findSkill(skillId);
    if (!found) throw notFound('Unknown skill.');
    const mastery = await this.deps.store.getMastery(user.id, skillId);
    const attempts = await this.deps.store.listAttempts(user.id, skillId, HISTORY_LIMIT);
    return {
      skill: toSkillProgress(mastery ?? this.emptyRecord(user.id, skillId, found.technologyId)),
      attempts: attempts.map(toAttemptSummary),
    };
  }

  private async grade(
    served: ReturnType<PracticeService['servedQuestion']>,
    answer: AnswerRequest['answer'],
  ) {
    const { question, grading } = served;
    if (question.format === 'sql-query' && grading.answer.format === 'sql-query') {
      if (answer.format !== 'sql-query')
        throw badRequest('This question expects a sql-query answer.');
      return this.sqlGrader(question.dialect).grade(question, grading.answer, answer.query);
    }
    return gradeAnswer(question, grading.answer, answer);
  }

  private sqlGrader(dialect: SqlDialect): SqlGrader {
    const grader = this.sql[dialect];
    if (!grader) {
      throw new ApiError(
        'unavailable',
        `${SQL_DIALECT_LABELS[dialect]} SQL practice is not available here yet.`,
      );
    }
    return grader;
  }

  /** A token that exists, belongs to this user and has not expired. */
  private async ownedToken(user: UserInfo, tokenId: string): Promise<QuestionToken> {
    const token = await this.deps.store.getToken(tokenId);
    // Someone else's token is reported as missing, not as forbidden.
    if (!token || token.userId !== user.id) throw notFound('Unknown question token.');
    if (!token.attemptId && this.isExpired(token)) {
      throw new ApiError('token-expired', 'This question has expired. Load a new one to continue.');
    }
    return token;
  }

  /** A skill's questions that can be served here: SQL ones only with their engine. */
  private servable(skillId: string) {
    return this.deps.content
      .questions(skillId)
      .filter((q) => q.question.format !== 'sql-query' || this.sql[q.question.dialect]);
  }

  private servedQuestion(token: QuestionToken) {
    const served = this.deps.content.findQuestion(token.questionId);
    if (!served || served.question.version !== token.questionVersion) {
      throw new ApiError('conflict', 'This question was updated. Load a new one to continue.');
    }
    return served;
  }

  private isExpired(token: QuestionToken): boolean {
    return new Date(token.expiresAt).getTime() <= this.deps.now().getTime();
  }

  private emptyRecord(userId: string, skillId: string, technologyId: string): MasteryRecord {
    return {
      userId,
      skillId,
      technologyId,
      state: initialState(this.scoring),
      revision: 0,
      lastPracticedAt: '',
    };
  }
}

function toSkillProgress(record: MasteryRecord): SkillProgress {
  const state: MasteryState = record.state;
  return {
    skillId: record.skillId,
    score: state.score,
    tier: migrateState(state).tier,
    mastered: state.mastered,
    attempts: state.attempts,
    ...(record.lastPracticedAt ? { lastPracticedAt: record.lastPracticedAt } : {}),
    ...(record.knowledgeCheck ? { knowledgeCheck: record.knowledgeCheck } : {}),
  };
}

function checkProgress(
  checkId: string,
  length: number,
  history: readonly { readonly checkId?: string }[],
): { checkId: string; answered: number; length: number } {
  return { checkId, answered: history.filter((a) => a.checkId === checkId).length, length };
}

/** Knowledge Check results after completing one more check. */
export function nextCheckSummary(
  previous: KnowledgeCheckSummary | undefined,
  result: { readonly correct: number; readonly total: number; readonly at: string },
): KnowledgeCheckSummary {
  const percent = result.total > 0 ? Math.round((result.correct / result.total) * 100) : 0;
  return {
    completed: (previous?.completed ?? 0) + 1,
    lastCorrect: result.correct,
    lastTotal: result.total,
    lastCompletedAt: result.at,
    bestPercent: Math.max(previous?.bestPercent ?? 0, percent),
  };
}

function toAttemptSummary(a: AttemptRecord): AttemptSummary {
  return {
    attemptId: a.attemptId,
    ...(a.mode ? { mode: a.mode } : {}),
    questionId: a.questionId,
    difficulty: a.difficulty,
    result: a.result,
    hintsUsed: a.hintsUsed,
    ...(a.referenceUsed ? { referenceUsed: true } : {}),
    scoreBefore: a.scoreBefore,
    scoreAfter: a.scoreAfter,
    xpAwarded: a.xpAwarded,
    answeredAt: a.answeredAt,
  };
}

/** Why a resumed (still unanswered) question was served, from the history. */
function resumedSelection(
  questionId: string,
  history: readonly HistoryEntry[],
): NextQuestionResponse['selection'] {
  const index = history.findIndex((a) => a.questionId === questionId);
  if (index === -1) return { reason: 'new' };
  if (history[index]?.result !== 'correct' && index >= REVIEW_AFTER - 1)
    return { reason: 'review', note: REVIEW_NOTE };
  return {
    reason: 'repeat',
    note: 'You have answered this question before.',
  };
}
