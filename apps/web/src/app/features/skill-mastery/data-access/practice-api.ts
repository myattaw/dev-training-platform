import { inject, Injectable, signal } from '@angular/core';
import type {
  AnswerRequest,
  AnswerResponse,
  CheckAnswerResponse,
  CheckReviewResponse,
  PracticeMode,
  HintResponse,
  HistoryResponse,
  NextQuestionResponse,
  ProgressResponse,
  RunSqlResponse,
} from '@pracstack/api-contracts';
import { ApiClient } from '../../../core/api/api-client';
import { AuthService } from '../../../core/auth/auth.service';
import { SessionService } from '../../../core/session/session.service';

/**
 * Typed access to the Skill Mastery API. All scoring happens on the server;
 * this service only sends answers and displays what comes back.
 */
@Injectable({ providedIn: 'root' })
export class PracticeApi {
  private readonly api = inject(ApiClient);
  private readonly session = inject(SessionService);
  private readonly auth = inject(AuthService);

  /** Bumped after every answer, so progress views can refresh. */
  readonly progressVersion = signal(0);

  /** Signed out: no progress yet (the catalog still shows). */
  progress(technologyId: string): Promise<ProgressResponse> {
    if (!this.auth.canUseApi())
      return Promise.resolve({ technologyId, skills: [], sqlComingSoon: [] });
    return this.api.get('/skill-mastery/progress', { technologyId });
  }

  history(skillId: string): Promise<HistoryResponse> {
    if (!this.auth.canUseApi())
      return Promise.resolve({
        skill: { skillId, score: 0, tier: 1, mastered: false, attempts: 0 },
        attempts: [],
      });
    return this.api.get(`/skill-mastery/skills/${encodeURIComponent(skillId)}/history`);
  }

  /** `check` serves a Knowledge Check question; `checkId` continues a check. */
  next(
    skillId: string,
    options: { readonly mode?: PracticeMode; readonly checkId?: string } = {},
  ): Promise<NextQuestionResponse> {
    return this.api.post('/skill-mastery/practice/next', {
      skillId,
      ...(options.mode === 'check' ? { mode: 'check' } : {}),
      ...(options.mode === 'check' && options.checkId ? { checkId: options.checkId } : {}),
    });
  }

  /** The review of a completed Knowledge Check. */
  checkReview(skillId: string, checkId: string): Promise<CheckReviewResponse> {
    return this.api.get(`/skill-mastery/checks/${encodeURIComponent(checkId)}`, { skillId });
  }

  /** Runs a query on the sample data of the current SQL question. Not graded. */
  runSql(token: string, query: string): Promise<RunSqlResponse> {
    return this.api.post('/skill-mastery/practice/run-sql', { token, query });
  }

  hint(token: string): Promise<HintResponse> {
    return this.api.post('/skill-mastery/practice/hint', { token });
  }

  /** A result in practice; in a Knowledge Check, only the check's progress. */
  async answer(request: AnswerRequest): Promise<AnswerResponse | CheckAnswerResponse> {
    const response = await this.api.post<AnswerResponse | CheckAnswerResponse>(
      '/skill-mastery/practice/answer',
      request,
    );
    this.progressVersion.update((n) => n + 1);
    this.session.refresh();
    return response;
  }
}
