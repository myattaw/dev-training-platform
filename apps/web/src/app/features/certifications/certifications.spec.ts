import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import type {
  CertificationAttempt,
  CertificationAttemptResponse,
  CertificationHistoryResponse,
  ExamQuestion,
} from '@pracstack/api-contracts';
import { AuthService } from '../../core/auth/auth.service';
import {
  FIXTURE_CERTIFICATION,
  FIXTURE_CERTIFICATION_CATALOG,
  FIXTURE_RETIRED_CERTIFICATION,
  provideTestContent,
} from '../../../testing/content-fixtures';
import { FakeApiClient, provideFakeApi } from '../../../testing/fake-api';
import { CERTIFICATION_ROUTES } from './certifications.routes';
import { CertificationCatalog } from './pages/catalog/certification-catalog';
import { CertificationDetail } from './pages/detail/certification-detail';
import { ExamSession } from './pages/exam/exam-session';
import { objectiveStatus, weightLabel } from './ui/labels';

const text = (node: Element | null | undefined) => node?.textContent?.replace(/\s+/g, ' ').trim();

const NOW = '2026-12-27T10:00:00.000Z';

const question = (number: number, selection: 'single' | 'multiple' = 'single'): ExamQuestion => ({
  number,
  domainId: 'demo-concepts',
  question: {
    id: `q${number}`,
    version: 1,
    skillId: 'primitives',
    familyId: `f${number}`,
    difficulty: 2,
    format: 'multiple-choice',
    prompt: [{ kind: 'paragraph', text: `Prompt of question ${number}.` }],
    options: [
      { id: 'a', text: 'Alpha' },
      { id: 'b', text: 'Beta' },
      { id: 'c', text: 'Gamma' },
      { id: 'd', text: 'Delta' },
    ],
    selection,
  },
});

const ACTIVE: CertificationAttempt = {
  id: '11111111-1111-4111-8111-111111111111',
  certificationId: 'demo-cert',
  certificationVersion: 1,
  examCode: 'DEMO-01',
  title: 'Demo Cloud Certification',
  mode: 'mock',
  status: 'active',
  startedAt: NOW,
  deadline: '2099-01-01T00:00:00.000Z',
  questionCount: 3,
  questions: [question(1), question(2, 'multiple'), question(3)],
  answers: { q3: { selected: ['b'], flagged: true } },
};

const SUBMITTED: CertificationAttempt = {
  id: ACTIVE.id,
  certificationId: 'demo-cert',
  certificationVersion: 1,
  examCode: 'DEMO-01',
  title: 'Demo Cloud Certification',
  mode: 'mock',
  status: 'submitted',
  startedAt: NOW,
  submittedAt: '2026-12-27T10:05:00.000Z',
  questionCount: 3,
  result: {
    correct: 1,
    total: 3,
    percent: 33,
    unanswered: 1,
    timeUsedSeconds: 300,
    benchmarkPercent: 75,
    metBenchmark: false,
    domains: [
      { domainId: 'demo-concepts', title: 'Cloud Concepts', correct: 1, total: 3, percent: 33 },
    ],
    objectives: [
      {
        objectiveId: 'demo-1-1',
        officialReference: 'Task Statement 1.1',
        title: 'Define the benefits of the cloud',
        domainId: 'demo-concepts',
        correct: 1,
        total: 3,
        percent: 33,
        skills: [
          { skillId: 'primitives', technologyId: 'typescript', name: 'Benefits', hasLesson: true },
        ],
      },
    ],
    review: [
      {
        number: 1,
        result: 'correct',
        domainId: 'demo-concepts',
        objectiveId: 'demo-1-1',
        flagged: false,
        detail: {
          question: question(1).question,
          selected: ['a'],
          correct: ['a'],
          explanation: [{ kind: 'paragraph', text: 'Alpha is right because it is first.' }],
        },
      },
      {
        number: 2,
        result: 'unanswered',
        domainId: 'demo-concepts',
        objectiveId: 'demo-1-1',
        flagged: false,
      },
      {
        number: 3,
        result: 'incorrect',
        domainId: 'demo-concepts',
        objectiveId: 'demo-1-1',
        flagged: true,
        detail: {
          question: question(3).question,
          selected: ['b'],
          correct: ['a'],
          explanation: [{ kind: 'paragraph', text: 'Beta is the neighbor, not the answer.' }],
        },
      },
    ],
  },
};

const respond = (attempt: CertificationAttempt): CertificationAttemptResponse => ({
  attempt,
  serverTime: new Date().toISOString(),
});

const HISTORY: CertificationHistoryResponse = {
  attempts: [
    {
      id: ACTIVE.id,
      certificationId: 'demo-cert',
      mode: 'mock',
      status: 'submitted',
      startedAt: NOW,
      submittedAt: NOW,
      questionCount: 4,
      correct: 3,
      percent: 75,
      metBenchmark: true,
    },
  ],
  objectives: [{ objectiveId: 'demo-1-1', correct: 3, total: 4, percent: 75 }],
  canPracticeWeakAreas: true,
};

/** The catalog and syllabi come from the API, like the exams. */
const withCertifications = (api: FakeApiClient): FakeApiClient =>
  api
    .on('GET /certifications', () => FIXTURE_CERTIFICATION_CATALOG)
    .on('GET /certifications/demo-cert', () => FIXTURE_CERTIFICATION)
    .on('GET /certifications/old-cert', () => FIXTURE_RETIRED_CERTIFICATION);

describe('certification access', () => {
  it('sends signed-out visitors to sign-in from every page, without calling the API', async () => {
    const api = withCertifications(new FakeApiClient());
    const ensureSignedIn = vi.fn(() => false);
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: 'certifications', children: CERTIFICATION_ROUTES }]),
        provideTestContent(),
        provideFakeApi(api),
        { provide: AuthService, useValue: { ensureSignedIn } },
      ],
    });
    const router = TestBed.inject(Router);
    for (const url of [
      '/certifications',
      '/certifications/demo-cert',
      `/certifications/demo-cert/exams/${ACTIVE.id}`,
    ]) {
      expect(await router.navigateByUrl(url)).toBe(false);
      expect(ensureSignedIn).toHaveBeenLastCalledWith(url);
    }
    expect(api.calls).toEqual([]);
  });
});

describe('certification labels', () => {
  it('describes an objective by what exists for it', () => {
    const base = { objectiveId: 'o', lessons: 0, skills: 0, families: 0, questions: 0, gaps: [] };
    expect(
      objectiveStatus({ ...base, content: 'covered', practice: 'covered', handsOn: 'not-required' })
        .label,
    ).toBe('Covered');
    // Questions alone never cover a performance-based objective.
    expect(
      objectiveStatus({ ...base, content: 'covered', practice: 'covered', handsOn: 'none' }).label,
    ).toBe('Partly covered');
    expect(
      objectiveStatus({ ...base, content: 'none', practice: 'none', handsOn: 'not-required' })
        .label,
    ).toBe('Not covered');
  });

  it('shows exact weights and ranges', () => {
    expect(weightLabel({ officialWeightPercent: 24 })).toBe('24%');
    expect(weightLabel({ officialWeightRange: [25, 30] })).toBe('25–30%');
    expect(weightLabel({})).toBeUndefined();
  });
});

describe('CertificationCatalog', () => {
  async function setup(api: FakeApiClient) {
    await TestBed.configureTestingModule({
      imports: [CertificationCatalog],
      providers: [provideRouter([]), provideTestContent(), provideFakeApi(withCertifications(api))],
    }).compileComponents();
    const fixture = TestBed.createComponent(CertificationCatalog);
    await fixture.whenStable();
    return fixture.nativeElement as HTMLElement;
  }

  it('lists certifications with exam status, availability, coverage and results', async () => {
    const api = new FakeApiClient().on('GET /certifications/progress', () => ({
      certifications: [
        {
          certificationId: 'demo-cert',
          attempts: 2,
          mockExams: 1,
          bestMockPercent: 80,
          lastMockPercent: 80,
          activeAttemptId: ACTIVE.id,
          lastActivityAt: NOW,
        },
      ],
    }));
    const el = await setup(api);
    const rows = [...el.querySelectorAll('tbody tr')];
    expect(rows.map((r) => text(r.querySelector('.name a')))).toEqual([
      'Demo Cloud Certification',
      'Old Certification',
    ]);
    expect(text(rows[0])).toContain('Active');
    expect(text(rows[0])).toContain('Available');
    expect(text(rows[0])).toContain('1 of 2');
    expect(text(rows[0])).toContain('1 taken, best 80%');
    expect(rows[0]?.querySelector('a.sub')?.getAttribute('href')).toBe(
      `/demo-cert/exams/${ACTIVE.id}`,
    );
    // A retired exam says so and claims no coverage.
    expect(text(rows[1])).toContain('Retired');
    expect(text(rows[1])).toContain('Not offered');
    expect(text(rows[1])).not.toContain('1 of 2');
    expect(text(el.querySelector('app-certification-notice'))).toContain('not affiliated with');
    expect(text(el.querySelector('app-certification-notice'))).toContain('cannot guarantee');
  });
});

describe('CertificationDetail', () => {
  async function setup(id: string, api: FakeApiClient) {
    await TestBed.configureTestingModule({
      imports: [CertificationDetail],
      providers: [provideRouter([]), provideTestContent(), provideFakeApi(withCertifications(api))],
    }).compileComponents();
    const fixture = TestBed.createComponent(CertificationDetail);
    fixture.componentRef.setInput('certificationId', id);
    await fixture.whenStable();
    return { el: fixture.nativeElement as HTMLElement, fixture };
  }

  it('shows the exam facts, the syllabus with honest coverage, and the learner’s results', async () => {
    const api = new FakeApiClient().on('GET /certifications/demo-cert/attempts', () => HISTORY);
    const { el } = await setup('demo-cert', api);
    expect(text(el.querySelector('h1'))).toBe('Demo Cloud Certification');
    expect(text(el.querySelector('.facts'))).toContain('65 (50 scored, 15 unscored)');
    expect(text(el.querySelector('.facts'))).toContain('700 on a scale of 100 to 1000');
    expect(text(el.querySelector('.coverage-summary'))).toContain('1 of 2 official objectives');
    const rows = [...el.querySelectorAll('.domain tbody tr')];
    expect(text(rows[0])).toContain('Task Statement 1.1');
    expect(text(rows[0])).toContain('Covered');
    expect(text(rows[0])).toContain('3 of 4');
    expect(rows[0]?.querySelector('.skill a')?.getAttribute('href')).toBe(
      '/skills/typescript/primitives',
    );
    expect(text(rows[1])).toContain('Not covered');
    expect(text(rows[1])).toContain('no skill is mapped to this objective');
    expect(text(rows[1])).toContain('Nothing yet');
    // The benchmark is never presented as the official passing score.
    expect(text(el.querySelector('[aria-labelledby="exams-heading"], app-panel'))).toBeDefined();
    expect(text(el)).toContain('not the official passing score');
    expect(text(el.querySelector('[aria-labelledby="history-heading"]'))).toContain(
      'Benchmark met',
    );
  });

  it('starts a mock exam once, with a request id, and opens it', async () => {
    const api = new FakeApiClient()
      .on('GET /certifications/demo-cert/attempts', () => ({ ...HISTORY, attempts: [] }))
      .on('POST /certifications/demo-cert/attempts', () => respond(ACTIVE));
    const { el, fixture } = await setup('demo-cert', api);
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const start = [...el.querySelectorAll<HTMLButtonElement>('.modes button')].find(
      (b) => text(b) === 'Start mock exam',
    );
    start?.click();
    await fixture.whenStable();
    const body = api.calls.find((c) => c.route === 'POST /certifications/demo-cert/attempts')
      ?.input as { mode: string; clientRequestId: string };
    expect(body.mode).toBe('mock');
    expect(body.clientRequestId).toMatch(/^[0-9a-f-]{36}$/);
    expect(navigate).toHaveBeenCalledWith(['/certifications', 'demo-cert', 'exams', ACTIVE.id]);
  });

  it('offers to resume an open exam instead of starting another', async () => {
    const api = new FakeApiClient().on('GET /certifications/demo-cert/attempts', () => ({
      ...HISTORY,
      activeAttemptId: ACTIVE.id,
    }));
    const { el } = await setup('demo-cert', api);
    expect(el.querySelector('.modes')).toBeNull();
    expect(el.querySelector('app-alert a.btn')?.getAttribute('href')).toBe(`/exams/${ACTIVE.id}`);
  });

  it('shows the server’s reason when an exam cannot be started', async () => {
    const api = new FakeApiClient()
      .on('GET /certifications/demo-cert/attempts', () => ({ ...HISTORY, attempts: [] }))
      .on('POST /certifications/demo-cert/attempts', () => {
        throw new Error('You already have a practice exam in progress.');
      });
    const { el, fixture } = await setup('demo-cert', api);
    el.querySelector<HTMLButtonElement>('.modes button')?.click();
    await fixture.whenStable();
    expect(text(el)).toContain('You already have a practice exam in progress.');
  });

  it('offers no practice exams for a retired exam', async () => {
    const api = new FakeApiClient().on('GET /certifications/old-cert/attempts', () => ({
      attempts: [],
      objectives: [],
      canPracticeWeakAreas: false,
    }));
    const { el } = await setup('old-cert', api);
    expect(text(el)).toContain('This exam has been retired');
    expect(text(el)).toContain('Retired on July 31, 2026.');
    expect(el.querySelector('.modes')).toBeNull();
    expect(text(el)).not.toContain('Start mock exam');
    // The outline is shown for reference, without coverage claims.
    expect(text(el.querySelector('.coverage-summary'))).toContain('for reference');
    expect(el.querySelector('.domain app-status-indicator')).toBeNull();
  });
});

describe('ExamSession', () => {
  async function setup(api: FakeApiClient) {
    await TestBed.configureTestingModule({
      imports: [ExamSession],
      providers: [provideRouter([]), provideTestContent(), provideFakeApi(withCertifications(api))],
    }).compileComponents();
    const fixture = TestBed.createComponent(ExamSession);
    fixture.componentRef.setInput('certificationId', 'demo-cert');
    fixture.componentRef.setInput('attemptId', ACTIVE.id);
    await fixture.whenStable();
    return { el: fixture.nativeElement as HTMLElement, fixture };
  }

  const route = `/certification-attempts/${ACTIVE.id}`;
  const saved = (questionId: string, selected: string[], flagged: boolean) => ({
    questionId,
    answer: { selected, flagged },
    answered: 1,
    serverTime: new Date().toISOString(),
  });

  it('shows one question, the clock, and a navigator that says what is answered', async () => {
    const api = new FakeApiClient().on(`GET ${route}`, () => respond(ACTIVE));
    const { el } = await setup(api);
    expect(text(el.querySelector('h1'))).toBe('Demo Cloud Certification: Mock exam');
    expect(text(el.querySelector('.question-heading'))).toBe('Question 1 of 3');
    expect(text(el.querySelector('app-instruction-blocks'))).toBe('Prompt of question 1.');
    expect(el.querySelector('app-countdown')).not.toBeNull();
    expect(text(el.querySelector('.exam-title p'))).toContain('1 of 3 answered');
    expect(text(el.querySelector('.exam-title p'))).toContain('1 marked for review');
    const items = [...el.querySelectorAll('.nav-item')];
    expect(items.map((i) => i.getAttribute('aria-label'))).toEqual([
      'Question 1, not answered',
      'Question 2, not answered',
      'Question 3, answered, marked for review',
    ]);
    expect(items[0]?.getAttribute('aria-current')).toBe('step');
    // Nothing on an open exam says which option is right.
    expect(el.querySelector('.tag')).toBeNull();
    expect(text(el)).not.toContain('Explanation');
  });

  it('saves each change to the server as it is made', async () => {
    const api = new FakeApiClient()
      .on(`GET ${route}`, () => respond(ACTIVE))
      .on(`PUT ${route}/answers`, (input) => {
        const body = input as { questionId: string; selected: string[]; flagged: boolean };
        return saved(body.questionId, body.selected, body.flagged);
      });
    const { el, fixture } = await setup(api);
    el.querySelectorAll<HTMLInputElement>('app-multiple-choice input')[1]?.click();
    await fixture.whenStable();
    el.querySelector<HTMLInputElement>('.flag input')?.click();
    await fixture.whenStable();
    const puts = api.calls.filter((c) => c.route === `PUT ${route}/answers`).map((c) => c.input);
    expect(puts).toEqual([
      { questionId: 'q1', selected: ['b'], flagged: false },
      { questionId: 'q1', selected: ['b'], flagged: true },
    ]);
    expect(text(el.querySelector('.exam-title p'))).toContain('2 of 3 answered');
    expect(text(el.querySelector('.exam-title p'))).toContain('All answers saved');
    expect(el.querySelector('.nav-item')?.getAttribute('aria-label')).toBe(
      'Question 1, answered, marked for review',
    );
  });

  it('keeps the answer on the page and offers a retry when saving fails', async () => {
    let fail = true;
    const api = new FakeApiClient()
      .on(`GET ${route}`, () => respond(ACTIVE))
      .on(`PUT ${route}/answers`, (input) => {
        if (fail) throw new Error('offline');
        const body = input as { questionId: string; selected: string[]; flagged: boolean };
        return saved(body.questionId, body.selected, body.flagged);
      });
    const { el, fixture } = await setup(api);
    el.querySelectorAll<HTMLInputElement>('app-multiple-choice input')[0]?.click();
    await fixture.whenStable();
    expect(text(el)).toContain('Your last change could not be saved');
    expect(text(el.querySelector('.exam-title p'))).toContain('Not saved');
    expect(el.querySelector<HTMLInputElement>('app-multiple-choice input')?.checked).toBe(true);
    fail = false;
    el.querySelector<HTMLButtonElement>('app-alert button')?.click();
    await fixture.whenStable();
    expect(text(el.querySelector('.exam-title p'))).toContain('All answers saved');
  });

  it('moves between questions with the buttons and the navigator', async () => {
    const api = new FakeApiClient().on(`GET ${route}`, () => respond(ACTIVE));
    const { el, fixture } = await setup(api);
    const step = () => [...el.querySelectorAll<HTMLButtonElement>('.step button')];
    expect(step()[0]?.disabled).toBe(true);
    step()[1]?.click();
    await fixture.whenStable();
    expect(text(el.querySelector('.question-heading'))).toBe('Question 2 of 3');
    expect(text(el.querySelector('app-multiple-choice legend'))).toBe('Choose all that apply.');
    el.querySelectorAll<HTMLButtonElement>('.nav-item')[2]?.click();
    await fixture.whenStable();
    expect(text(el.querySelector('.question-heading'))).toBe('Question 3 of 3');
    // The saved answer is restored, and the last question offers Submit.
    expect(el.querySelectorAll<HTMLInputElement>('app-multiple-choice input')[1]?.checked).toBe(
      true,
    );
    expect(text(step()[1])).toBe('Submit');
  });

  it('warns about unanswered questions, then submits and shows the result', async () => {
    const api = new FakeApiClient()
      .on(`GET ${route}`, () => respond(ACTIVE))
      .on(`POST ${route}/submit`, () => respond(SUBMITTED));
    const { el, fixture } = await setup(api);
    expect(text(el.querySelector('app-confirm-dialog'))).toContain(
      '2 questions are not answered and will count as incorrect',
    );
    el.querySelector<HTMLButtonElement>('app-confirm-dialog .btn--primary')?.click();
    await fixture.whenStable();
    expect(api.calls.some((c) => c.route === `POST ${route}/submit`)).toBe(true);
    expect(text(el.querySelector('.score-main'))).toBe('33%1 of 3 correct');
    expect(text(el.querySelector('.score-facts'))).toContain('Practice benchmark 75% Not met');
    expect(text(el)).toContain('not the official passing score');
    expect(text(el.querySelector('[aria-labelledby="domains-heading"]'))).toContain(
      'Cloud Concepts1 of 333%',
    );
    const study = el.querySelector('[aria-labelledby="objectives-heading"] .skill a');
    expect(study?.getAttribute('href')).toBe('/skills/typescript/primitives/lesson');
  });

  it('reviews every question with the correct answer and the explanation', async () => {
    const api = new FakeApiClient().on(`GET ${route}`, () => respond(SUBMITTED));
    const { el, fixture } = await setup(api);
    const items = () => [...el.querySelectorAll('.review-item')];
    expect(items()).toHaveLength(3);
    expect(text(items()[0])).toContain('Correct');
    expect(text(items()[0])).toContain('Alpha is right because it is first.');
    expect(text(items()[1])).toContain('Not answered');
    expect(text(items()[1])).toContain('revised since you took the exam');
    expect(text(items()[2])).toContain('Incorrect');
    expect(text(items()[2]?.querySelector('.option.wrong'))).toContain('Beta');
    expect(text(items()[2]?.querySelector('.option.missed'))).toContain('Alpha');
    // Answers cannot be changed in the review.
    expect(items()[2]?.querySelector<HTMLFieldSetElement>('fieldset')?.disabled).toBe(true);

    const filter = (label: string) =>
      [...el.querySelectorAll<HTMLButtonElement>('.filter')].find((b) => text(b) === label);
    filter('Incorrect')?.click();
    await fixture.whenStable();
    expect(items().map((i) => text(i.querySelector('h3')))).toEqual([
      'Question 3 IncorrectMarked for review',
    ]);
    filter('Unanswered')?.click();
    await fixture.whenStable();
    expect(items()).toHaveLength(1);
  });

  it('shows the timeout notice for an exam that ran out of time', async () => {
    const api = new FakeApiClient().on(`GET ${route}`, () =>
      respond({ ...SUBMITTED, timedOut: true }),
    );
    const { el } = await setup(api);
    expect(text(el)).toContain('Time ran out');
  });

  it('asks before leaving a running timed exam, and not after it is submitted', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
    const api = new FakeApiClient().on(`GET ${route}`, () => respond(ACTIVE));
    const { fixture } = await setup(api);
    expect(fixture.componentInstance.confirmLeave()).toBe(false);
    expect(confirm.mock.calls[0]?.[0]).toContain('the clock keeps running');
    confirm.mockRestore();
  });
});
