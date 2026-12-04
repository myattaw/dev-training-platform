import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  viewChild,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { type AnswerResult, KNOWLEDGE_CHECK_LENGTH } from '@pracstack/api-contracts';
import { tierLabel } from '@pracstack/scoring';
import { NotFound } from '../../../../core/not-found/not-found';
import { asyncResource } from '../../../../shared/async/async-state';
import { InlineText } from '../../../../shared/content/inline-text/inline-text';
import { formatRelativeTime } from '../../../../shared/format/relative-time';
import { Alert } from '../../../../shared/ui/alert/alert';
import { EmptyState } from '../../../../shared/ui/empty-state/empty-state';
import { LoadingState } from '../../../../shared/ui/loading-state/loading-state';
import { PageHeader } from '../../../../shared/ui/page-header/page-header';
import { Panel } from '../../../../shared/ui/panel/panel';
import {
  StatusIndicator,
  type StatusType,
} from '../../../../shared/ui/status-indicator/status-indicator';
import { lessonOpened } from '../../data-access/lessons-opened';
import { PracticeApi } from '../../data-access/practice-api';
import { SkillCatalog } from '../../data-access/skill-catalog';
import { LessonFirstDialog } from '../../ui/lesson-first-dialog';
import { MasteryMeter } from '../../ui/mastery-meter';
import { SkillStatus } from '../../ui/skill-status';

const RESULTS: Readonly<Record<AnswerResult, { type: StatusType; label: string }>> = {
  correct: { type: 'success', label: 'Correct' },
  partial: { type: 'warning', label: 'Partly correct' },
  incorrect: { type: 'error', label: 'Incorrect' },
};

/** Skill results: current score, statistics and recent attempts. */
@Component({
  selector: 'app-skill-overview',
  imports: [
    RouterLink,
    NotFound,
    InlineText,
    Alert,
    EmptyState,
    LoadingState,
    PageHeader,
    Panel,
    StatusIndicator,
    MasteryMeter,
    SkillStatus,
    LessonFirstDialog,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './skill-overview.html',
  styleUrl: './skill-overview.css',
})
export class SkillOverview {
  readonly technologyId = input.required<string>();
  readonly skillId = input.required<string>();

  private readonly catalog = inject(SkillCatalog);
  private readonly api = inject(PracticeApi);
  private readonly router = inject(Router);

  protected readonly location = asyncResource(
    () => ({ technologyId: this.technologyId(), skillId: this.skillId() }),
    ({ technologyId, skillId }) => this.catalog.locate(technologyId, skillId),
  );
  protected readonly history = asyncResource(
    () => ({ skillId: this.skillId(), v: this.api.progressVersion() }),
    ({ skillId }) => this.api.history(skillId),
  );

  /** The lesson (for its objectives), when the skill has one. */
  protected readonly lesson = asyncResource(
    () => {
      const state = this.location.state();
      return state.status === 'ready' && state.value ? state.value.skill : undefined;
    },
    (skill) => (skill ? this.catalog.lesson(skill) : Promise.resolve(undefined)),
  );
  /** Mastery of the prerequisites, from the technology's progress. */
  protected readonly progress = asyncResource(
    () => ({ technologyId: this.technologyId(), v: this.api.progressVersion() }),
    ({ technologyId }) => this.api.progress(technologyId),
  );
  protected readonly checkLength = KNOWLEDGE_CHECK_LENGTH;

  protected readonly objectives = computed(() => {
    const loc = this.location.state();
    const fromSkill = loc.status === 'ready' ? (loc.value?.skill.objectives ?? []) : [];
    if (fromSkill.length) return fromSkill;
    const lesson = this.lesson.state();
    return lesson.status === 'ready' ? (lesson.value?.objectives ?? []) : [];
  });

  protected readonly started = computed(() => {
    const h = this.history.state();
    return h.status === 'ready' && h.value.skill.attempts > 0;
  });

  /**
   * Practice buttons first suggest the lesson when the skill has one, it was
   * never opened here, and nothing was answered yet. Unknown history: no prompt.
   */
  protected readonly suggestLesson = computed(() => {
    const loc = this.location.state();
    const h = this.history.state();
    if (loc.status !== 'ready' || !loc.value?.skill.lesson) return false;
    if (h.status !== 'ready' || h.value.skill.attempts > 0) return false;
    return !lessonOpened(this.skillId());
  });

  private readonly lessonFirst = viewChild(LessonFirstDialog);

  protected askLessonFirst(): void {
    const dialog = this.lessonFirst();
    if (dialog) dialog.open();
    else this.goTo('practice');
  }

  protected goTo(page: 'lesson' | 'practice'): void {
    void this.router.navigate(['/skills', this.technologyId(), this.skillId(), page]);
  }

  protected prerequisiteScore(skillId: string): number {
    const state = this.progress.state();
    if (state.status !== 'ready') return 0;
    return state.value.skills.find((s) => s.skillId === skillId)?.score ?? 0;
  }

  /** Recent answers that used hints (answer-revealing help), tracked apart from reading. */
  protected readonly assisted = computed(() => this.rows().filter((r) => r.hintsUsed > 0).length);

  protected readonly rows = computed(() => {
    const state = this.history.state();
    if (state.status !== 'ready') return [];
    return state.value.attempts.map((a) => ({
      ...a,
      when: formatRelativeTime(a.answeredAt),
      difficultyName: tierLabel(a.difficulty),
      display: RESULTS[a.result],
      change: a.scoreAfter - a.scoreBefore,
    }));
  });

  protected tierName(tier: number): string {
    return tierLabel(tier);
  }

  protected readonly accuracy = computed(() => {
    const rows = this.rows();
    if (rows.length === 0) return undefined;
    return Math.round((rows.filter((r) => r.result === 'correct').length / rows.length) * 100);
  });
}
