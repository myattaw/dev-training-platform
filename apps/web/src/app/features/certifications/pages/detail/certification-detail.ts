import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import type {
  CertificationAttemptMode,
  CertificationHistoryResponse,
} from '@pracstack/api-contracts';
import {
  allocateByWeight,
  CERTIFICATION_PROVIDERS,
  type Certification,
} from '@pracstack/content-model';
import { AuthService } from '../../../../core/auth/auth.service';
import { asyncResource, errorMessage } from '../../../../shared/async/async-state';
import { Alert } from '../../../../shared/ui/alert/alert';
import { Badge } from '../../../../shared/ui/badge/badge';
import { LoadingState } from '../../../../shared/ui/loading-state/loading-state';
import { PageHeader } from '../../../../shared/ui/page-header/page-header';
import { Panel } from '../../../../shared/ui/panel/panel';
import { StatusIndicator } from '../../../../shared/ui/status-indicator/status-indicator';
import { formatDate, formatMinutes } from '../../../companies/ui/labels';
import { CertificationsApi } from '../../data-access/certifications-api';
import {
  AVAILABILITY,
  AVAILABILITY_NOTES,
  DEPTH_LABELS,
  LEVEL_LABELS,
  MODE_LABELS,
  objectiveStatus,
  weightLabel,
} from '../../ui/labels';
import { CertificationNotice } from '../../ui/not-affiliated';

const NO_HISTORY: CertificationHistoryResponse = {
  attempts: [],
  objectives: [],
  canPracticeWeakAreas: false,
};

/**
 * One certification: what the exam is, the official syllabus with what
 * PracStack covers of each objective, and (when everything is covered) the
 * practice exams with the learner's history.
 */
@Component({
  selector: 'app-certification-detail',
  imports: [
    RouterLink,
    Alert,
    Badge,
    LoadingState,
    PageHeader,
    Panel,
    StatusIndicator,
    CertificationNotice,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './certification-detail.html',
  styleUrl: './certification-detail.css',
})
export class CertificationDetail {
  /** Route parameter. */
  readonly certificationId = input.required<string>();

  protected readonly auth = inject(AuthService);
  private readonly api = inject(CertificationsApi);
  private readonly router = inject(Router);

  protected readonly providerNames = CERTIFICATION_PROVIDERS;
  protected readonly availability = AVAILABILITY;
  protected readonly availabilityNotes = AVAILABILITY_NOTES;
  protected readonly levels = LEVEL_LABELS;
  protected readonly depths = DEPTH_LABELS;
  protected readonly modes = MODE_LABELS;
  protected readonly objectiveStatus = objectiveStatus;
  protected readonly weightLabel = weightLabel;
  protected readonly formatDate = formatDate;
  protected readonly formatMinutes = formatMinutes;

  protected readonly certification = asyncResource(
    () => this.certificationId(),
    (id) => this.api.certification(id),
  );

  /** The learner's attempts; needs an account (or local mode) and an available certification. */
  protected readonly history = asyncResource(
    () => ({ id: this.certificationId(), ok: this.auth.canUseApi(), v: this.api.version() }),
    (s) => (s.ok ? this.api.history(s.id) : Promise.resolve(NO_HISTORY)),
  );

  protected readonly loadedHistory = computed(() => {
    const s = this.history.state();
    return s.status === 'ready' ? s.value : NO_HISTORY;
  });

  protected readonly breadcrumbs = computed(() => {
    const s = this.certification.state();
    return [
      { label: 'Certifications', link: '/certifications' },
      { label: s.status === 'ready' ? s.value.examCode : 'Certification' },
    ];
  });

  protected readonly starting = signal(false);
  protected readonly startError = signal<string | null>(null);
  protected readonly quizDomain = signal<string>('');

  /** Questions each domain contributes to a full mock exam. */
  protected mockAllocation(c: Certification): ReadonlyMap<string, number> {
    return c.mockExam ? allocateByWeight(c.domains, c.mockExam.questionCount) : new Map();
  }

  /** The learner's result on an objective so far, e.g. "7 of 9". */
  protected resultOf(objectiveId: string): string | undefined {
    const o = this.loadedHistory().objectives.find((x) => x.objectiveId === objectiveId);
    return o ? `${o.correct} of ${o.total}` : undefined;
  }

  protected domainTitle(c: Certification, domainId: string | undefined): string {
    return c.domains.find((d) => d.id === domainId)?.title ?? '';
  }

  protected selectDomain(event: Event): void {
    this.quizDomain.set((event.target as HTMLSelectElement).value);
  }

  protected signIn(): void {
    this.auth.openSignInPage();
  }

  protected async start(c: Certification, mode: CertificationAttemptMode): Promise<void> {
    if (this.starting()) return;
    const domainId = mode === 'domain' ? this.quizDomain() || c.domains[0]?.id : undefined;
    this.starting.set(true);
    this.startError.set(null);
    try {
      const { attempt } = await this.api.start(c.id, mode, crypto.randomUUID(), domainId);
      await this.router.navigate(['/certifications', c.id, 'exams', attempt.id]);
    } catch (err) {
      this.startError.set(errorMessage(err));
      this.history.reload();
    } finally {
      this.starting.set(false);
    }
  }
}
