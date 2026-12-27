import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  type ElementRef,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import type {
  AnswerPayload,
  CertificationAttempt,
  CertificationAttemptResponse,
  ExamQuestion,
  ExamReviewItem,
  RevealedAnswer,
  SavedExamAnswer,
} from '@pracstack/api-contracts';
import { ApiClientError } from '../../../../core/api/api-client';
import { asyncResource, errorMessage } from '../../../../shared/async/async-state';
import { CodeTokens } from '../../../../shared/content/code-highlight/code-tokens';
import { InstructionBlocks } from '../../../../shared/content/instruction-blocks/instruction-blocks';
import { Alert } from '../../../../shared/ui/alert/alert';
import { Badge } from '../../../../shared/ui/badge/badge';
import { ConfirmDialog } from '../../../../shared/ui/confirm-dialog/confirm-dialog';
import { Icon } from '../../../../shared/ui/icon/icon';
import { LoadingState } from '../../../../shared/ui/loading-state/loading-state';
import { PageHeader } from '../../../../shared/ui/page-header/page-header';
import { Panel } from '../../../../shared/ui/panel/panel';
import { StatusIndicator } from '../../../../shared/ui/status-indicator/status-indicator';
import { Countdown } from '../../../companies/ui/countdown';
import { formatMinutes } from '../../../companies/ui/labels';
import { MultipleChoice } from '../../../skill-mastery/pages/practice/questions/multiple-choice';
import type { ConfirmsLeave } from '../../certifications.routes';
import { CertificationsApi } from '../../data-access/certifications-api';
import { MODE_LABELS } from '../../ui/labels';
import { CertificationNotice } from '../../ui/not-affiliated';

type ReviewFilter = 'all' | 'incorrect' | 'unanswered' | 'flagged';

const NO_ANSWER: SavedExamAnswer = { selected: [], flagged: false };

/**
 * A certification practice exam.
 *
 * While it is open: one question at a time, a navigator of all questions,
 * mark-for-review, and a clock that shows the server's deadline. Every change
 * is saved to the server at once, so the attempt can be resumed after a
 * reload or on another device; nothing here knows which answers are right.
 *
 * After it is submitted (or its time ran out) the same page shows the result:
 * the score, each domain and objective with what to study, and every question
 * with the correct answer and the explanation.
 */
@Component({
  selector: 'app-exam-session',
  imports: [
    RouterLink,
    Alert,
    Badge,
    CodeTokens,
    ConfirmDialog,
    Countdown,
    Icon,
    InstructionBlocks,
    LoadingState,
    MultipleChoice,
    PageHeader,
    Panel,
    StatusIndicator,
    CertificationNotice,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './exam-session.html',
  styleUrl: './exam-session.css',
})
export class ExamSession implements ConfirmsLeave {
  readonly certificationId = input.required<string>();
  readonly attemptId = input.required<string>();

  private readonly api = inject(CertificationsApi);

  protected readonly modes = MODE_LABELS;
  protected readonly formatMinutes = formatMinutes;

  /** The latest state from the server. */
  protected readonly attempt = signal<CertificationAttempt | undefined>(undefined);
  /** Server time minus browser time, from the last response. */
  protected readonly clockOffset = signal(0);
  /** The learner's answers: the server's copy plus changes being saved. */
  protected readonly answers = signal<Readonly<Record<string, SavedExamAnswer>>>({});
  /** Index of the question on screen. */
  protected readonly current = signal(0);
  protected readonly submitting = signal(false);
  protected readonly error = signal<string | null>(null);
  /** Questions whose latest change has not reached the server. */
  protected readonly unsaved = signal<ReadonlySet<string>>(new Set());
  protected readonly saveFailed = signal(false);
  protected readonly reviewFilter = signal<ReviewFilter>('all');

  protected readonly loaded = asyncResource(
    () => this.attemptId(),
    async (id) => this.accept(await this.api.attempt(id)),
  );

  protected readonly active = computed(() => this.attempt()?.status === 'active');
  protected readonly questions = computed<readonly ExamQuestion[]>(
    () => this.attempt()?.questions ?? [],
  );
  protected readonly question = computed(() => this.questions()[this.current()]);
  protected readonly answeredCount = computed(
    () =>
      this.questions().filter((q) => (this.answers()[q.question.id]?.selected.length ?? 0) > 0)
        .length,
  );
  protected readonly flaggedCount = computed(
    () => this.questions().filter((q) => this.answers()[q.question.id]?.flagged).length,
  );
  protected readonly unansweredCount = computed(
    () => this.questions().length - this.answeredCount(),
  );

  protected readonly breadcrumbs = computed(() => {
    const a = this.attempt();
    return [
      { label: 'Certifications', link: '/certifications' },
      { label: a?.examCode ?? 'Certification', link: ['/certifications', this.certificationId()] },
      { label: a ? this.modes[a.mode] : 'Practice exam' },
    ];
  });

  protected readonly review = computed<readonly ExamReviewItem[]>(() => {
    const items = this.attempt()?.result?.review ?? [];
    switch (this.reviewFilter()) {
      case 'incorrect':
        return items.filter((i) => i.result === 'incorrect');
      case 'unanswered':
        return items.filter((i) => i.result === 'unanswered');
      case 'flagged':
        return items.filter((i) => i.flagged);
      default:
        return items;
    }
  });

  private readonly heading = viewChild<ElementRef<HTMLElement>>('questionHeading');
  /** Saves run one at a time, in order, so the last change always wins. */
  private queue: Promise<void> = Promise.resolve();
  private focusQuestion = false;

  constructor() {
    // Warn before closing the tab only while a change is still on its way to the server.
    const beforeUnload = (event: BeforeUnloadEvent) => {
      if (this.unsaved().size > 0) event.preventDefault();
    };
    window.addEventListener('beforeunload', beforeUnload);
    inject(DestroyRef).onDestroy(() => window.removeEventListener('beforeunload', beforeUnload));

    // After moving with the navigator or the buttons, focus lands on the new question.
    effect(() => {
      this.current();
      const heading = this.heading();
      if (this.focusQuestion && heading) {
        this.focusQuestion = false;
        heading.nativeElement.focus();
      }
    });
  }

  /** Router guard hook: a timed exam keeps running while the learner is away. */
  confirmLeave(): boolean {
    const a = this.attempt();
    if (a?.status !== 'active' || this.submitting()) return true;
    return window.confirm(
      a.deadline
        ? 'Your answers are saved, but the clock keeps running while you are away. Leave this page anyway?'
        : 'Your answers are saved and you can resume later. Leave this page?',
    );
  }

  protected answerOf(questionId: string): SavedExamAnswer {
    return this.answers()[questionId] ?? NO_ANSWER;
  }

  /** The answer in the shape the multiple-choice control uses. */
  protected draft(questionId: string): AnswerPayload | null {
    const selected = this.answerOf(questionId).selected;
    return selected.length > 0 ? { format: 'multiple-choice', selected: [...selected] } : null;
  }

  protected onAnswer(questionId: string, answer: AnswerPayload | null): void {
    const selected = answer?.format === 'multiple-choice' ? answer.selected : [];
    this.change(questionId, { ...this.answerOf(questionId), selected });
  }

  protected toggleFlag(questionId: string): void {
    const now = this.answerOf(questionId);
    this.change(questionId, { ...now, flagged: !now.flagged });
  }

  protected clear(questionId: string): void {
    this.change(questionId, { ...this.answerOf(questionId), selected: [] });
  }

  protected go(index: number): void {
    if (index < 0 || index >= this.questions().length) return;
    this.focusQuestion = true;
    this.current.set(index);
  }

  /** What the navigator says about a question, for sighted and screen-reader users alike. */
  protected navLabel(q: ExamQuestion): string {
    const a = this.answerOf(q.question.id);
    return [
      `Question ${q.number}`,
      a.selected.length > 0 ? 'answered' : 'not answered',
      ...(a.flagged ? ['marked for review'] : []),
    ].join(', ');
  }

  protected revealed(item: ExamReviewItem): RevealedAnswer | undefined {
    return item.detail ? { format: 'multiple-choice', correct: item.detail.correct } : undefined;
  }

  protected reviewAnswer(item: ExamReviewItem): AnswerPayload | null {
    const selected = item.detail?.selected ?? [];
    return selected.length > 0 ? { format: 'multiple-choice', selected: [...selected] } : null;
  }

  protected retrySave(): void {
    this.saveFailed.set(false);
    for (const id of this.unsaved()) this.enqueue(id);
  }

  protected timeUp(): void {
    // The server decides; ask it for the graded attempt.
    void this.refresh();
  }

  protected async submit(): Promise<void> {
    const a = this.attempt();
    if (!a || this.submitting()) return;
    this.submitting.set(true);
    this.error.set(null);
    try {
      // Let pending saves reach the server first, so nothing answered is left out.
      await this.queue;
      if (this.unsaved().size > 0) {
        throw new Error(
          'Some answers have not been saved yet. Check your connection and try again.',
        );
      }
      this.accept(await this.api.submit(a.id));
      window.scrollTo({ top: 0 });
    } catch (err) {
      this.error.set(errorMessage(err));
    } finally {
      this.submitting.set(false);
    }
  }

  private change(questionId: string, answer: SavedExamAnswer): void {
    if (!this.active()) return;
    this.answers.update((all) => ({ ...all, [questionId]: answer }));
    this.unsaved.update((set) => new Set(set).add(questionId));
    this.enqueue(questionId);
  }

  private enqueue(questionId: string): void {
    this.queue = this.queue.then(() => this.save(questionId));
  }

  private async save(questionId: string): Promise<void> {
    const a = this.attempt();
    if (!a || a.status !== 'active') return;
    // Always the latest state: several quick changes collapse into the last one.
    const sent = this.answerOf(questionId);
    try {
      const response = await this.api.saveAnswer(a.id, {
        questionId,
        selected: sent.selected,
        flagged: sent.flagged,
      });
      this.clockOffset.set(Date.parse(response.serverTime) - Date.now());
      if (this.answerOf(questionId) === sent) {
        this.unsaved.update((set) => {
          const next = new Set(set);
          next.delete(questionId);
          return next;
        });
      }
    } catch (err) {
      if (err instanceof ApiClientError && (err.status === 409 || err.status === 404)) {
        // Time ran out, or it was submitted elsewhere: show what the server has.
        this.unsaved.set(new Set());
        await this.refresh();
      } else {
        this.saveFailed.set(true);
      }
    }
  }

  private async refresh(): Promise<void> {
    try {
      this.accept(await this.api.attempt(this.attemptId()));
    } catch (err) {
      this.error.set(errorMessage(err));
    }
  }

  private accept(response: CertificationAttemptResponse): CertificationAttempt {
    const wasActive = this.attempt()?.status === 'active';
    this.clockOffset.set(Date.parse(response.serverTime) - Date.now());
    this.attempt.set(response.attempt);
    if (response.attempt.status === 'active') {
      // Keep changes that are still being saved; take everything else from the server.
      const pending = this.unsaved();
      const mine = this.answers();
      const merged: Record<string, SavedExamAnswer> = { ...response.attempt.answers };
      for (const id of pending) if (mine[id]) merged[id] = mine[id];
      this.answers.set(merged);
    } else if (wasActive) {
      this.api.version.update((n) => n + 1);
    }
    return response.attempt;
  }
}
