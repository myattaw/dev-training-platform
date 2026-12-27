import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { CertificationProgressResponse } from '@pracstack/api-contracts';
import {
  CERTIFICATION_PROVIDERS,
  type CertificationProvider,
  type CertificationSummary,
} from '@pracstack/content-model';
import { AuthService } from '../../../../core/auth/auth.service';
import { asyncResource } from '../../../../shared/async/async-state';
import { Alert } from '../../../../shared/ui/alert/alert';
import { Badge } from '../../../../shared/ui/badge/badge';
import { LoadingState } from '../../../../shared/ui/loading-state/loading-state';
import { PageHeader } from '../../../../shared/ui/page-header/page-header';
import { Panel } from '../../../../shared/ui/panel/panel';
import { formatDate } from '../../../companies/ui/labels';
import { CertificationsApi } from '../../data-access/certifications-api';
import { AVAILABILITY, LEVEL_LABELS } from '../../ui/labels';
import { CertificationNotice } from '../../ui/not-affiliated';

type Progress = CertificationProgressResponse['certifications'][number];

/**
 * The certification catalog. Every row says whether the exam is still
 * offered, what PracStack has for it, and how much of the official syllabus
 * is covered (computed by the content build, not typed in).
 */
@Component({
  selector: 'app-certification-catalog',
  imports: [RouterLink, Alert, Badge, LoadingState, PageHeader, Panel, CertificationNotice],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-page-header
      heading="Certifications"
      description="Study for a certification from its official objectives: a lesson and practice questions for each one, timed practice exams weighted like the real exam, and results that show what to study next."
    />

    <app-panel
      heading="Certifications"
      headingId="certs-heading"
      [counter]="count()"
      [flush]="true"
    >
      @let state = catalog.state();
      @if (state.status === 'loading') {
        <app-loading-state label="Loading certifications…" />
      } @else if (state.status === 'error') {
        <div class="state">
          <app-alert type="error" heading="Certifications could not be loaded">
            {{ state.error }}
            <button alertAction type="button" class="btn btn--sm" (click)="catalog.reload()">
              Try again
            </button>
          </app-alert>
        </div>
      } @else {
        <div class="filters" role="group" aria-label="Filter by provider">
          <button
            type="button"
            class="filter"
            [class.selected]="provider() === undefined"
            [attr.aria-pressed]="provider() === undefined"
            (click)="provider.set(undefined)"
          >
            All providers
          </button>
          @for (p of providers(); track p) {
            <button
              type="button"
              class="filter"
              [class.selected]="provider() === p"
              [attr.aria-pressed]="provider() === p"
              (click)="provider.set(p)"
            >
              {{ providerNames[p] }}
            </button>
          }
        </div>
        <div class="table-scroll">
          <table class="table" aria-labelledby="certs-heading">
            <thead>
              <tr>
                <th scope="col">Certification</th>
                <th scope="col">Level</th>
                <th scope="col">Exam</th>
                <th scope="col">PracStack</th>
                <th scope="col" class="num">Objectives covered</th>
                <th scope="col" class="num">Your practice exams</th>
              </tr>
            </thead>
            <tbody>
              @for (c of shown(); track c.id) {
                @let a = availability[c.availability];
                <tr>
                  <td class="name">
                    <a [routerLink]="[c.id]">{{ c.title }}</a>
                    <span class="code">{{ c.examCode }}</span>
                    <p class="text-secondary summary">{{ c.summary }}</p>
                  </td>
                  <td>{{ levels[c.level] }}</td>
                  <td>
                    @if (c.examStatus === 'retired') {
                      <app-badge color="red">Retired</app-badge>
                      @if (c.retiresAt) {
                        <span class="sub text-secondary">{{ formatDate(c.retiresAt) }}</span>
                      }
                    } @else {
                      <app-badge color="green">Active</app-badge>
                      <span class="sub text-secondary">checked {{ formatDate(c.checkedAt) }}</span>
                    }
                  </td>
                  <td>
                    <app-badge [color]="a.color">{{ a.label }}</app-badge>
                  </td>
                  <td class="num">
                    @if (c.availability === 'not-offered') {
                      <span class="text-secondary">—</span>
                    } @else {
                      {{ c.coveredCount }} of {{ c.objectiveCount }}
                    }
                  </td>
                  <td class="num">
                    @if (progressOf(c.id); as p) {
                      @if (p.bestMockPercent !== undefined) {
                        {{ p.mockExams }} taken, best {{ p.bestMockPercent }}%
                      } @else {
                        {{ p.attempts }} {{ p.attempts === 1 ? 'quiz' : 'quizzes' }}
                      }
                      @if (p.activeAttemptId) {
                        <a class="sub" [routerLink]="[c.id, 'exams', p.activeAttemptId]"
                          >Resume open exam</a
                        >
                      }
                    } @else {
                      <span class="text-secondary">—</span>
                    }
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      }
    </app-panel>

    <app-certification-notice />
  `,
  styles: `
    .state {
      padding: var(--space-4);
    }
    .filters {
      display: flex;
      flex-wrap: wrap;
      gap: var(--space-2);
      padding: var(--space-3) var(--space-4);
      border-bottom: 1px solid var(--color-border);
    }
    .filter {
      padding: 2px var(--space-3);
      border: 1px solid var(--color-border);
      border-radius: var(--radius-sm);
      background: var(--color-surface);
      color: var(--color-text);
      font: inherit;
      font-size: var(--font-size-sm);
      cursor: pointer;
    }
    .filter:hover {
      background: var(--color-surface-hover);
    }
    .filter.selected {
      border-color: var(--color-primary);
      background: var(--color-surface-selected);
      font-weight: var(--font-weight-bold);
    }
    .name a {
      font-weight: var(--font-weight-bold);
    }
    .code {
      margin-left: var(--space-2);
      color: var(--color-text-secondary);
      font-family: var(--font-mono);
      font-size: var(--font-size-sm);
    }
    .summary {
      max-width: 62ch;
      margin: var(--space-1) 0 0;
      font-size: var(--font-size-sm);
    }
    .sub {
      display: block;
      margin-top: 2px;
      font-size: var(--font-size-sm);
      white-space: nowrap;
    }
    .num {
      text-align: right;
      white-space: nowrap;
      font-variant-numeric: tabular-nums;
    }
    @media (max-width: 799px) {
      th:nth-child(2),
      td:nth-child(2),
      th:nth-child(6),
      td:nth-child(6) {
        display: none;
      }
    }
  `,
})
export class CertificationCatalog {
  private readonly api = inject(CertificationsApi);
  private readonly auth = inject(AuthService);

  protected readonly providerNames = CERTIFICATION_PROVIDERS;
  protected readonly availability = AVAILABILITY;
  protected readonly levels = LEVEL_LABELS;
  protected readonly formatDate = formatDate;

  protected readonly provider = signal<CertificationProvider | undefined>(undefined);

  protected readonly catalog = asyncResource(
    () => 0,
    async () => (await this.api.catalog()).certifications,
  );
  /** Results need an account (or local mode); signed-out visitors see the catalog only. */
  private readonly progress = asyncResource(
    () => ({ ok: this.auth.canUseApi(), v: this.api.version() }),
    (s) =>
      s.ok ? this.api.progress() : Promise.resolve({ certifications: [] as readonly Progress[] }),
  );

  private readonly all = computed<readonly CertificationSummary[]>(() => {
    const s = this.catalog.state();
    return s.status === 'ready' ? s.value : [];
  });
  protected readonly providers = computed(() => [...new Set(this.all().map((c) => c.provider))]);
  protected readonly shown = computed(() => {
    const provider = this.provider();
    return provider ? this.all().filter((c) => c.provider === provider) : this.all();
  });
  protected readonly count = computed(() =>
    this.catalog.state().status === 'ready' ? this.shown().length : undefined,
  );

  protected progressOf(id: string): Progress | undefined {
    const s = this.progress.state();
    return s.status === 'ready'
      ? s.value.certifications.find((p) => p.certificationId === id)
      : undefined;
  }
}
