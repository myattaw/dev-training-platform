import { CodeTokens } from '../../../../shared/content/code-highlight/code-tokens';
import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  type ElementRef,
  inject,
  Injector,
  input,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import type {
  AnswerPayload,
  AnswerResponse,
  CheckAnswerResponse,
  NextQuestionResponse,
  PracticeMode,
} from '@pracstack/api-contracts';
import { DEFAULT_SCORING_CONFIG, tierLabel } from '@pracstack/scoring';
import { ApiClientError } from '../../../../core/api/api-client';
import { readString, writeString } from '../../../../core/browser/browser-storage';
import { SoundEffects } from '../../../../core/browser/sound-effects';
import { mediaQuery } from '../../../../core/browser/media-query';
import { NotFound } from '../../../../core/not-found/not-found';
import { asyncResource, errorMessage } from '../../../../shared/async/async-state';
import { InstructionBlocks } from '../../../../shared/content/instruction-blocks/instruction-blocks';
import { InlineText } from '../../../../shared/content/inline-text/inline-text';
import { Alert, type AlertType } from '../../../../shared/ui/alert/alert';
import { Badge } from '../../../../shared/ui/badge/badge';
import { Icon } from '../../../../shared/ui/icon/icon';
import { LoadingState } from '../../../../shared/ui/loading-state/loading-state';
import { PageHeader } from '../../../../shared/ui/page-header/page-header';
import { Panel } from '../../../../shared/ui/panel/panel';
import { PracticeApi } from '../../data-access/practice-api';
import { SkillCatalog } from '../../data-access/skill-catalog';
import { MasteryMeter } from '../../ui/mastery-meter';
import { SkillReference } from '../../ui/skill-reference';
import { FillInBlank } from './questions/fill-in-blank';
import { MultipleChoice } from './questions/multiple-choice';
import { PredictOutput } from './questions/predict-output';
import { SqlQuery, type SqlRunState } from './questions/sql-query';

type Phase =
  | { readonly kind: 'loading' }
  | { readonly kind: 'error'; readonly message: string }
  | { readonly kind: 'answering'; readonly served: NextQuestionResponse }
  | {
      readonly kind: 'feedback';
      readonly served: NextQuestionResponse;
      readonly response: AnswerResponse;
    };

interface SessionTally {
  readonly answered: number;
  readonly correct: number;
  readonly xp: number;
  /** Correct answers in a row in this session. */
  readonly streak: number;
  readonly startScore: number | undefined;
}

const RESULT_DISPLAY: Readonly<
  Record<AnswerResponse['result'], { type: AlertType; heading: string }>
> = {
  correct: { type: 'success', heading: 'Correct' },
  partial: { type: 'warning', heading: 'Partly correct' },
  incorrect: { type: 'error', heading: 'Not quite' },
};

/** Saved reference panel preference (desktop): `open` or `closed`. */
export const REFERENCE_PREFERENCE_KEY = 'practice-reference';
/** Below this width the reference is a drawer instead of a column. */
const WIDE_LAYOUT = '(min-width: 1100px)';

const isCheckReply = (r: AnswerResponse | CheckAnswerResponse): r is CheckAnswerResponse =>
  'mode' in r && r.mode === 'check';

/**
 * Skill Mastery practice, in two modes:
 *
 * - Learn & Practice (default): question on the left, the skill's reference
 *   on the right (a drawer on small screens and for SQL questions, whose
 *   workspace needs the full width). Hints, detailed feedback and review
 *   suggestions. Opening the reference reduces the gain for the current
 *   question like one hint, so it starts closed; hints reduce the gain too.
 * - Knowledge Check (`?mode=check`): a short independent assessment. No
 *   reference, no hints, no result until the end; then the review page.
 */
@Component({
  selector: 'app-practice-page',
  imports: [
    CodeTokens,
    NgTemplateOutlet,
    RouterLink,
    NotFound,
    InstructionBlocks,
    InlineText,
    Alert,
    Badge,
    Icon,
    LoadingState,
    PageHeader,
    Panel,
    MasteryMeter,
    SkillReference,
    MultipleChoice,
    PredictOutput,
    FillInBlank,
    SqlQuery,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './practice-page.html',
  styleUrl: './practice-page.css',
  host: { '(document:keydown.escape)': 'closeDrawer()' },
})
export class PracticePage {
  /** Route params. */
  readonly technologyId = input.required<string>();
  readonly skillId = input.required<string>();
  /** Query params: `?mode=check` starts or continues a Knowledge Check (`&check=<id>`). */
  readonly mode = input<string | undefined>(undefined);
  readonly check = input<string | undefined>(undefined);

  private readonly api = inject(PracticeApi);
  private readonly catalog = inject(SkillCatalog);
  private readonly router = inject(Router);
  private readonly injector = inject(Injector);
  protected readonly sound = inject(SoundEffects);
  private readonly feedbackHeading = viewChild<ElementRef<HTMLElement>>('feedbackHeading');
  private readonly drawerClose = viewChild<ElementRef<HTMLButtonElement>>('drawerClose');

  protected readonly activeMode = computed<PracticeMode>(() =>
    this.mode() === 'check' ? 'check' : 'practice',
  );
  protected readonly checking = computed(() => this.activeMode() === 'check');

  protected readonly location = asyncResource(
    () => ({ technologyId: this.technologyId(), skillId: this.skillId() }),
    ({ technologyId, skillId }) => this.catalog.locate(technologyId, skillId),
  );
  /** The skill's lesson, when it has one (the reference panel). Never in a Knowledge Check. */
  protected readonly lesson = asyncResource(
    () => {
      const state = this.location.state();
      return state.status === 'ready' && state.value ? state.value.skill : undefined;
    },
    (skill) => (skill ? this.catalog.lesson(skill) : Promise.resolve(undefined)),
  );
  protected readonly lessonValue = computed(() => {
    const state = this.lesson.state();
    return state.status === 'ready' ? state.value : undefined;
  });
  protected readonly prerequisites = computed(() => {
    const state = this.location.state();
    return state.status === 'ready' && state.value ? state.value.prerequisites : [];
  });

  protected readonly phase = signal<Phase>({ kind: 'loading' });
  protected readonly draft = signal<AnswerPayload | null>(null);
  protected readonly hints = signal<readonly string[]>([]);
  protected readonly busy = signal<'submit' | 'hint' | null>(null);
  /**
   * A failed hint/answer request. The question stays on screen; `stale` means
   * it can no longer be answered (expired or changed) and must be replaced.
   */
  protected readonly actionError = signal<{
    readonly message: string;
    readonly stale: boolean;
  } | null>(null);
  protected readonly sqlRun = signal<SqlRunState>({ status: 'idle' });
  protected readonly session = signal<SessionTally>({
    answered: 0,
    correct: 0,
    xp: 0,
    streak: 0,
    startScore: undefined,
  });
  protected readonly explainOpen = signal(false);
  /** Announced after a Knowledge Check answer is recorded. */
  protected readonly recorded = signal('');
  protected readonly tierSteps = [1, 2, 3, 4, 5] as const;

  /* ---------------------------------------------------------- reference panel */

  protected readonly wide = mediaQuery(WIDE_LAYOUT);
  /**
   * Desktop preference, persisted: closed unless the learner chose to keep it open
   * (opening it reduces the credit for the question, so it never opens by itself).
   */
  protected readonly referencePinned = signal(readString(REFERENCE_PREFERENCE_KEY) === 'open');
  /** The reference was shown at some point while answering the current question. */
  protected readonly referenceUsed = signal(false);
  /** Drawer (small screens and SQL questions): opened on request only. */
  protected readonly drawerOpen = signal(false);

  protected readonly hasReference = computed(() => !this.checking() && !!this.lessonValue());
  private readonly sqlQuestion = computed(() => this.served()?.question.format === 'sql-query');
  /** The reference is a column beside the question (wide screens, non-SQL questions). */
  protected readonly referenceInline = computed(
    () => this.hasReference() && this.wide() && !this.sqlQuestion(),
  );
  protected readonly referenceColumnOpen = computed(
    () => this.referenceInline() && this.referencePinned(),
  );

  protected toggleReference(): void {
    if (this.referenceInline()) {
      const open = !this.referencePinned();
      this.referencePinned.set(open);
      writeString(REFERENCE_PREFERENCE_KEY, open ? 'open' : 'closed');
    } else {
      this.drawerOpen.update((open) => !open);
      if (this.drawerOpen()) {
        afterNextRender(() => this.drawerClose()?.nativeElement.focus(), {
          injector: this.injector,
        });
      }
    }
  }

  protected closeDrawer(): void {
    if (this.drawerOpen()) this.drawerOpen.set(false);
  }

  protected readonly referenceVisible = computed(() =>
    this.referenceInline() ? this.referencePinned() : this.drawerOpen(),
  );

  /* ---------------------------------------------------------- question state */

  protected readonly served = computed(() => {
    const phase = this.phase();
    return phase.kind === 'answering' || phase.kind === 'feedback' ? phase.served : undefined;
  });
  protected readonly feedback = computed(() => {
    const phase = this.phase();
    return phase.kind === 'feedback' ? phase.response : undefined;
  });
  /**
   * The correct answer once graded, else `undefined`. Computed here rather
   * than with `?.` in the template, which yields `null` in Angular templates.
   */
  protected readonly revealed = computed(() => this.feedback()?.correctAnswer);

  protected readonly resultDisplay = computed(() => {
    const feedback = this.feedback();
    return feedback ? RESULT_DISPLAY[feedback.result] : undefined;
  });
  /** Score shown in the sidebar: the latest the server returned. */
  protected readonly score = computed(
    () => this.feedback()?.scoreAfter ?? this.served()?.skill.score ?? 0,
  );
  /** The learner's difficulty tier: after this answer when one was just given. */
  protected readonly tier = computed(
    () => this.feedback()?.tierAfter ?? this.served()?.skill.tier ?? 1,
  );
  /** Mastery from which each correct answer is worth a point or two (docs/scoring.md). */
  protected readonly zoneStart = DEFAULT_SCORING_CONFIG.mastery.zoneStart;
  protected readonly tierName = computed(() => tierLabel(this.tier()));
  protected readonly scoreChange = computed(
    () => this.score() - (this.session().startScore ?? this.score()),
  );
  protected readonly hintsLeft = computed(
    () => (this.served()?.question.hintCount ?? 0) - this.hints().length,
  );
  protected readonly checkProgress = computed(() => this.served()?.check);
  protected readonly breadcrumbs = computed(() => {
    const state = this.location.state();
    const loc = state.status === 'ready' ? state.value : undefined;
    return [
      { label: 'Skill Mastery', link: '/skills' },
      { label: loc?.technology.name ?? '…', link: ['/skills', this.technologyId()] },
      { label: loc?.skill.name ?? '…', link: ['/skills', this.technologyId(), this.skillId()] },
      { label: this.checking() ? 'Knowledge Check' : 'Learn & Practice' },
    ];
  });

  constructor() {
    // Any moment the reference is visible while a question is being answered counts,
    // even if it is closed again before submitting.
    effect(() => {
      if (this.phase().kind === 'answering' && this.referenceVisible()) {
        untracked(() => this.referenceUsed.set(true));
      }
    });
    // Start (or restart) whenever the skill or the mode in the URL changes.
    effect(() => {
      this.skillId();
      this.activeMode();
      untracked(() => {
        this.session.set({ answered: 0, correct: 0, xp: 0, streak: 0, startScore: undefined });
        this.drawerOpen.set(false);
        void this.loadNext();
      });
    });
  }

  protected async loadNext(): Promise<void> {
    this.phase.set({ kind: 'loading' });
    this.referenceUsed.set(false);
    this.draft.set(null);
    this.hints.set([]);
    this.actionError.set(null);
    this.sqlRun.set({ status: 'idle' });
    try {
      const served = await this.api.next(this.skillId(), {
        mode: this.activeMode(),
        ...(this.checking() && this.check() ? { checkId: this.check() } : {}),
      });
      this.hints.set(served.hintsRevealed);
      this.session.update((s) => ({ ...s, startScore: s.startScore ?? served.skill.score }));
      this.phase.set({ kind: 'answering', served });
      // Keep the check id in the URL, so a reload continues the same check.
      const checkId = served.check?.checkId;
      if (checkId && checkId !== this.check()) {
        void this.router.navigate([], {
          queryParams: { mode: 'check', check: checkId },
          replaceUrl: true,
        });
      }
    } catch (err) {
      this.phase.set({ kind: 'error', message: errorMessage(err) });
    }
  }

  protected async submit(): Promise<void> {
    const served = this.served();
    const answer = this.draft();
    if (!served || !answer || this.busy() || this.feedback()) return;

    this.busy.set('submit');
    this.actionError.set(null);
    try {
      const response = await this.api.answer({
        token: served.token,
        answer,
        ...(this.referenceUsed() && !this.checking() ? { referenceUsed: true } : {}),
      });
      if (isCheckReply(response)) {
        this.session.update((s) => ({ ...s, answered: s.answered + 1 }));
        if (response.check.complete) {
          // No sound per check answer: that would give the result away.
          this.sound.play('complete');
          void this.router.navigate([
            '/skills',
            this.technologyId(),
            this.skillId(),
            'check',
            response.check.checkId,
          ]);
          return;
        }
        this.recorded.set(
          `Answer recorded (${response.check.answered} of ${response.check.length}).`,
        );
        await this.loadNext();
        return;
      }
      this.phase.set({ kind: 'feedback', served, response });
      this.sound.play(response.masteredNow ? 'mastered' : response.result);
      this.session.update((s) => ({
        ...s,
        answered: s.answered + 1,
        correct: s.correct + (response.result === 'correct' ? 1 : 0),
        xp: s.xp + response.xpAwarded,
        streak: response.result === 'correct' ? s.streak + 1 : 0,
      }));
      afterNextRender(() => this.feedbackHeading()?.nativeElement.focus(), {
        injector: this.injector,
      });
    } catch (err) {
      this.actionError.set(this.actionMessage(err));
    } finally {
      this.busy.set(null);
    }
  }

  protected async requestHint(): Promise<void> {
    const served = this.served();
    if (!served || this.checking() || this.busy() || this.hintsLeft() <= 0) return;
    this.busy.set('hint');
    this.actionError.set(null);
    try {
      const { hint } = await this.api.hint(served.token);
      this.hints.update((h) => [...h, hint]);
    } catch (err) {
      this.actionError.set(this.actionMessage(err));
    } finally {
      this.busy.set(null);
    }
  }

  /** "Run query" for SQL questions: sample data only, never graded. */
  protected async runSql(query: string): Promise<void> {
    const served = this.served();
    if (!served || this.sqlRun().status === 'running') return;
    this.sqlRun.set({ status: 'running' });
    try {
      const response = await this.api.runSql(served.token, query);
      this.sqlRun.set({ status: 'done', response });
    } catch (err) {
      this.sqlRun.set({ status: 'done', response: { kind: 'error', message: errorMessage(err) } });
    }
  }

  /**
   * Ctrl/Cmd+Enter submits from anywhere in the question, except inside a
   * code editor, where it runs the code instead.
   */
  protected onKeydown(event: KeyboardEvent): void {
    if ((event.target as HTMLElement | null)?.closest('.monaco-editor')) return;
    if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
      event.preventDefault();
      void this.submit();
    }
  }

  protected difficultyName(tier: number): string {
    return tierLabel(tier);
  }

  protected resultHeading(response: AnswerResponse): string {
    return RESULT_DISPLAY[response.result].heading;
  }

  private actionMessage(err: unknown): { message: string; stale: boolean } {
    const stale =
      err instanceof ApiClientError && (err.code === 'token-expired' || err.code === 'conflict');
    return { message: errorMessage(err), stale };
  }
}
