import {
  type CertificationAttempt,
  type CertificationAttemptMode,
  type CertificationAttemptResponse,
  type CertificationAttemptResult,
  type CertificationAttemptSummary,
  type CertificationHistoryResponse,
  type CertificationProgressResponse,
  type CreateCertificationAttemptRequest,
  DIAGNOSTIC_LENGTH,
  DOMAIN_QUIZ_LENGTH,
  type ExamDomainResult,
  type ExamObjectiveResult,
  type ExamQuestion,
  type ExamQuestionResult,
  type ExamReviewItem,
  type ExamTally,
  type SaveExamAnswerRequest,
  type SaveExamAnswerResponse,
  WEAK_AREAS_LENGTH,
} from '@pracstack/api-contracts';
import type {
  Certification,
  CertificationsFile,
  MultipleChoiceQuestion,
  PublicQuestion,
  SplitQuestion,
} from '@pracstack/content-model';
import type { Caller } from '../auth';
import { ApiError, badRequest, notFound } from '../http';
import { shuffleOptions } from '../practice/shuffle-options';
import type {
  AttemptQuestionRecord,
  CertificationAttemptRecord,
  CreateAttemptOutcome,
} from '../store/account-store';
import {
  type BankQuestion,
  examBank,
  type SeenHistory,
  selectFromPool,
  selectWeighted,
} from './select-exam';

/*
 * Certification practice exams, with the questions, the clock and the grading
 * on the server.
 *
 * - The questions are drawn once, when the attempt is created, and stored
 *   with it. Retrying the create with the same client request id returns the
 *   same attempt; nothing a client sends can change the draw.
 * - Only one open attempt per certification: starting another returns 409
 *   (resume or submit the open one), so a draw cannot be thrown away and
 *   redrawn until it is easy.
 * - While an attempt is open, responses contain the questions and the
 *   learner's own saved answers. Answer keys, explanations and per-question
 *   results are only in responses for a submitted attempt.
 * - The deadline is set by the server and never moves. An answer that arrives
 *   after it is refused; an attempt whose deadline has passed is graded with
 *   the answers saved in time, as of the deadline, the next time it is read.
 * - A question counts as correct only when exactly the correct options are
 *   selected (no partial credit, as in the real exams). Unanswered questions
 *   count as incorrect.
 * - Grades are stored when the attempt is graded, so later content changes
 *   never change a past score.
 * - Writes use optimistic concurrency, so answers saved from two tabs or
 *   devices cannot overwrite each other silently.
 */

const HISTORY_LIMIT = 200;
const LIST_LIMIT = 50;
const MAX_RETRIES = 4;
/** An objective answered below this is a weak area. */
const WEAK_BELOW_PERCENT = 80;
/** When nothing is weak, the quiz covers this many of the lowest objectives. */
const FALLBACK_WEAK_OBJECTIVES = 3;

export interface CertificationContent {
  readonly contentVersion: string;
  findCertification(id: string): Certification | undefined;
  certificationCatalog(): CertificationsFile;
  certificationIds(): readonly string[];
  questions(skillId: string): readonly SplitQuestion[];
  findQuestion(questionId: string): SplitQuestion | undefined;
}

export interface CertificationAttemptStore {
  createCertificationAttempt(attempt: CertificationAttemptRecord): Promise<CreateAttemptOutcome>;
  getCertificationAttempt(
    userId: string,
    attemptId: string,
  ): Promise<CertificationAttemptRecord | undefined>;
  updateCertificationAttempt(attempt: CertificationAttemptRecord): Promise<boolean>;
  listCertificationAttempts(
    userId: string,
    limit: number,
  ): Promise<readonly CertificationAttemptRecord[]>;
}

export interface CertificationServiceDeps {
  readonly content: CertificationContent;
  readonly store: CertificationAttemptStore;
  readonly now: () => Date;
  readonly newId: () => string;
}

const percent = (correct: number, total: number): number =>
  total === 0 ? 0 : Math.round((correct / total) * 100);

const tally = (correct: number, total: number): ExamTally => ({
  correct,
  total,
  percent: percent(correct, total),
});

/** Exactly the correct options, and nothing else. */
export function isCorrect(selected: readonly string[], correct: readonly string[]): boolean {
  return selected.length === correct.length && selected.every((id) => correct.includes(id));
}

export class CertificationService {
  constructor(private readonly deps: CertificationServiceDeps) {}

  /** The catalog. Only reachable by signed-in users, like everything here. */
  catalog(): CertificationsFile {
    return this.deps.content.certificationCatalog();
  }

  /** One certification's syllabus: objectives, mapped skills and coverage. */
  describe(certificationId: string): Certification {
    return this.certification(certificationId);
  }

  async create(
    caller: Caller,
    certificationId: string,
    request: CreateCertificationAttemptRequest,
  ): Promise<CertificationAttemptResponse> {
    const certification = this.certification(certificationId);
    if (certification.availability !== 'available' || !certification.mockExam) {
      throw new ApiError(
        'conflict',
        certification.examStatus === 'retired'
          ? 'This exam is retired; PracStack has no practice exams for it.'
          : 'Practice exams for this certification are not available yet.',
      );
    }
    const mine = await this.settleAll(
      caller,
      await this.deps.store.listCertificationAttempts(caller.id, HISTORY_LIMIT),
    );
    const retried = mine.find((a) => a.clientRequestId === request.clientRequestId);
    if (retried) return this.respond(retried);
    const forThis = mine.filter((a) => a.certificationId === certification.id);
    const open = forThis.find((a) => a.status === 'active');
    if (open) {
      throw new ApiError(
        'conflict',
        `You already have a practice exam for this certification in progress (${open.id}). Resume or submit it first.`,
      );
    }

    const bank = examBank(certification, (skillId) => this.deps.content.questions(skillId));
    const id = this.deps.newId();
    const seen = seenHistory(forThis);
    const blueprint = certification.mockExam;
    let drawn: BankQuestion[];
    let minutes: number | undefined;
    switch (request.mode) {
      case 'mock':
        drawn = selectWeighted(certification, bank, blueprint.questionCount, seen, id);
        minutes = blueprint.durationMinutes;
        break;
      case 'diagnostic': {
        const count = Math.min(DIAGNOSTIC_LENGTH, blueprint.questionCount);
        drawn = selectWeighted(certification, bank, count, seen, id);
        // The same pace as the full exam.
        minutes = Math.ceil((blueprint.durationMinutes * drawn.length) / blueprint.questionCount);
        break;
      }
      case 'domain': {
        if (!certification.domains.some((d) => d.id === request.domainId)) {
          throw badRequest('This certification has no such domain.');
        }
        const pool = bank.filter((b) => b.domainId === request.domainId);
        drawn = selectFromPool(pool, DOMAIN_QUIZ_LENGTH, seen, id);
        break;
      }
      case 'weak-areas': {
        const weak = weakObjectives(objectiveTallies(forThis));
        if (weak.length === 0) {
          throw new ApiError(
            'conflict',
            'There are no results to work from yet. Finish a diagnostic, a domain quiz or a mock exam first.',
          );
        }
        const pool = bank.filter((b) => weak.includes(b.objectiveId));
        drawn = selectFromPool(pool, WEAK_AREAS_LENGTH, seen, id);
        break;
      }
    }
    if (drawn.length === 0) {
      throw new ApiError('conflict', 'There are no questions for this practice exam yet.');
    }

    const now = this.deps.now();
    const record: CertificationAttemptRecord = {
      id,
      userId: caller.id,
      clientRequestId: request.clientRequestId,
      certificationId: certification.id,
      certificationVersion: certification.version,
      contentVersion: this.deps.content.contentVersion,
      mode: request.mode,
      ...(request.mode === 'domain' && request.domainId ? { domainId: request.domainId } : {}),
      startedAt: now.toISOString(),
      ...(minutes !== undefined
        ? { deadline: new Date(now.getTime() + minutes * 60_000).toISOString() }
        : {}),
      questions: drawn.map((b): AttemptQuestionRecord => ({
        questionId: b.question.id,
        version: b.question.version,
        familyId: b.question.familyId,
        skillId: b.question.skillId,
        domainId: b.domainId,
        objectiveId: b.objectiveId,
      })),
      answers: {},
      status: 'active',
      revision: 1,
    };
    const outcome = await this.deps.store.createCertificationAttempt(record);
    return this.respond(outcome.kind === 'existing' ? outcome.attempt : record);
  }

  async get(caller: Caller, attemptId: string): Promise<CertificationAttemptResponse> {
    return this.respond(await this.settle(caller, await this.load(caller, attemptId)));
  }

  async saveAnswer(
    caller: Caller,
    attemptId: string,
    request: SaveExamAnswerRequest,
  ): Promise<SaveExamAnswerResponse> {
    const updated = await this.update(caller, attemptId, (current) => {
      this.assertOpen(current);
      const entry = current.questions.find((q) => q.questionId === request.questionId);
      if (!entry) throw notFound('This practice exam has no such question.');
      const question = this.question(entry.questionId);
      if (!question) throw notFound('This question is no longer available.');
      const optionIds = new Set(question.options.map((o) => o.id));
      if (request.selected.some((id) => !optionIds.has(id))) {
        throw badRequest('Unknown option selected.');
      }
      if (question.selection === 'single' && request.selected.length > 1) {
        throw badRequest('Select at most one option for this question.');
      }
      const answers = { ...current.answers };
      if (request.selected.length === 0 && !request.flagged) delete answers[entry.questionId];
      else answers[entry.questionId] = { selected: request.selected, flagged: request.flagged };
      return { ...current, answers };
    });
    return {
      questionId: request.questionId,
      answer: updated.answers[request.questionId] ?? { selected: [], flagged: false },
      answered: Object.values(updated.answers).filter((a) => a.selected.length > 0).length,
      serverTime: this.deps.now().toISOString(),
    };
  }

  /** Grades the attempt. Idempotent: submitting again returns the same result. */
  async submit(caller: Caller, attemptId: string): Promise<CertificationAttemptResponse> {
    const now = this.deps.now();
    const updated = await this.update(caller, attemptId, (current) => {
      if (current.status !== 'active') return undefined;
      return this.graded(current, now);
    });
    return this.respond(updated);
  }

  async history(caller: Caller, certificationId: string): Promise<CertificationHistoryResponse> {
    const certification = this.certification(certificationId);
    const attempts = (
      await this.settleAll(
        caller,
        await this.deps.store.listCertificationAttempts(caller.id, HISTORY_LIMIT),
      )
    ).filter((a) => a.certificationId === certification.id);
    const tallies = objectiveTallies(attempts);
    const active = attempts.find((a) => a.status === 'active');
    return {
      attempts: attempts.slice(0, LIST_LIMIT).map(summary),
      ...(active ? { activeAttemptId: active.id } : {}),
      objectives: [...tallies.entries()]
        .map(([objectiveId, t]) => ({ objectiveId, ...tally(t.correct, t.total) }))
        .sort((a, b) => a.percent - b.percent || b.total - a.total),
      canPracticeWeakAreas: tallies.size > 0,
    };
  }

  async progress(caller: Caller): Promise<CertificationProgressResponse> {
    const attempts = await this.settleAll(
      caller,
      await this.deps.store.listCertificationAttempts(caller.id, HISTORY_LIMIT),
    );
    const certifications: CertificationProgressResponse['certifications'][number][] = [];
    for (const certificationId of this.deps.content.certificationIds()) {
      const mine = attempts.filter((a) => a.certificationId === certificationId);
      if (mine.length === 0) continue;
      // Most recent first.
      const mocks = mine
        .filter((a) => a.mode === 'mock' && a.status === 'submitted')
        .map((a) => summary(a).percent ?? 0);
      const active = mine.find((a) => a.status === 'active');
      certifications.push({
        certificationId,
        attempts: mine.length,
        mockExams: mocks.length,
        ...(mocks.length > 0
          ? { bestMockPercent: Math.max(...mocks), lastMockPercent: mocks[0] as number }
          : {}),
        ...(active ? { activeAttemptId: active.id } : {}),
        lastActivityAt: (mine[0] as CertificationAttemptRecord).startedAt,
      });
    }
    return { certifications };
  }

  // ---- helpers ----

  private certification(id: string): Certification {
    const certification = this.deps.content.findCertification(id);
    if (!certification) throw notFound('There is no certification with this id.');
    return certification;
  }

  private question(questionId: string): MultipleChoiceQuestion | undefined {
    const q = this.deps.content.findQuestion(questionId)?.question;
    return q?.format === 'multiple-choice' ? q : undefined;
  }

  private async load(caller: Caller, id: string): Promise<CertificationAttemptRecord> {
    const attempt = await this.deps.store.getCertificationAttempt(caller.id, id);
    // Someone else's attempt is reported as missing, so ids cannot be probed.
    if (!attempt) throw notFound('There is no such practice exam.');
    return attempt;
  }

  private expired(attempt: CertificationAttemptRecord, now: Date): boolean {
    return (
      attempt.status === 'active' &&
      attempt.deadline !== undefined &&
      now.getTime() >= Date.parse(attempt.deadline)
    );
  }

  private assertOpen(attempt: CertificationAttemptRecord): void {
    if (attempt.status !== 'active') {
      throw new ApiError('conflict', 'This practice exam has already been submitted.');
    }
    if (this.expired(attempt, this.deps.now())) {
      throw new ApiError('session-expired', 'Time is up: this practice exam has ended.');
    }
  }

  /** Grades an attempt whose deadline has passed, as of the deadline. */
  private async settle(
    caller: Caller,
    attempt: CertificationAttemptRecord,
  ): Promise<CertificationAttemptRecord> {
    if (!this.expired(attempt, this.deps.now())) return attempt;
    const now = this.deps.now();
    return this.update(caller, attempt.id, (current) =>
      this.expired(current, now) ? this.graded(current, now) : undefined,
    );
  }

  private async settleAll(
    caller: Caller,
    attempts: readonly CertificationAttemptRecord[],
  ): Promise<CertificationAttemptRecord[]> {
    return Promise.all(attempts.map((a) => this.settle(caller, a)));
  }

  /** The attempt with its grades. Past the deadline, it ends at the deadline. */
  private graded(attempt: CertificationAttemptRecord, now: Date): CertificationAttemptRecord {
    const timedOut = this.expired(attempt, now);
    const grades: Record<string, ExamQuestionResult> = {};
    for (const entry of attempt.questions) {
      const selected = attempt.answers[entry.questionId]?.selected ?? [];
      const key = this.deps.content.findQuestion(entry.questionId)?.grading.answer;
      if (selected.length === 0 || key?.format !== 'multiple-choice') {
        grades[entry.questionId] = 'unanswered';
      } else {
        grades[entry.questionId] = isCorrect(selected, key.correct) ? 'correct' : 'incorrect';
      }
    }
    const benchmark =
      attempt.mode === 'mock'
        ? this.deps.content.findCertification(attempt.certificationId)?.mockExam?.benchmarkPercent
        : undefined;
    return {
      ...attempt,
      status: 'submitted',
      submittedAt: timedOut && attempt.deadline ? attempt.deadline : now.toISOString(),
      ...(timedOut ? { timedOut: true } : {}),
      grades,
      ...(benchmark !== undefined ? { benchmarkPercent: benchmark } : {}),
    };
  }

  /** Applies `change` with optimistic concurrency; `undefined` from `change` means no write. */
  private async update(
    caller: Caller,
    id: string,
    change: (current: CertificationAttemptRecord) => CertificationAttemptRecord | undefined,
  ): Promise<CertificationAttemptRecord> {
    for (let i = 0; i < MAX_RETRIES; i++) {
      const current = await this.load(caller, id);
      const next = change(current);
      if (!next) return current;
      const write = { ...next, revision: current.revision + 1 };
      if (await this.deps.store.updateCertificationAttempt(write)) return write;
    }
    throw new ApiError('conflict', 'The practice exam changed meanwhile. Try again.');
  }

  private respond(attempt: CertificationAttemptRecord): CertificationAttemptResponse {
    return { attempt: this.view(attempt), serverTime: this.deps.now().toISOString() };
  }

  private view(attempt: CertificationAttemptRecord): CertificationAttempt {
    const certification = this.deps.content.findCertification(attempt.certificationId);
    const base = {
      id: attempt.id,
      certificationId: attempt.certificationId,
      certificationVersion: attempt.certificationVersion,
      examCode: certification?.examCode ?? attempt.certificationId,
      title: certification?.title ?? attempt.certificationId,
      mode: attempt.mode,
      ...(attempt.domainId ? { domainId: attempt.domainId } : {}),
      status: attempt.status,
      startedAt: attempt.startedAt,
      ...(attempt.deadline ? { deadline: attempt.deadline } : {}),
      questionCount: attempt.questions.length,
    };
    if (attempt.status === 'active') {
      const questions: ExamQuestion[] = attempt.questions.flatMap((entry, i) => {
        const question = this.question(entry.questionId);
        return question
          ? [{ number: i + 1, domainId: entry.domainId, question: this.shown(question, attempt) }]
          : [];
      });
      return { ...base, questions, answers: attempt.answers };
    }
    return {
      ...base,
      ...(attempt.submittedAt ? { submittedAt: attempt.submittedAt } : {}),
      ...(attempt.timedOut ? { timedOut: true } : {}),
      result: this.result(attempt, certification),
    };
  }

  /** The question as shown: a whitelist of public fields, options in this attempt's order. */
  private shown(
    question: MultipleChoiceQuestion,
    attempt: CertificationAttemptRecord,
  ): MultipleChoiceQuestion {
    const shuffled = shuffleOptions(question as PublicQuestion, attempt.id);
    const options = shuffled.format === 'multiple-choice' ? shuffled.options : question.options;
    return {
      id: question.id,
      version: question.version,
      skillId: question.skillId,
      familyId: question.familyId,
      difficulty: question.difficulty,
      prompt: question.prompt,
      format: 'multiple-choice',
      ...(question.code ? { code: question.code } : {}),
      options: options.map((o) => ({ id: o.id, text: o.text })),
      selection: question.selection,
    };
  }

  private result(
    attempt: CertificationAttemptRecord,
    certification: Certification | undefined,
  ): CertificationAttemptResult {
    const grades = attempt.grades ?? {};
    const isRight = (q: AttemptQuestionRecord): boolean => grades[q.questionId] === 'correct';
    const correct = attempt.questions.filter(isRight).length;
    const total = attempt.questions.length;

    const domains: ExamDomainResult[] = [];
    const objectives: ExamObjectiveResult[] = [];
    for (const domain of certification?.domains ?? []) {
      const inDomain = attempt.questions.filter((q) => q.domainId === domain.id);
      if (inDomain.length === 0) continue;
      domains.push({
        domainId: domain.id,
        title: domain.title,
        ...tally(inDomain.filter(isRight).length, inDomain.length),
      });
      for (const objective of domain.objectives) {
        const asked = inDomain.filter((q) => q.objectiveId === objective.id);
        if (asked.length === 0) continue;
        objectives.push({
          objectiveId: objective.id,
          officialReference: objective.officialReference,
          title: objective.title,
          domainId: domain.id,
          ...tally(asked.filter(isRight).length, asked.length),
          skills: objective.resolvedSkills.map((s) => ({
            skillId: s.skillId,
            technologyId: s.technologyId,
            name: s.name,
            hasLesson: s.hasLesson,
          })),
        });
      }
    }
    objectives.sort((a, b) => a.percent - b.percent || b.total - a.total);

    const review: ExamReviewItem[] = attempt.questions.map((entry, i) => {
      const found = this.deps.content.findQuestion(entry.questionId);
      const saved = attempt.answers[entry.questionId];
      const item = {
        number: i + 1,
        result: grades[entry.questionId] ?? 'unanswered',
        domainId: entry.domainId,
        objectiveId: entry.objectiveId,
        flagged: saved?.flagged ?? false,
      };
      // A question changed or removed since the attempt keeps its grade, without the detail.
      if (
        found?.question.format !== 'multiple-choice' ||
        found.grading.answer.format !== 'multiple-choice' ||
        found.question.version !== entry.version
      ) {
        return item;
      }
      return {
        ...item,
        detail: {
          question: this.shown(found.question, attempt),
          selected: saved?.selected ?? [],
          correct: [...found.grading.answer.correct],
          explanation: found.grading.explanation,
        },
      };
    });

    const end = attempt.submittedAt ?? attempt.startedAt;
    const benchmark = attempt.benchmarkPercent;
    return {
      ...tally(correct, total),
      unanswered: attempt.questions.filter(
        (q) => (grades[q.questionId] ?? 'unanswered') === 'unanswered',
      ).length,
      timeUsedSeconds: Math.max(
        0,
        Math.round((Date.parse(end) - Date.parse(attempt.startedAt)) / 1000),
      ),
      ...(benchmark !== undefined
        ? { benchmarkPercent: benchmark, metBenchmark: percent(correct, total) >= benchmark }
        : {}),
      domains,
      objectives,
      review,
    };
  }
}

function summary(attempt: CertificationAttemptRecord): CertificationAttemptSummary {
  const graded = attempt.status === 'submitted' && attempt.grades;
  const correct = graded
    ? attempt.questions.filter((q) => attempt.grades?.[q.questionId] === 'correct').length
    : undefined;
  const score = correct !== undefined ? percent(correct, attempt.questions.length) : undefined;
  return {
    id: attempt.id,
    certificationId: attempt.certificationId,
    mode: attempt.mode satisfies CertificationAttemptMode,
    ...(attempt.domainId ? { domainId: attempt.domainId } : {}),
    status: attempt.status,
    startedAt: attempt.startedAt,
    ...(attempt.deadline ? { deadline: attempt.deadline } : {}),
    ...(attempt.submittedAt ? { submittedAt: attempt.submittedAt } : {}),
    questionCount: attempt.questions.length,
    ...(correct !== undefined && score !== undefined ? { correct, percent: score } : {}),
    ...(score !== undefined && attempt.benchmarkPercent !== undefined
      ? { metBenchmark: score >= attempt.benchmarkPercent }
      : {}),
  };
}

/** Everything the learner has been asked in these attempts, open ones included. */
function seenHistory(attempts: readonly CertificationAttemptRecord[]): SeenHistory {
  const families = new Map<string, number>();
  const questions = new Set<string>();
  for (const attempt of attempts) {
    for (const q of attempt.questions) {
      families.set(q.familyId, (families.get(q.familyId) ?? 0) + 1);
      questions.add(q.questionId);
    }
  }
  return { families, questions };
}

/** Correct and asked per objective, over the graded attempts. */
function objectiveTallies(
  attempts: readonly CertificationAttemptRecord[],
): Map<string, { correct: number; total: number }> {
  const tallies = new Map<string, { correct: number; total: number }>();
  for (const attempt of attempts) {
    if (attempt.status !== 'submitted' || !attempt.grades) continue;
    for (const q of attempt.questions) {
      const t = tallies.get(q.objectiveId) ?? { correct: 0, total: 0 };
      t.total++;
      if (attempt.grades[q.questionId] === 'correct') t.correct++;
      tallies.set(q.objectiveId, t);
    }
  }
  return tallies;
}

/** Objectives answered below the threshold; when none are, the lowest few. */
function weakObjectives(tallies: Map<string, { correct: number; total: number }>): string[] {
  const ranked = [...tallies.entries()]
    .map(([id, t]) => ({ id, percent: percent(t.correct, t.total), total: t.total }))
    .sort((a, b) => a.percent - b.percent || b.total - a.total);
  const weak = ranked.filter((o) => o.percent < WEAK_BELOW_PERCENT);
  return (weak.length > 0 ? weak : ranked.slice(0, FALLBACK_WEAK_OBJECTIVES)).map((o) => o.id);
}
