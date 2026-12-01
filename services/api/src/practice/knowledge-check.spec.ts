import type {
  AnswerPayload,
  AnswerResponse,
  ApiErrorBody,
  CheckAnswerResponse,
  CheckReviewResponse,
  HistoryResponse,
  NextQuestionResponse,
} from '@pracstack/api-contracts';
import { describe, expect, it } from 'vitest';
import { testApi } from '../testing/fixtures';
import { nextCheckSummary } from './practice-service';

type Api = ReturnType<typeof testApi>;

/** The right answer for each demo question (fixtures.ts). */
const RIGHT: Record<string, AnswerPayload> = {
  'q-mcq': { format: 'multiple-choice', selected: ['a'] },
  'q-multi': { format: 'multiple-choice', selected: ['a', 'e'] },
  'q-output': { format: 'predict-output', output: 'a b' },
  'q-blank': { format: 'fill-in-blank', blanks: { first: 'number', second: 'string' } },
  'q-hard': { format: 'multiple-choice', selected: ['b'] },
};
const WRONG: Record<string, AnswerPayload> = {
  'q-mcq': { format: 'multiple-choice', selected: ['b'] },
  'q-multi': { format: 'multiple-choice', selected: ['b'] },
  'q-output': { format: 'predict-output', output: 'nope' },
  'q-blank': { format: 'fill-in-blank', blanks: { first: 'x', second: 'y' } },
  'q-hard': { format: 'multiple-choice', selected: ['a'] },
};

const errorCode = (body: unknown) => (body as ApiErrorBody).error.code;

async function nextQuestion(api: Api, body: Record<string, unknown>) {
  const res = await api.call('POST', '/api/skill-mastery/practice/next', {
    skillId: 'demo-skill',
    ...body,
  });
  return res;
}

async function answer(api: Api, served: NextQuestionResponse, right: boolean) {
  const res = await api.call('POST', '/api/skill-mastery/practice/answer', {
    token: served.token,
    answer: (right ? RIGHT : WRONG)[served.question.id],
  });
  expect(res.status).toBe(200);
  return res.body as AnswerResponse | CheckAnswerResponse;
}

/** Takes a whole check, answering correctly when `pattern[i]` is true. */
async function takeCheck(api: Api, pattern: readonly boolean[]) {
  let checkId: string | undefined;
  const seen: string[] = [];
  let last: CheckAnswerResponse | undefined;
  for (const right of pattern) {
    const res = await nextQuestion(api, { mode: 'check', ...(checkId ? { checkId } : {}) });
    expect(res.status).toBe(200);
    const served = res.body as NextQuestionResponse;
    checkId = served.check?.checkId;
    seen.push(served.question.id);
    last = (await answer(api, served, right)) as CheckAnswerResponse;
  }
  return { checkId: checkId ?? '', seen, last };
}

describe('Knowledge Check', () => {
  it('serves a fixed number of questions with progress, and no hints', async () => {
    const api = testApi();
    const res = await nextQuestion(api, { mode: 'check' });
    const served = res.body as NextQuestionResponse;
    expect(served.check).toEqual({ checkId: expect.any(String), answered: 0, length: 5 });

    const hint = await api.call('POST', '/api/skill-mastery/practice/hint', {
      token: served.token,
    });
    expect(hint.status).toBe(400);
    expect((hint.body as ApiErrorBody).error.message).toContain('not available');
  });

  it('records answers without revealing correctness, the answer or the explanation', async () => {
    const api = testApi();
    const served = (await nextQuestion(api, { mode: 'check' })).body as NextQuestionResponse;
    const reply = await answer(api, served, true);
    expect(reply).toEqual({
      mode: 'check',
      check: { checkId: served.check?.checkId, answered: 1, length: 5, complete: false },
    });
    const json = JSON.stringify(reply);
    for (const secret of ['correct', 'explanation', 'scoreAfter'])
      expect(json).not.toContain(secret);

    // Replaying the token is idempotent and still reveals nothing.
    const again = await api.call('POST', '/api/skill-mastery/practice/answer', {
      token: served.token,
      answer: RIGHT[served.question.id],
    });
    expect(again.body).toEqual(reply);
  });

  it('keeps the review closed until the check is complete, then shows every result', async () => {
    const api = testApi();
    const first = (await nextQuestion(api, { mode: 'check' })).body as NextQuestionResponse;
    const checkId = first.check?.checkId ?? '';
    await answer(api, first, true);
    const early = await api.call('GET', `/api/skill-mastery/checks/${checkId}?skillId=demo-skill`);
    expect(early.status).toBe(409);

    const pattern = [true, false, true, true];
    let last: CheckAnswerResponse | undefined;
    for (const right of pattern) {
      const served = (await nextQuestion(api, { mode: 'check', checkId }))
        .body as NextQuestionResponse;
      last = (await answer(api, served, right)) as CheckAnswerResponse;
    }
    expect(last?.check).toMatchObject({ answered: 5, complete: true });

    const review = await api.call('GET', `/api/skill-mastery/checks/${checkId}?skillId=demo-skill`);
    expect(review.status).toBe(200);
    const body = review.body as CheckReviewResponse;
    expect(body).toMatchObject({ checkId, skillId: 'demo-skill', correct: 4, total: 5 });
    expect(body.items).toHaveLength(5);
    expect(new Set(body.items.map((i) => i.question?.id)).size).toBe(5);
    for (const item of body.items) {
      expect(item.submitted).toBeDefined();
      expect(item.response.explanation.length).toBeGreaterThan(0);
    }
    // Independent results are kept on the skill.
    expect(body.skill.knowledgeCheck).toMatchObject({
      completed: 1,
      lastCorrect: 4,
      lastTotal: 5,
      bestPercent: 80,
    });

    // A complete check serves no more questions.
    const more = await nextQuestion(api, { mode: 'check', checkId });
    expect(more.status).toBe(409);
    expect(errorCode(more.body)).toBe('conflict');
  });

  it('scores check answers with the same mastery rules as hint-free practice', async () => {
    const practice = testApi();
    const p = (await nextQuestion(practice, {})).body as NextQuestionResponse;
    const practiced = (await answer(practice, p, true)) as AnswerResponse;

    const check = testApi();
    const c = (await nextQuestion(check, { mode: 'check' })).body as NextQuestionResponse;
    expect(c.question.id).toBe(p.question.id);
    await answer(check, c, true);
    const history = (await check.call('GET', '/api/skill-mastery/skills/demo-skill/history'))
      .body as HistoryResponse;
    expect(history.skill.score).toBe(practiced.scoreAfter);
    expect(history.attempts[0]).toMatchObject({ mode: 'check', hintsUsed: 0 });
  });

  it('keeps practice and check questions apart: no rerolls by switching modes', async () => {
    const api = testApi();
    const practice = (await nextQuestion(api, {})).body as NextQuestionResponse;
    const check = (await nextQuestion(api, { mode: 'check' })).body as NextQuestionResponse;
    expect(check.token).not.toBe(practice.token);
    // Back in practice, the same open question comes back.
    const again = (await nextQuestion(api, {})).body as NextQuestionResponse;
    expect(again.token).toBe(practice.token);
    // And the open check question resumes too, with its check.
    const resumed = (await nextQuestion(api, { mode: 'check' })).body as NextQuestionResponse;
    expect(resumed.token).toBe(check.token);
    expect(resumed.check?.checkId).toBe(check.check?.checkId);
  });

  it('serves different questions within one check', async () => {
    const api = testApi();
    const { seen } = await takeCheck(api, [true, true, true, true, true]);
    expect(new Set(seen).size).toBe(5);
  });

  it('never repeats a question already answered, and is shorter when few are left', async () => {
    const api = testApi();
    const p = (await nextQuestion(api, {})).body as NextQuestionResponse;
    await answer(api, p, false);

    const { seen, last } = await takeCheck(api, [true, true, true, true]);
    expect(seen).not.toContain(p.question.id);
    expect(new Set(seen).size).toBe(4);
    expect(last?.check).toMatchObject({ answered: 4, length: 4, complete: true });

    // The review knows the shorter length.
    const review = await api.call(
      'GET',
      `/api/skill-mastery/checks/${last?.check.checkId ?? ''}?skillId=demo-skill`,
    );
    expect(review.status).toBe(200);
    expect((review.body as CheckReviewResponse).total).toBe(4);
  });

  it('refuses to start a check when every question has been answered', async () => {
    const api = testApi();
    await takeCheck(api, [true, true, true, true, true]);
    const res = await nextQuestion(api, { mode: 'check' });
    expect(res.status).toBe(409);
    expect((res.body as ApiErrorBody).error.message).toContain("questions you haven't seen");
    // Practice still works (as repeats).
    expect((await nextQuestion(api, {})).status).toBe(200);
  });

  it('tracks the best result across checks', async () => {
    expect(
      nextCheckSummary(
        { completed: 2, lastCorrect: 5, lastTotal: 5, lastCompletedAt: 'x', bestPercent: 100 },
        { correct: 3, total: 5, at: 'y' },
      ),
    ).toEqual({
      completed: 3,
      lastCorrect: 3,
      lastTotal: 5,
      lastCompletedAt: 'y',
      bestPercent: 100,
    });
  });

  it('validates the mode and check id', async () => {
    const api = testApi();
    expect((await nextQuestion(api, { mode: 'exam' })).status).toBe(400);
    expect(
      (await nextQuestion(api, { checkId: '00000000-0000-0000-0000-000000000000' })).status,
    ).toBe(400);
    expect((await nextQuestion(api, { mode: 'check', checkId: 'nope' })).status).toBe(400);
    const missing = await api.call(
      'GET',
      '/api/skill-mastery/checks/00000000-0000-0000-0000-000000000000?skillId=demo-skill',
    );
    expect(missing.status).toBe(404);
  });

  it('existing practice data without modes still reads as practice', async () => {
    const api = testApi();
    const p = (await nextQuestion(api, {})).body as NextQuestionResponse;
    const reply = (await answer(api, p, true)) as AnswerResponse;
    expect(reply.result).toBe('correct');
    const history = (await api.call('GET', '/api/skill-mastery/skills/demo-skill/history'))
      .body as HistoryResponse;
    expect(history.attempts[0]?.mode).toBeUndefined();
    expect(history.skill.knowledgeCheck).toBeUndefined();
  });
});

describe('Reference use', () => {
  async function practiceOnce(opts: { hint?: boolean; referenceUsed?: boolean; mode?: string }) {
    const api = testApi();
    const served = (await nextQuestion(api, opts.mode ? { mode: opts.mode } : {}))
      .body as NextQuestionResponse;
    if (opts.hint) {
      const hint = await api.call('POST', '/api/skill-mastery/practice/hint', {
        token: served.token,
      });
      expect(hint.status).toBe(200);
    }
    const res = await api.call('POST', '/api/skill-mastery/practice/answer', {
      token: served.token,
      answer: RIGHT[served.question.id],
      ...(opts.referenceUsed ? { referenceUsed: true } : {}),
    });
    expect(res.status).toBe(200);
    const history = (await api.call('GET', '/api/skill-mastery/skills/demo-skill/history'))
      .body as HistoryResponse;
    return { reply: res.body as AnswerResponse, history, served };
  }

  it('earns the same reduced credit as one hint, and is recorded', async () => {
    const plain = await practiceOnce({});
    const withHint = await practiceOnce({ hint: true });
    const withReference = await practiceOnce({ referenceUsed: true });
    expect(withHint.served.question.id).toBe(plain.served.question.id);
    expect(withReference.reply.scoreAfter).toBe(withHint.reply.scoreAfter);
    expect(withReference.reply.scoreAfter).toBeLessThan(plain.reply.scoreAfter);
    expect(withReference.reply.referenceUsed).toBe(true);
    expect(plain.reply.referenceUsed).toBeUndefined();
    expect(withReference.history.attempts[0]?.referenceUsed).toBe(true);
    expect(withReference.history.attempts[0]?.hintsUsed).toBe(0);
  });

  it('stacks with hints', async () => {
    const both = await practiceOnce({ hint: true, referenceUsed: true });
    const hint = await practiceOnce({ hint: true });
    expect(both.reply.scoreAfter).toBeLessThan(hint.reply.scoreAfter);
  });

  it('is ignored in a Knowledge Check, which has no reference', async () => {
    const check = await practiceOnce({ mode: 'check', referenceUsed: true });
    expect(check.history.attempts[0]?.referenceUsed).toBeUndefined();
  });

  it('rejects a malformed flag', async () => {
    const api = testApi();
    const served = (await nextQuestion(api, {})).body as NextQuestionResponse;
    const res = await api.call('POST', '/api/skill-mastery/practice/answer', {
      token: served.token,
      answer: RIGHT[served.question.id],
      referenceUsed: 'yes',
    });
    expect(res.status).toBe(400);
  });
});
