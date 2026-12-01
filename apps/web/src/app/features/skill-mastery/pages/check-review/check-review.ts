import { CodeTokens } from '../../../../shared/content/code-highlight/code-tokens';
import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { AnswerResult } from '@pracstack/api-contracts';
import { tierLabel } from '@pracstack/scoring';
import { asyncResource } from '../../../../shared/async/async-state';
import { InstructionBlocks } from '../../../../shared/content/instruction-blocks/instruction-blocks';
import { Alert } from '../../../../shared/ui/alert/alert';
import { Badge } from '../../../../shared/ui/badge/badge';
import { LoadingState } from '../../../../shared/ui/loading-state/loading-state';
import { PageHeader } from '../../../../shared/ui/page-header/page-header';
import { Panel } from '../../../../shared/ui/panel/panel';
import {
  StatusIndicator,
  type StatusType,
} from '../../../../shared/ui/status-indicator/status-indicator';
import { PracticeApi } from '../../data-access/practice-api';
import { SkillCatalog } from '../../data-access/skill-catalog';
import { FillInBlank } from '../practice/questions/fill-in-blank';
import { MultipleChoice } from '../practice/questions/multiple-choice';
import { PredictOutput } from '../practice/questions/predict-output';

const RESULTS: Readonly<Record<AnswerResult, { type: StatusType; label: string }>> = {
  correct: { type: 'success', label: 'Correct' },
  partial: { type: 'warning', label: 'Partly correct' },
  incorrect: { type: 'error', label: 'Incorrect' },
};

/**
 * The review after a Knowledge Check: the score, then every question with
 * the learner's answer, the correct answer and the explanation, and where
 * to go next (the lesson for what was missed, more practice, or another check).
 */
@Component({
  selector: 'app-check-review',
  imports: [
    CodeTokens,
    RouterLink,
    InstructionBlocks,
    Alert,
    Badge,
    LoadingState,
    PageHeader,
    Panel,
    StatusIndicator,
    MultipleChoice,
    PredictOutput,
    FillInBlank,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let loc = location.state();
    <app-page-header
      heading="Knowledge Check results"
      [description]="loc.status === 'ready' && loc.value ? loc.value.skill.name : undefined"
      [breadcrumbs]="[
        { label: 'Skill Mastery', link: '/skills' },
        {
          label: loc.status === 'ready' && loc.value ? loc.value.technology.name : '…',
          link: ['/skills', technologyId()],
        },
        {
          label: loc.status === 'ready' && loc.value ? loc.value.skill.name : '…',
          link: ['/skills', technologyId(), skillId()],
        },
        { label: 'Knowledge Check' },
      ]"
    />
    @let state = review.state();
    @if (state.status === 'loading') {
      <app-loading-state label="Loading your results…" />
    } @else if (state.status === 'error') {
      <app-alert type="error" heading="The results could not be loaded">
        {{ state.error }}
        <a alertAction class="btn btn--sm" [routerLink]="['/skills', technologyId(), skillId()]"
          >Back to the skill</a
        >
      </app-alert>
    } @else {
      @let r = state.value;
      <app-panel>
        <div class="summary" role="status">
          <p class="big" data-testid="check-score">
            <strong>{{ r.correct }}</strong> of {{ r.total }} correct
            <span class="text-secondary">({{ percent() }}%)</span>
          </p>
          <p class="text-secondary">
            Mastery {{ r.scoreBefore }} → <strong>{{ r.scoreAfter }}</strong> · +{{ r.xpAwarded }}
            XP
            @if (r.skill.knowledgeCheck; as k) {
              · Best check: {{ k.bestPercent }}% ({{ k.completed }}
              {{ k.completed === 1 ? 'check' : 'checks' }})
            }
          </p>
          <p class="text-secondary small">
            Answered on your own, without hints or the reference. Knowledge Checks are a
            self-assessment and are not proctored.
          </p>
        </div>
        <div class="next">
          @if (r.correct < r.total && hasLesson()) {
            <a
              class="btn btn--primary"
              [routerLink]="['/skills', technologyId(), skillId(), 'lesson']"
              >Review the lesson</a
            >
          }
          <a class="btn" [routerLink]="['/skills', technologyId(), skillId(), 'practice']"
            >Learn &amp; Practice</a
          >
          <a
            class="btn"
            [routerLink]="['/skills', technologyId(), skillId(), 'practice']"
            [queryParams]="{ mode: 'check' }"
            >New Knowledge Check</a
          >
        </div>
      </app-panel>

      <ol class="items">
        @for (item of r.items; track $index; let i = $index) {
          <li>
            <app-panel>
              <div class="item-head">
                <h2>Question {{ i + 1 }}</h2>
                @if (item.question; as q) {
                  <app-badge color="blue">{{ difficultyName(q.difficulty) }}</app-badge>
                }
                <app-status-indicator [type]="results[item.response.result].type">{{
                  results[item.response.result].label
                }}</app-status-indicator>
              </div>
              @if (item.question; as q) {
                <app-instruction-blocks [blocks]="q.prompt" />
                @switch (q.format) {
                  @case ('multiple-choice') {
                    @if (q.format === 'multiple-choice') {
                      @if (q.code; as code) {
                        <pre
                          class="code"
                        ><code><app-code-tokens [source]="code.source" [language]="code.language" /></code></pre>
                      }
                      <app-multiple-choice
                        [question]="q"
                        [answer]="item.submitted ?? null"
                        [revealed]="item.response.correctAnswer"
                      />
                    }
                  }
                  @case ('predict-output') {
                    @if (q.format === 'predict-output') {
                      <app-predict-output
                        [question]="q"
                        [answer]="item.submitted ?? null"
                        [revealed]="item.response.correctAnswer"
                      />
                    }
                  }
                  @case ('fill-in-blank') {
                    @if (q.format === 'fill-in-blank') {
                      <app-fill-in-blank
                        [question]="q"
                        [answer]="item.submitted ?? null"
                        [revealed]="item.response.correctAnswer"
                      />
                    }
                  }
                  @case ('sql-query') {
                    @if (item.submitted?.format === 'sql-query') {
                      <p class="label">Your query</p>
                      <pre
                        class="code"
                      ><code><app-code-tokens [source]="submittedQuery(item.submitted)" [language]="'sql'" /></code></pre>
                    }
                    @if (item.response.correctAnswer.format === 'sql-query') {
                      <p class="label">A correct query</p>
                      <pre
                        class="code"
                      ><code><app-code-tokens [source]="item.response.correctAnswer.referenceQuery" [language]="'sql'" /></code></pre>
                    }
                  }
                }
              } @else {
                <p class="text-secondary">This question has since been removed.</p>
              }
              @if (item.response.resultNote) {
                <p class="note">{{ item.response.resultNote }}</p>
              }
              <h3>Explanation</h3>
              <app-instruction-blocks [blocks]="item.response.explanation" />
            </app-panel>
          </li>
        }
      </ol>
    }
  `,
  styles: `
    :host {
      display: grid;
      gap: var(--space-4);
      max-width: 960px;
    }
    .summary p {
      margin: 0 0 var(--space-1);
    }
    .big {
      font-size: var(--font-size-lg);
    }
    .small {
      font-size: var(--font-size-sm);
    }
    .next {
      display: flex;
      flex-wrap: wrap;
      gap: var(--space-2);
      margin-top: var(--space-3);
    }
    .items {
      display: grid;
      gap: var(--space-3);
      margin: 0;
      padding: 0;
      list-style: none;
    }
    .item-head {
      display: flex;
      align-items: center;
      gap: var(--space-2);
      margin-bottom: var(--space-2);
    }
    .item-head h2 {
      margin: 0 auto 0 0;
      font-size: var(--font-size-base);
    }
    .code {
      margin: 0 0 var(--space-3);
      padding: var(--space-3);
      border: 1px solid var(--color-border-divider);
      background: var(--color-surface-muted);
      overflow-x: auto;
    }
    .label {
      margin: 0 0 2px;
      font-weight: var(--font-weight-bold);
    }
    h3 {
      margin: var(--space-3) 0 var(--space-1);
      font-size: var(--font-size-base);
    }
  `,
})
export class CheckReview {
  readonly technologyId = input.required<string>();
  readonly skillId = input.required<string>();
  readonly checkId = input.required<string>();

  private readonly api = inject(PracticeApi);
  private readonly catalog = inject(SkillCatalog);
  protected readonly results = RESULTS;

  protected readonly location = asyncResource(
    () => ({ technologyId: this.technologyId(), skillId: this.skillId() }),
    ({ technologyId, skillId }) => this.catalog.locate(technologyId, skillId),
  );
  protected readonly review = asyncResource(
    () => ({ skillId: this.skillId(), checkId: this.checkId() }),
    ({ skillId, checkId }) => this.api.checkReview(skillId, checkId),
  );
  protected readonly percent = computed(() => {
    const s = this.review.state();
    return s.status === 'ready' && s.value.total > 0
      ? Math.round((s.value.correct / s.value.total) * 100)
      : 0;
  });
  protected readonly hasLesson = computed(() => {
    const s = this.location.state();
    return s.status === 'ready' && !!s.value?.skill.lesson;
  });

  protected difficultyName(tier: number): string {
    return tierLabel(tier);
  }

  protected submittedQuery(answer: { readonly format: string; readonly query?: string }): string {
    return answer.query ?? '';
  }
}
