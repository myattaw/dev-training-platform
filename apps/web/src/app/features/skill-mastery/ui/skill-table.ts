import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { SkillProgress } from '@pracstack/api-contracts';
import type { CatalogSkill } from '@pracstack/content-model';
import { InlineText } from '../../../shared/content/inline-text/inline-text';
import { MasteryMeter } from './mastery-meter';
import { SkillStatus } from './skill-status';

export interface SkillRow {
  readonly skill: CatalogSkill;
  readonly progress: SkillProgress | undefined;
  /** The learner's difficulty tier, once they have practiced. */
  readonly tierName: string | undefined;
  readonly buildsOn: readonly { readonly id: string; readonly name: string }[];
}

/**
 * Skills of one topic with the learner's mastery, status, and Practice or
 * Continue. Links are relative to the technology page.
 */
@Component({
  selector: 'app-skill-table',
  imports: [RouterLink, InlineText, MasteryMeter, SkillStatus],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="table-scroll">
      <table class="table" [attr.aria-labelledby]="labelledBy()">
        <thead>
          <tr>
            <th scope="col">Skill</th>
            <th scope="col" class="score-col">Mastery</th>
            <th scope="col" class="status-col">Status</th>
            <th scope="col" class="action-col"><span class="sr-only">Actions</span></th>
          </tr>
        </thead>
        <tbody>
          @for (row of rows(); track row.skill.id) {
            <tr>
              <td class="name">
                <a [routerLink]="[row.skill.id]">{{ row.skill.name }}</a>
                <span class="skill-description text-secondary">
                  <app-inline-text [text]="row.skill.description" />
                </span>
                <span class="skill-meta text-secondary">
                  {{ row.skill.questionCount }} questions
                  @if (row.buildsOn.length > 0) {
                    · Builds on
                    @for (pre of row.buildsOn; track pre.id; let last = $last) {
                      <a [routerLink]="[pre.id]">{{ pre.name }}</a>{{ last ? '' : ', ' }}
                    }
                  }
                </span>
              </td>
              <td class="score-col">
                <app-mastery-meter
                  [score]="row.progress?.score ?? 0"
                  [label]="row.skill.name + ' mastery'"
                />
              </td>
              <td>
                <app-skill-status [progress]="row.progress" />
                @if (row.tierName && !row.progress?.mastered) {
                  <span class="tier-name text-secondary">{{ row.tierName }}</span>
                }
              </td>
              <td class="action">
                <div class="actions">
                  @if (row.skill.lesson; as lesson) {
                    <a
                      class="btn btn--sm btn--link lesson-link"
                      [routerLink]="[row.skill.id, 'lesson']"
                      [title]="'Lesson, about ' + lesson.readingMinutes + ' min'"
                    >
                      Lesson <span class="sr-only">{{ row.skill.name }}</span>
                    </a>
                  }
                  <a
                    class="btn btn--sm"
                    [class.btn--primary]="row.skill.id === highlight()"
                    [routerLink]="[row.skill.id, 'practice']"
                  >
                    {{ row.progress?.attempts ? 'Continue' : 'Practice' }}
                    <span class="sr-only">{{ row.skill.name }}</span>
                  </a>
                </div>
              </td>
            </tr>
          }
        </tbody>
      </table>
    </div>
  `,
  styles: `
    :host {
      display: block;
      min-width: 0;
    }
    /* Contains the header's screen-reader-only label, which would otherwise widen the page. */
    .table-scroll {
      position: relative;
    }
    .name {
      min-width: 240px;
    }
    .name a {
      font-weight: var(--font-weight-bold);
    }
    .skill-description {
      display: block;
      font-size: var(--font-size-sm);
    }
    .skill-meta,
    .tier-name {
      display: block;
      font-size: var(--font-size-xs);
    }
    .score-col {
      width: 220px;
    }
    @media (min-width: 800px) {
      .table {
        table-layout: fixed;
      }
      .status-col {
        width: 170px;
      }
      .action-col {
        width: 190px;
      }
    }
    .action {
      white-space: nowrap;
    }
    /* Lesson link and button centered on one line, the button a fixed width so the
       links line up from row to row whatever the button says. */
    .actions {
      display: flex;
      align-items: center;
      justify-content: flex-end;
      gap: var(--space-3);
    }
    .actions .btn:not(.btn--link) {
      min-width: 92px;
    }
  `,
})
export class SkillTable {
  readonly rows = input.required<readonly SkillRow[]>();
  readonly labelledBy = input.required<string>();
  /** A skill whose action is the primary one (the recommended next). */
  readonly highlight = input<string | undefined>(undefined);
}
