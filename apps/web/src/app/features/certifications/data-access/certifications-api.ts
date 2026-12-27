import { inject, Injectable, signal } from '@angular/core';
import type {
  CertificationAttemptMode,
  CertificationAttemptResponse,
  CertificationHistoryResponse,
  CertificationProgressResponse,
  SaveExamAnswerRequest,
  SaveExamAnswerResponse,
} from '@pracstack/api-contracts';
import type { Certification, CertificationsFile } from '@pracstack/content-model';
import { ApiClient } from '../../../core/api/api-client';
import { ContentRepository } from '../../../core/content/content-repository';

const seg = encodeURIComponent;

/**
 * Certification paths (public content) and practice exams (the API). The
 * server draws the questions, keeps the clock and grades; this only shows it.
 */
@Injectable({ providedIn: 'root' })
export class CertificationsApi {
  private readonly api = inject(ApiClient);
  private readonly content = inject(ContentRepository);

  /** Bumped after an attempt starts or is submitted, so lists refresh. */
  readonly version = signal(0);

  catalog(): Promise<CertificationsFile> {
    return this.content.certifications();
  }

  certification(id: string): Promise<Certification> {
    return this.content.certification(id);
  }

  progress(): Promise<CertificationProgressResponse> {
    return this.api.get('/certifications/progress');
  }

  history(certificationId: string): Promise<CertificationHistoryResponse> {
    return this.api.get(`/certifications/${seg(certificationId)}/attempts`);
  }

  /** `clientRequestId` makes a retried request return the same attempt. */
  async start(
    certificationId: string,
    mode: CertificationAttemptMode,
    clientRequestId: string,
    domainId?: string,
  ): Promise<CertificationAttemptResponse> {
    const response = await this.api.post<CertificationAttemptResponse>(
      `/certifications/${seg(certificationId)}/attempts`,
      { mode, clientRequestId, ...(domainId ? { domainId } : {}) },
    );
    this.version.update((n) => n + 1);
    return response;
  }

  attempt(id: string): Promise<CertificationAttemptResponse> {
    return this.api.get(`/certification-attempts/${seg(id)}`);
  }

  saveAnswer(id: string, answer: SaveExamAnswerRequest): Promise<SaveExamAnswerResponse> {
    return this.api.put(`/certification-attempts/${seg(id)}/answers`, answer);
  }

  async submit(id: string): Promise<CertificationAttemptResponse> {
    const response = await this.api.post<CertificationAttemptResponse>(
      `/certification-attempts/${seg(id)}/submit`,
      {},
    );
    this.version.update((n) => n + 1);
    return response;
  }
}
