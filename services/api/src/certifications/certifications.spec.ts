import { randomUUID } from 'node:crypto';
import type {
  ApiErrorBody,
  CertificationAttemptResponse,
  CertificationHistoryResponse,
  CertificationProgressResponse,
  SaveExamAnswerResponse,
} from '@pracstack/api-contracts';
import {
  type CertificationsFile,
  type CertificationSource,
  type Lesson,
  type LessonSummary,
  publishCertification,
  type QuestionSource,
  splitTrack,
  type TrackSource,
} from '@pracstack/content-model';
import { describe, expect, it } from 'vitest';
import { VerifiedJwtAuthenticator } from '../auth';
import { createContentSource } from '../content/content-source';
import { testApi } from '../testing/fixtures';
import { examBank, NOTHING_SEEN, selectFromPool, selectWeighted } from './select-exam';

const p = (text: string) => [{ kind: 'paragraph' as const, text }];

const FAMILIES_PER_SKILL = 8;

/** Two variants per family; the correct option is always `a` (`a` and `c` for the multi family). */
function questions(skill: string): QuestionSource[] {
  const list: QuestionSource[] = [];
  for (let f = 1; f <= FAMILIES_PER_SKILL; f++) {
    for (const variant of ['x', 'y']) {
      const multiple = f === 1;
      list.push({
        id: `${skill}-f${f}-${variant}`,
        family: `${skill}-f${f}`,
        version: 1,
        difficulty: 2,
        format: 'multiple-choice',
        prompt: p(`Question ${f}${variant} of ${skill}.`),
        options: [
          { id: 'a', text: 'Alpha' },
          { id: 'b', text: 'Beta' },
          { id: 'c', text: 'Gamma' },
          { id: 'd', text: 'Delta' },
        ],
        selection: multiple ? 'multiple' : 'single',
        answer: { correct: multiple ? ['a', 'c'] : ['a'] },
        hints: ['SECRET-HINT'],
        explanation: p(`SECRET-EXPLANATION for ${skill} ${f}${variant}.`),
      });
    }
  }
  return list;
}

const skill = (id: string) => ({
  id,
  name: `Skill ${id}`,
  description: 'A skill.',
  questions: questions(id),
});

const TRACK: TrackSource = {
  id: 'cloud',
  name: 'Cloud',
  category: 'cloud',
  description: 'Cloud.',
  topics: [
    { id: 't1', name: 'One', description: 'One.', skills: [skill('s1'), skill('s2')] },
    { id: 't2', name: 'Two', description: 'Two.', skills: [skill('s3'), skill('s4')] },
  ],
};

const objective = (id: string, skillId: string) => ({
  id,
  officialReference: `Task ${id}`,
  title: `Objective ${id}`,
  summary: 'Summary.',
  requiredDepth: 'explain' as const,
  skills: [{ skillId, depth: 'explain' as const }],
});

const CERT: CertificationSource = {
  id: 'demo-cert',
  version: 3,
  provider: 'aws',
  title: 'Demo Certification',
  examCode: 'DEMO-01',
  level: 'foundational',
  examStatus: 'active',
  availability: 'available',
  summary: 'Demo.',
  audience: 'Anyone.',
  prerequisites: [],
  source: {
    guideUrl: 'https://docs.aws.amazon.com/guide',
    certificationUrl: 'https://aws.amazon.com/certification/',
    checkedAt: '2026-12-27',
  },
  examFormat: { questionTypes: ['Multiple choice'], notes: [] },
  mockExam: { questionCount: 10, durationMinutes: 20, benchmarkPercent: 70 },
  domains: [
    {
      id: 'd1',
      title: 'Domain one',
      officialWeightPercent: 60,
      objectives: [objective('o1', 's1'), objective('o2', 's2')],
    },
    {
      id: 'd2',
      title: 'Domain two',
      officialWeightPercent: 40,
      objectives: [objective('o3', 's3'), objective('o4', 's4')],
    },
  ],
};

const PLANNED: CertificationSource = { ...CERT, id: 'planned-cert', availability: 'planned' };

const published = (source: CertificationSource) =>
  publishCertification(source, [TRACK], []).certification;

function content() {
  const { catalog, questionsBySkill } = splitTrack(TRACK);
  return createContentSource(
    'test-content',
    [catalog],
    questionsBySkill,
    [],
    undefined,
    [],
    undefined,
    [],
    [],
    [published(CERT), published(PLANNED)],
    {
      certifications: [CERT, PLANNED].map((c) => publishCertification(c, [TRACK], []).summary),
    },
  );
}

const setup = () => testApi({ content: content() });
type Api = ReturnType<typeof setup>;

const errorCode = (body: unknown) => (body as ApiErrorBody).error.code;

async function start(api: Api, mode = 'mock', extra: Record<string, unknown> = {}, user?: 'bob') {
  const response = await api.call(
    'POST',
    '/api/certifications/demo-cert/attempts',
    { mode, clientRequestId: randomUUID(), ...extra },
    user,
  );
  expect(response.status).toBe(200);
  return (response.body as CertificationAttemptResponse).attempt;
}

const save = (
  api: Api,
  attemptId: string,
  questionId: string,
  selected: string[],
  flagged = false,
) =>
  api.call('PUT', `/api/certification-attempts/${attemptId}/answers`, {
    questionId,
    selected,
    flagged,
  });

const submit = async (api: Api, attemptId: string) =>
  (
    (await api.call('POST', `/api/certification-attempts/${attemptId}/submit`))
      .body as CertificationAttemptResponse
  ).attempt;

describe('exam selection', () => {
  const certification = published(CERT);
  const bank = examBank(certification, (id) => content().questions(id));

  it('builds the bank from the mapped skills, with each question in one objective', () => {
    expect(bank).toHaveLength(4 * FAMILIES_PER_SKILL * 2);
    expect(
      new Set(bank.filter((b) => b.question.skillId === 's3').map((b) => b.objectiveId)),
    ).toEqual(new Set(['o3']));
  });

  it('leaves out skills that stop short of the required depth', () => {
    const shallow = published({
      ...CERT,
      domains: CERT.domains.map((d) => ({
        ...d,
        objectives: d.objectives.map((o) =>
          o.id === 'o1' ? { ...o, skills: [{ skillId: 's1', depth: 'awareness' as const }] } : o,
        ),
      })),
    });
    const smaller = examBank(shallow, (id) => content().questions(id));
    expect(smaller.some((b) => b.question.skillId === 's1')).toBe(false);
  });

  it('follows the official weights, one question per family, objectives taking turns', () => {
    const exam = selectWeighted(certification, bank, 10, NOTHING_SEEN, 'seed-1');
    expect(exam).toHaveLength(10);
    expect(exam.filter((q) => q.domainId === 'd1')).toHaveLength(6);
    expect(exam.filter((q) => q.domainId === 'd2')).toHaveLength(4);
    expect(new Set(exam.map((q) => q.question.familyId)).size).toBe(10);
    for (const objectiveId of ['o1', 'o2']) {
      expect(exam.filter((q) => q.objectiveId === objectiveId)).toHaveLength(3);
    }
  });

  it('is deterministic for a seed and differs between seeds', () => {
    const ids = (seed: string) =>
      selectWeighted(certification, bank, 10, NOTHING_SEEN, seed).map((q) => q.question.id);
    expect(ids('seed-1')).toEqual(ids('seed-1'));
    expect(ids('seed-1')).not.toEqual(ids('seed-2'));
  });

  it('prefers families and questions the learner has not seen', () => {
    const first = selectWeighted(certification, bank, 10, NOTHING_SEEN, 'a');
    const seen = {
      families: new Map(first.map((q) => [q.question.familyId, 1])),
      questions: new Set(first.map((q) => q.question.id)),
    };
    const second = selectWeighted(certification, bank, 10, seen, 'b');
    const overlap = second.filter((q) => seen.families.has(q.question.familyId));
    expect(overlap).toEqual([]);
  });

  it('tops up from other domains when one runs short, never repeating a family', () => {
    const small = bank.filter((b) => b.domainId === 'd1' || b.question.familyId === 's3-f1');
    const exam = selectWeighted(certification, small, 10, NOTHING_SEEN, 'x');
    expect(exam).toHaveLength(10);
    expect(exam.filter((q) => q.domainId === 'd2')).toHaveLength(1);
    expect(new Set(exam.map((q) => q.question.familyId)).size).toBe(10);
  });

  it('returns what there is when the pool is smaller than the request', () => {
    const pool = bank.filter((b) => b.question.familyId === 's1-f2');
    expect(selectFromPool(pool, 5, NOTHING_SEEN, 'x')).toHaveLength(1);
  });
});

describe('certification catalog', () => {
  it('serves the catalog and a syllabus to signed-in users', async () => {
    const api = setup();
    const catalog = await api.call('GET', '/api/certifications');
    expect(catalog.status).toBe(200);
    expect((catalog.body as CertificationsFile).certifications.map((c) => c.id)).toEqual([
      'demo-cert',
      'planned-cert',
    ]);
    const detail = await api.call('GET', '/api/certifications/demo-cert');
    expect(detail.status).toBe(200);
    expect(detail.body).toMatchObject({ id: 'demo-cert', examCode: 'DEMO-01' });
    expect((await api.call('GET', '/api/certifications/nope')).status).toBe(404);
  });

  it('serves nothing about certifications without a user', async () => {
    const auth = new VerifiedJwtAuthenticator({ issuer: 'https://issuer.test', audience: 'app' });
    const api = testApi({ content: content(), auth });
    for (const path of [
      '/api/certifications',
      '/api/certifications/demo-cert',
      '/api/certifications/progress',
      '/api/certifications/demo-cert/attempts',
    ]) {
      const response = await api.callWithHeaders('GET', path, undefined, {});
      expect(response.status).toBe(401);
      expect(JSON.stringify(response.body)).not.toContain('Demo Certification');
    }
  });
});

describe('lessons a certification uses', () => {
  const lesson = { skillId: 's1', version: 2, summary: 'PRIVATE-LESSON' } as unknown as Lesson;
  const { catalog } = splitTrack(
    TRACK,
    new Map<string, LessonSummary>([
      ['s1', { version: 2, readingMinutes: 5, signInRequired: true }],
      ['s2', { version: 1, readingMinutes: 5 }],
    ]),
  );
  const withLessons = createContentSource(
    'test-content',
    [catalog],
    {},
    [],
    undefined,
    [],
    undefined,
    [],
    [],
    [],
    undefined,
    (id, version) => (id === 's1' && version === 2 ? lesson : undefined),
  );
  const auth = new VerifiedJwtAuthenticator({ issuer: 'https://issuer.test', audience: 'app' });

  it('are served to signed-in users; public and unknown ones are not found here', async () => {
    const api = testApi({ content: withLessons });
    const response = await api.call('GET', '/api/skill-mastery/lessons/s1');
    expect(response).toMatchObject({ status: 200, body: { summary: 'PRIVATE-LESSON' } });
    for (const id of ['s2', 's3', 'nope'])
      expect((await api.call('GET', `/api/skill-mastery/lessons/${id}`)).status).toBe(404);
  });

  it('are refused without a user', async () => {
    const api = testApi({ content: withLessons, auth });
    const response = await api.call('GET', '/api/skill-mastery/lessons/s1');
    expect(response.status).toBe(401);
    expect(JSON.stringify(response.body)).not.toContain('PRIVATE-LESSON');
  });
});

describe('certification practice exams', () => {
  it('starts a mock exam with the blueprint size and time limit, and no answers', async () => {
    const api = setup();
    const response = await api.call('POST', '/api/certifications/demo-cert/attempts', {
      mode: 'mock',
      clientRequestId: randomUUID(),
    });
    const { attempt, serverTime } = response.body as CertificationAttemptResponse;
    expect(attempt).toMatchObject({
      certificationId: 'demo-cert',
      certificationVersion: 3,
      examCode: 'DEMO-01',
      mode: 'mock',
      status: 'active',
      questionCount: 10,
      answers: {},
    });
    expect(attempt.questions).toHaveLength(10);
    expect(Date.parse(attempt.deadline ?? '') - Date.parse(serverTime)).toBe(20 * 60_000);
    // Nothing that grades or explains a question may be in the response.
    const text = JSON.stringify(response.body);
    expect(text).not.toContain('SECRET');
    expect(text).not.toContain('"correct"');
    expect(text).not.toContain('explanation');
    expect(text).not.toContain('hint');
    expect(attempt.result).toBeUndefined();
  });

  it('shows the options in an order of the attempt, stable across reloads', async () => {
    const api = setup();
    const attempt = await start(api);
    const again = (await api.call('GET', `/api/certification-attempts/${attempt.id}`))
      .body as CertificationAttemptResponse;
    expect(again.attempt.questions).toEqual(attempt.questions);
    const orders = new Set(
      (attempt.questions ?? []).map((q) => q.question.options.map((o) => o.id).join('')),
    );
    expect(orders.size).toBeGreaterThan(1);
  });

  it('returns the same attempt when the create request is retried', async () => {
    const api = setup();
    const body = { mode: 'mock', clientRequestId: randomUUID() };
    const first = (await api.call('POST', '/api/certifications/demo-cert/attempts', body))
      .body as CertificationAttemptResponse;
    const second = (await api.call('POST', '/api/certifications/demo-cert/attempts', body))
      .body as CertificationAttemptResponse;
    expect(second.attempt.id).toBe(first.attempt.id);
    expect(second.attempt.questions).toEqual(first.attempt.questions);
  });

  it('refuses a second attempt while one is open, so a draw cannot be thrown away', async () => {
    const api = setup();
    const open = await start(api);
    const second = await api.call('POST', '/api/certifications/demo-cert/attempts', {
      mode: 'diagnostic',
      clientRequestId: randomUUID(),
    });
    expect(second.status).toBe(409);
    expect((second.body as ApiErrorBody).error.message).toContain(open.id);
    // Another learner is not affected.
    await start(api, 'mock', {}, 'bob');
  });

  it('saves, changes and clears answers, and resumes with them', async () => {
    const api = setup();
    const attempt = await start(api);
    const [q1, q2] = (attempt.questions ?? []).filter((q) => q.question.selection === 'single');
    const id1 = q1?.question.id ?? '';
    const id2 = q2?.question.id ?? '';
    const saved = (await save(api, attempt.id, id1, ['b'], true)).body as SaveExamAnswerResponse;
    expect(saved).toMatchObject({
      questionId: id1,
      answer: { selected: ['b'], flagged: true },
      answered: 1,
    });
    await save(api, attempt.id, id1, ['a']);
    // Flagged without an answer is kept, and does not count as answered.
    const flagged = (await save(api, attempt.id, id2, [], true)).body as SaveExamAnswerResponse;
    expect(flagged.answered).toBe(1);
    let resumed = (await api.call('GET', `/api/certification-attempts/${attempt.id}`))
      .body as CertificationAttemptResponse;
    expect(resumed.attempt.answers).toEqual({
      [id1]: { selected: ['a'], flagged: false },
      [id2]: { selected: [], flagged: true },
    });
    await save(api, attempt.id, id2, [], false);
    resumed = (await api.call('GET', `/api/certification-attempts/${attempt.id}`))
      .body as CertificationAttemptResponse;
    expect(Object.keys(resumed.attempt.answers ?? {})).toEqual([id1]);
  });

  it('rejects answers that are not valid for the question', async () => {
    const api = setup();
    const attempt = await start(api);
    const single = (attempt.questions ?? []).find((q) => q.question.selection === 'single');
    const id = single?.question.id ?? '';
    expect((await save(api, attempt.id, id, ['z'])).status).toBe(400);
    expect((await save(api, attempt.id, id, ['a', 'b'])).status).toBe(400);
    expect((await save(api, attempt.id, 's1-not-in-this-exam', ['a'])).status).toBe(404);
    const bad = await api.call('PUT', `/api/certification-attempts/${attempt.id}/answers`, {
      questionId: id,
      selected: ['a', 'a'],
      flagged: false,
    });
    expect(bad.status).toBe(400);
    const noFlag = await api.call('PUT', `/api/certification-attempts/${attempt.id}/answers`, {
      questionId: id,
      selected: ['a'],
    });
    expect(noFlag.status).toBe(400);
  });

  it("hides another learner's attempt", async () => {
    const api = setup();
    const attempt = await start(api);
    const path = `/api/certification-attempts/${attempt.id}`;
    expect((await api.call('GET', path, undefined, 'bob')).status).toBe(404);
    expect((await api.call('POST', `${path}/submit`, undefined, 'bob')).status).toBe(404);
    const q = attempt.questions?.[0]?.question.id ?? '';
    expect(
      (
        await api.call(
          'PUT',
          `${path}/answers`,
          { questionId: q, selected: ['a'], flagged: false },
          'bob',
        )
      ).status,
    ).toBe(404);
  });

  it('grades on submit: exact selections only, unanswered wrong, by domain and objective', async () => {
    const api = setup();
    const attempt = await start(api);
    const shown = attempt.questions ?? [];
    const singles = shown.filter((q) => q.question.selection === 'single');
    const multiples = shown.filter((q) => q.question.selection === 'multiple');
    // Singles: first three right, the next wrong, the rest unanswered.
    for (const q of singles.slice(0, 3)) await save(api, attempt.id, q.question.id, ['a']);
    const wrong = singles[3];
    if (wrong) await save(api, attempt.id, wrong.question.id, ['b'], true);
    // Multiple response: one fully right, any other only partly right.
    const [full, ...partial] = multiples;
    if (full) await save(api, attempt.id, full.question.id, ['c', 'a']);
    for (const q of partial) await save(api, attempt.id, q.question.id, ['a']);

    api.advance(5 * 60_000);
    const graded = await submit(api, attempt.id);
    const expectedCorrect = 3 + (full ? 1 : 0);
    expect(graded.status).toBe('submitted');
    expect(graded.questions).toBeUndefined();
    expect(graded.result).toMatchObject({
      correct: expectedCorrect,
      total: 10,
      percent: expectedCorrect * 10,
      unanswered: 10 - 4 - multiples.length,
      timeUsedSeconds: 300,
      benchmarkPercent: 70,
      metBenchmark: false,
    });
    const result = graded.result;
    expect(result?.domains.map((d) => [d.domainId, d.total])).toEqual([
      ['d1', 6],
      ['d2', 4],
    ]);
    expect(result?.domains.reduce((n, d) => n + d.correct, 0)).toBe(expectedCorrect);
    expect(result?.objectives.reduce((n, o) => n + o.total, 0)).toBe(10);
    // Weakest objective first, with the skill to study.
    const percents = result?.objectives.map((o) => o.percent) ?? [];
    expect(percents).toEqual([...percents].sort((a, b) => a - b));
    expect(result?.objectives[0]?.skills[0]).toMatchObject({ technologyId: 'cloud' });

    // The review reveals keys and explanations, in the order the options were shown.
    const review = result?.review ?? [];
    expect(review).toHaveLength(10);
    const wrongItem = review.find((r) => r.detail?.question.id === wrong?.question.id);
    expect(wrongItem).toMatchObject({ result: 'incorrect', flagged: true });
    expect(wrongItem?.detail).toMatchObject({ selected: ['b'], correct: ['a'] });
    expect(JSON.stringify(wrongItem?.detail?.explanation)).toContain('SECRET-EXPLANATION');
    expect(wrongItem?.detail?.question.options).toEqual(wrong?.question.options);
    for (const q of partial) {
      expect(review.find((r) => r.detail?.question.id === q.question.id)?.result).toBe('incorrect');
    }
  });

  it('meets the benchmark when enough answers are right, and submit is idempotent', async () => {
    const api = setup();
    const attempt = await start(api);
    for (const q of attempt.questions ?? []) {
      await save(
        api,
        attempt.id,
        q.question.id,
        q.question.selection === 'single' ? ['a'] : ['a', 'c'],
      );
    }
    const graded = await submit(api, attempt.id);
    expect(graded.result).toMatchObject({ correct: 10, percent: 100, metBenchmark: true });
    api.advance(60_000);
    const again = await submit(api, attempt.id);
    expect(again.submittedAt).toBe(graded.submittedAt);
    expect(again.result).toEqual(graded.result);
    // No changes after grading.
    const q = attempt.questions?.[0]?.question.id ?? '';
    const late = await save(api, attempt.id, q, ['b']);
    expect(late.status).toBe(409);
    expect(errorCode(late.body)).toBe('conflict');
  });

  it('ends at the deadline: late answers are refused and saved ones are graded', async () => {
    const api = setup();
    const attempt = await start(api);
    const [first, second] = (attempt.questions ?? []).filter(
      (q) => q.question.selection === 'single',
    );
    await save(api, attempt.id, first?.question.id ?? '', ['a']);
    api.advance(20 * 60_000 + 1000);
    const late = await save(api, attempt.id, second?.question.id ?? '', ['a']);
    expect(late.status).toBe(409);
    expect(errorCode(late.body)).toBe('session-expired');
    const read = (await api.call('GET', `/api/certification-attempts/${attempt.id}`))
      .body as CertificationAttemptResponse;
    expect(read.attempt).toMatchObject({
      status: 'submitted',
      timedOut: true,
      submittedAt: attempt.deadline,
    });
    expect(read.attempt.result).toMatchObject({ correct: 1, unanswered: 9, timeUsedSeconds: 1200 });
    // The expired attempt no longer blocks a new one.
    await start(api);
  });

  it('times a diagnostic at the pace of the full exam', async () => {
    const api = setup();
    const attempt = await start(api, 'diagnostic');
    // Fewer questions than the diagnostic length: capped at the mock size.
    expect(attempt.questionCount).toBe(10);
    expect(Date.parse(attempt.deadline ?? '') - Date.parse(attempt.startedAt)).toBe(20 * 60_000);
    const graded = await submit(api, attempt.id);
    expect(graded.result?.benchmarkPercent).toBeUndefined();
  });

  it('draws a domain quiz from that domain only, untimed', async () => {
    const api = setup();
    const attempt = await start(api, 'domain', { domainId: 'd2' });
    expect(attempt.deadline).toBeUndefined();
    expect(attempt.questionCount).toBe(10);
    expect(new Set((attempt.questions ?? []).map((q) => q.domainId))).toEqual(new Set(['d2']));
    const unknown = await api.call('POST', '/api/certifications/demo-cert/attempts', {
      mode: 'domain',
      domainId: 'nope',
      clientRequestId: randomUUID(),
    });
    // The open quiz is reported first; submit it, then the unknown domain is the error.
    expect(unknown.status).toBe(409);
    await submit(api, attempt.id);
    const afterwards = await api.call('POST', '/api/certifications/demo-cert/attempts', {
      mode: 'domain',
      domainId: 'nope',
      clientRequestId: randomUUID(),
    });
    expect(afterwards.status).toBe(400);
  });

  it('builds a weak-areas quiz from the objectives answered worst', async () => {
    const api = setup();
    const none = await api.call('POST', '/api/certifications/demo-cert/attempts', {
      mode: 'weak-areas',
      clientRequestId: randomUUID(),
    });
    expect(none.status).toBe(409);

    const attempt = await start(api);
    // Everything in domain one right, nothing in domain two.
    for (const q of attempt.questions ?? []) {
      if (q.domainId !== 'd1') continue;
      await save(
        api,
        attempt.id,
        q.question.id,
        q.question.selection === 'single' ? ['a'] : ['a', 'c'],
      );
    }
    await submit(api, attempt.id);
    const history = (await api.call('GET', '/api/certifications/demo-cert/attempts'))
      .body as CertificationHistoryResponse;
    expect(history.canPracticeWeakAreas).toBe(true);
    expect(
      history.objectives
        .filter((o) => o.percent === 0)
        .map((o) => o.objectiveId)
        .sort(),
    ).toEqual(['o3', 'o4']);
    const quiz = await start(api, 'weak-areas');
    expect(new Set((quiz.questions ?? []).map((q) => q.domainId))).toEqual(new Set(['d2']));
    // Unseen families first: the 12 the mock exam did not use, then 3 it did.
    const asked = new Set((attempt.questions ?? []).map((q) => q.question.familyId));
    expect(quiz.questionCount).toBe(15);
    expect((quiz.questions ?? []).filter((q) => asked.has(q.question.familyId))).toHaveLength(3);
  });

  it('gives a second mock exam different question families while the bank allows', async () => {
    const api = setup();
    const first = await start(api);
    await submit(api, first.id);
    const second = await start(api);
    const families = new Set((first.questions ?? []).map((q) => q.question.familyId));
    expect((second.questions ?? []).filter((q) => families.has(q.question.familyId))).toEqual([]);
  });

  it('lists history and progress', async () => {
    const api = setup();
    const empty = (await api.call('GET', '/api/certifications/progress'))
      .body as CertificationProgressResponse;
    expect(empty.certifications).toEqual([]);

    const first = await start(api);
    for (const q of (first.questions ?? []).slice(0, 8)) {
      await save(
        api,
        first.id,
        q.question.id,
        q.question.selection === 'single' ? ['a'] : ['a', 'c'],
      );
    }
    await submit(api, first.id);
    api.advance(60_000);
    const open = await start(api, 'domain', { domainId: 'd1' });

    const history = (await api.call('GET', '/api/certifications/demo-cert/attempts'))
      .body as CertificationHistoryResponse;
    expect(history.activeAttemptId).toBe(open.id);
    expect(history.attempts.map((a) => [a.id, a.status])).toEqual([
      [open.id, 'active'],
      [first.id, 'submitted'],
    ]);
    expect(history.attempts[1]).toMatchObject({ correct: 8, percent: 80, metBenchmark: true });
    expect(JSON.stringify(history)).not.toContain('SECRET');

    const progress = (await api.call('GET', '/api/certifications/progress'))
      .body as CertificationProgressResponse;
    expect(progress.certifications).toEqual([
      expect.objectContaining({
        certificationId: 'demo-cert',
        attempts: 2,
        mockExams: 1,
        bestMockPercent: 80,
        lastMockPercent: 80,
        activeAttemptId: open.id,
      }),
    ]);
    // Bob has none.
    const bob = (await api.call('GET', '/api/certifications/demo-cert/attempts', undefined, 'bob'))
      .body as CertificationHistoryResponse;
    expect(bob.attempts).toEqual([]);
  });

  it('refuses certifications that are unknown or not available', async () => {
    const api = setup();
    const body = () => ({ mode: 'mock', clientRequestId: randomUUID() });
    expect((await api.call('POST', '/api/certifications/nope/attempts', body())).status).toBe(404);
    const planned = await api.call('POST', '/api/certifications/planned-cert/attempts', body());
    expect(planned.status).toBe(409);
    expect((await api.call('GET', '/api/certifications/nope/attempts')).status).toBe(404);
  });

  it('validates request bodies', async () => {
    const api = setup();
    const post = (body: unknown) =>
      api.call('POST', '/api/certifications/demo-cert/attempts', body);
    expect((await post({ mode: 'exam', clientRequestId: randomUUID() })).status).toBe(400);
    expect((await post({ mode: 'mock', clientRequestId: 'not-a-uuid' })).status).toBe(400);
    expect((await post({ mode: 'domain', clientRequestId: randomUUID() })).status).toBe(400);
    expect(
      (await post({ mode: 'mock', domainId: 'd1', clientRequestId: randomUUID() })).status,
    ).toBe(400);
    expect((await api.call('GET', '/api/certification-attempts/not-a-uuid')).status).toBe(400);
  });

  it('keeps answers saved concurrently from two tabs', async () => {
    const api = setup();
    const attempt = await start(api);
    const ids = (attempt.questions ?? [])
      .filter((q) => q.question.selection === 'single')
      .slice(0, 4)
      .map((q) => q.question.id);
    await Promise.all(ids.map((id) => save(api, attempt.id, id, ['a'])));
    const read = (await api.call('GET', `/api/certification-attempts/${attempt.id}`))
      .body as CertificationAttemptResponse;
    expect(Object.keys(read.attempt.answers ?? {}).sort()).toEqual([...ids].sort());
  });
});
