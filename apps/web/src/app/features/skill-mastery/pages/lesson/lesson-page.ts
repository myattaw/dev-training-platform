import { ChangeDetectionStrategy, Component, computed, effect, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { KNOWLEDGE_CHECK_LENGTH } from '@pracstack/api-contracts';
import { NotFound } from '../../../../core/not-found/not-found';
import { asyncResource } from '../../../../shared/async/async-state';
import { InlineText } from '../../../../shared/content/inline-text/inline-text';
import { Alert } from '../../../../shared/ui/alert/alert';
import { Icon } from '../../../../shared/ui/icon/icon';
import { LoadingState } from '../../../../shared/ui/loading-state/loading-state';
import { PageHeader } from '../../../../shared/ui/page-header/page-header';
import { markLessonOpened } from '../../data-access/lessons-opened';
import { SkillCatalog } from '../../data-access/skill-catalog';
import { LessonView, presentSections } from '../../ui/lesson-view';

/**
 * A skill's lesson, for reading before practice. Public, except
 * lessons a certification uses, which need sign-in (see the route's guard).
 * Ends with the next steps: practice, then a Knowledge Check.
 */
@Component({
  selector: 'app-lesson-page',
  imports: [RouterLink, NotFound, InlineText, Alert, Icon, LoadingState, PageHeader, LessonView],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let state = page.state();
    @if (state.status === 'loading') {
      <app-loading-state label="Loading the lesson…" />
    } @else if (state.status === 'error') {
      <app-alert type="error" heading="This lesson could not be loaded">
        {{ state.error }}
        <button alertAction type="button" class="btn btn--sm" (click)="page.reload()">
          Try again
        </button>
      </app-alert>
    } @else if (!state.value || !state.value.lesson) {
      <app-not-found
        heading="No lesson yet"
        message="This skill does not have a lesson yet. You can still practice it."
        [backLink]="'/skills/' + technologyId() + '/' + skillId()"
        backLabel="Back to the skill"
      />
    } @else {
      @let loc = state.value.location;
      @let lesson = state.value.lesson;
      <app-page-header
        [heading]="'Lesson: ' + loc.skill.name"
        [description]="loc.topic.name"
        [breadcrumbs]="[
          { label: 'Skill Mastery', link: '/skills' },
          { label: loc.technology.name, link: ['/skills', loc.technology.id] },
          { label: loc.skill.name, link: ['/skills', loc.technology.id, loc.skill.id] },
          { label: 'Lesson' },
        ]"
      >
        <a headerActions class="btn btn--primary" [routerLink]="['..', 'practice']"
          >Start practice</a
        >
      </app-page-header>

      <div class="layout">
        <nav class="toc" aria-label="In this lesson">
          <p class="meta text-secondary">
            <app-icon name="clock" [size]="14" /> About {{ lesson.readingMinutes }} min ·
            {{ lesson.versions }}
          </p>
          <ol>
            @for (s of sections(); track s.id) {
              <li>
                <a [routerLink]="[]" [fragment]="'lesson-' + s.id">{{ s.label }}</a>
              </li>
            }
          </ol>
        </nav>

        <article class="lesson">
          <p class="summary"><app-inline-text [text]="lesson.summary" /></p>
          @if (lesson.objectives.length) {
            <section class="objectives" aria-labelledby="objectives-h">
              <h2 id="objectives-h">After this lesson you can</h2>
              <ul>
                @for (o of lesson.objectives; track $index) {
                  <li><app-inline-text [text]="o" /></li>
                }
              </ul>
            </section>
          }
          @if (loc.prerequisites.length) {
            <p class="prereq text-secondary">
              Builds on:
              @for (p of loc.prerequisites; track p.id; let last = $last) {
                <a [routerLink]="['/skills', loc.technology.id, p.id]">{{ p.name }}</a>{{
                  last ? '' : ', '
                }}
              }
            </p>
          }
          <app-lesson-view [lesson]="lesson" />

          <section class="next" aria-labelledby="next-h">
            <h2 id="next-h">Next steps</h2>
            <ol>
              <li>
                <a [routerLink]="['..', 'practice']">Learn &amp; Practice</a>: adaptive questions
                with this lesson beside them, hints and detailed feedback.
              </li>
              <li>
                <a [routerLink]="['..', 'practice']" [queryParams]="{ mode: 'check' }"
                  >Knowledge Check</a
                >: {{ checkLength }} questions on your own, results at the end.
              </li>
            </ol>
          </section>
        </article>
      </div>
    }
  `,
  styles: `
    .layout {
      display: grid;
      grid-template-columns: 220px minmax(0, 820px);
      gap: var(--space-5);
      align-items: start;
    }
    .toc {
      position: sticky;
      top: var(--space-3);
      font-size: var(--font-size-sm);
    }
    .toc ol {
      margin: var(--space-2) 0 0;
      padding-left: var(--space-4);
    }
    .toc li + li {
      margin-top: 4px;
    }
    .meta {
      display: flex;
      align-items: center;
      gap: 4px;
      margin: 0;
    }
    .lesson {
      padding: var(--space-4) var(--space-5);
      border: 1px solid var(--color-border);
      border-radius: var(--radius-sm);
      background: var(--color-surface);
    }
    .summary {
      margin: 0 0 var(--space-3);
      font-size: var(--font-size-md);
    }
    .objectives {
      margin-bottom: var(--space-3);
      padding: var(--space-2) var(--space-3);
      background: var(--color-surface-muted);
    }
    .objectives h2,
    .next h2 {
      margin: 0 0 var(--space-1);
      font-size: var(--font-size-base);
    }
    .objectives ul,
    .next ol {
      margin: 0;
      padding-left: var(--space-5);
    }
    .prereq {
      margin: 0 0 var(--space-4);
    }
    .next {
      margin-top: var(--space-5);
      padding-top: var(--space-4);
      border-top: 1px solid var(--color-border-divider);
    }
    @media (max-width: 899px) {
      .layout {
        grid-template-columns: minmax(0, 1fr);
      }
      .toc {
        position: static;
      }
      .lesson {
        padding: var(--space-3);
      }
    }
  `,
})
export class LessonPage {
  readonly technologyId = input.required<string>();
  readonly skillId = input.required<string>();

  private readonly catalog = inject(SkillCatalog);
  protected readonly checkLength = KNOWLEDGE_CHECK_LENGTH;

  protected readonly page = asyncResource(
    () => ({ technologyId: this.technologyId(), skillId: this.skillId() }),
    async ({ technologyId, skillId }) => {
      const location = await this.catalog.locate(technologyId, skillId);
      if (!location) return undefined;
      return { location, lesson: await this.catalog.lesson(location.skill) };
    },
  );

  constructor() {
    // Remembered so the skill page stops suggesting the lesson before practice.
    effect(() => {
      const state = this.page.state();
      if (state.status === 'ready' && state.value?.lesson) markLessonOpened(this.skillId());
    });
  }

  protected readonly sections = computed(() => {
    const state = this.page.state();
    const lesson = state.status === 'ready' ? state.value?.lesson : undefined;
    return lesson ? presentSections(lesson) : [];
  });
}
