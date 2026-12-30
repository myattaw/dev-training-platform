import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import type { AnswerResponse, NextQuestionResponse } from '@pracstack/api-contracts';
import { ApiClientError } from '../../../../core/api/api-client';
import { SoundEffects } from '../../../../core/browser/sound-effects';
import { provideTestContent } from '../../../../../testing/content-fixtures';
import { FakeApiClient, provideFakeApi } from '../../../../../testing/fake-api';
import { PracticePage, REFERENCE_PREFERENCE_KEY } from './practice-page';

const TOKEN = '11111111-1111-1111-1111-111111111111';

const served = (overrides: Partial<NextQuestionResponse> = {}): NextQuestionResponse => ({
  token: TOKEN,
  question: {
    id: 'q1',
    version: 1,
    skillId: 'primitives',
    familyId: 'q1',
    difficulty: 2,
    format: 'multiple-choice',
    prompt: [{ kind: 'paragraph', text: 'Which type is `5`?' }],
    options: [
      { id: 'a', text: '`number`' },
      { id: 'b', text: '`string`' },
    ],
    selection: 'single',
    hintCount: 2,
  },
  skill: { skillId: 'primitives', score: 20, tier: 2, mastered: false, attempts: 3 },
  hintsRevealed: [],
  expiresAt: '2026-11-21T13:00:00Z',
  selection: { reason: 'new' },
  ...overrides,
});

const answered: AnswerResponse = {
  result: 'correct',
  correctAnswer: { format: 'multiple-choice', correct: ['a'] },
  explanation: [{ kind: 'paragraph', text: 'Numbers are `number`.' }],
  scoreBefore: 20,
  scoreAfter: 29,
  xpAwarded: 20,
  masteredNow: false,
  skill: { skillId: 'primitives', score: 29, tier: 2, mastered: false, attempts: 4 },
  tierBefore: 2,
  tierAfter: 2,
  repeat: false,
  cappedByTier: false,
};

async function setup(api: FakeApiClient) {
  await TestBed.configureTestingModule({
    imports: [PracticePage],
    providers: [provideRouter([]), provideTestContent(), provideFakeApi(api)],
  }).compileComponents();
  const fixture = TestBed.createComponent(PracticePage);
  fixture.componentRef.setInput('technologyId', 'typescript');
  fixture.componentRef.setInput('skillId', 'primitives');
  await fixture.whenStable();
  const el = fixture.nativeElement as HTMLElement;
  const button = (text: string) =>
    [...el.querySelectorAll<HTMLButtonElement>('button')].find((b) =>
      b.textContent?.includes(text),
    );
  const settle = async () => {
    // Let pending promises resolve, then render.
    await new Promise((r) => setTimeout(r));
    await fixture.whenStable();
  };
  return { fixture, el, button, settle };
}

describe('PracticePage', () => {
  it('shows the served question, with the skill name from the catalog', async () => {
    const api = new FakeApiClient().on('POST /skill-mastery/practice/next', () => served());
    const { el } = await setup(api);
    expect(el.querySelector('h1')?.textContent).toContain('Primitive types');
    expect(el.textContent).toContain('Which type is');
    // Difficulty is a named tier, separate from mastery; no "Level X of 5".
    expect(el.querySelector('.question-meta')?.textContent).toContain('Elementary');
    expect(el.querySelector('.progress-bar')?.textContent).toContain('Elementary');
    expect(el.querySelector('[data-testid="learner-tier"]')?.textContent).toContain('Elementary');
    expect(el.querySelector('[data-testid="mastery-score"]')?.textContent).toContain('20/100');
    expect(el.textContent).not.toContain('Level 2 of 5');
    expect(el.querySelectorAll('input[type="radio"]')).toHaveLength(2);
    expect(api.calls[1]).toEqual({
      route: 'POST /skill-mastery/practice/next',
      input: { skillId: 'primitives' },
    });
  });

  it('submits the selected answer and shows the server’s verdict', async () => {
    const api = new FakeApiClient()
      .on('POST /skill-mastery/practice/next', () => served())
      .on('POST /skill-mastery/practice/answer', () => answered);
    const { el, button, settle } = await setup(api);

    expect(button('Submit answer')?.disabled).toBe(true);
    el.querySelector<HTMLInputElement>('input[type="radio"]')!.click();
    await settle();
    expect(button('Submit answer')?.disabled).toBe(false);

    button('Submit answer')!.click();
    await settle();
    expect(api.calls.find((c) => c.route.endsWith('/answer'))).toEqual({
      route: 'POST /skill-mastery/practice/answer',
      input: { token: TOKEN, answer: { format: 'multiple-choice', selected: ['a'] } },
    });
    expect(el.querySelector('.feedback-title')?.textContent).toContain('Correct');
    expect(el.textContent).toContain('Mastery 20 → 29');
    expect(button('Next question')).toBeDefined();
    expect(
      [...el.querySelectorAll('button')].filter((b) => b.textContent?.includes('Next question')),
    ).toHaveLength(1);
    expect(el.textContent).toContain('Numbers are');
    expect(el.querySelector('.option.correct')).not.toBeNull();
    expect(button('Submit answer')).toBeUndefined();
    expect(button('Next question')).toBeDefined();
    // XP in the header is refreshed after answering.
    expect(api.calls.at(-1)?.route).toBe('GET /me');
  });

  // Reported: after a miss the header said Elementary while the question still said
  // Intermediate. The header is the learner's level for the NEXT questions; the question
  // keeps the difficulty it was written at. Both are now labelled as such.
  it('labels the question difficulty and the next-question level separately after a tier change', async () => {
    const api = new FakeApiClient()
      .on('POST /skill-mastery/practice/next', () =>
        served({
          question: { ...served().question, difficulty: 3 },
          skill: { ...served().skill, tier: 3 },
        }),
      )
      .on('POST /skill-mastery/practice/answer', () => ({
        ...answered,
        result: 'incorrect',
        scoreAfter: 18,
        tierBefore: 3,
        tierAfter: 2,
        skill: { ...answered.skill, score: 18, tier: 2 },
      }));
    const { el, button, settle } = await setup(api);
    const text = (id: string) => el.querySelector(`[data-testid="${id}"]`)?.textContent ?? '';
    expect(text('question-difficulty')).toContain('Intermediate');
    expect(el.querySelector('#difficulty-label')?.textContent).toContain('Your level');
    el.querySelector<HTMLInputElement>('input[type="radio"]')!.click();
    await settle();
    button('Submit answer')!.click();
    await settle();
    expect(text('question-difficulty')).toContain('Intermediate');
    expect(el.querySelector('.question-meta')?.textContent).toContain('Intermediate');
    expect(el.querySelector('#difficulty-label')?.textContent).toContain('Next questions');
    expect(text('learner-tier')).toContain('Elementary');
    expect(text('learner-tier')).toContain('down from Intermediate');
  });

  it('announces a tier change and counts the session streak', async () => {
    const api = new FakeApiClient()
      .on('POST /skill-mastery/practice/next', () => served())
      .on('POST /skill-mastery/practice/answer', () => ({
        ...answered,
        tierAfter: 3,
        skill: { ...answered.skill, tier: 3 },
      }));
    const { el, button, settle } = await setup(api);
    el.querySelector<HTMLInputElement>('input[type="radio"]')!.click();
    await settle();
    button('Submit answer')!.click();
    await settle();
    expect(el.querySelector('.score-change')?.textContent).toContain('Up to Intermediate');
    expect(el.querySelector('.progress-bar')?.textContent).toContain('Intermediate');
    const streak = [...el.querySelectorAll('.session div')].find((d) =>
      d.textContent?.includes('Streak'),
    );
    expect(streak?.querySelector('dd')?.textContent?.trim()).toBe('1');
  });

  it('explains why a question was served when it is a review or a repeat', async () => {
    const api = new FakeApiClient().on('POST /skill-mastery/practice/next', () =>
      served({
        selection: {
          reason: 'repeat',
          note: "You have answered every question in this skill. Repeats earn reduced credit and don't count toward mastery.",
        },
      }),
    );
    const { el } = await setup(api);
    expect(el.querySelector('.question-meta')?.textContent).toContain('Repeat');
    expect(el.querySelector('.selection-note')?.textContent).toContain(
      'Repeats earn reduced credit',
    );
  });

  it('explains difficulty and mastery on request', async () => {
    const api = new FakeApiClient().on('POST /skill-mastery/practice/next', () => served());
    const { el, settle } = await setup(api);
    expect(el.querySelector('#difficulty-explainer')).toBeNull();
    el.querySelector<HTMLButtonElement>('button[aria-label="How difficulty works"]')!.click();
    await settle();
    expect(el.querySelector('#difficulty-explainer')?.textContent).toContain('two misses in a row');
  });

  it('reveals hints from the server and counts down', async () => {
    let hints = 0;
    const api = new FakeApiClient()
      .on('POST /skill-mastery/practice/next', () => served())
      .on('POST /skill-mastery/practice/hint', () => ({
        hint: `Hint ${++hints}`,
        index: hints - 1,
        remaining: 2 - hints,
      }));
    const { el, button, settle } = await setup(api);

    button('Hint (2 left)')!.click();
    await settle();
    expect(el.querySelector('.hints')?.textContent).toContain('Hint 1');
    button('Hint (1 left)')!.click();
    await settle();
    expect(button('No more hints')?.disabled).toBe(true);
  });

  it('resumes hints already revealed for an unanswered question', async () => {
    const api = new FakeApiClient().on('POST /skill-mastery/practice/next', () =>
      served({ hintsRevealed: ['Earlier hint'] }),
    );
    const { el, button } = await setup(api);
    expect(el.querySelector('.hints')?.textContent).toContain('Earlier hint');
    expect(button('Hint (1 left)')).toBeDefined();
  });

  it('shows an error with a retry when no question can be loaded', async () => {
    const api = new FakeApiClient();
    const { el, button, settle } = await setup(api);
    expect(el.querySelector('[role="alert"]')?.textContent).toContain('could not be reached');

    api.on('POST /skill-mastery/practice/next', () => served());
    button('Try again')!.click();
    await settle();
    expect(el.textContent).toContain('Which type is');
  });

  it('plays a sound for the result, a bigger one on mastery, and can be muted', async () => {
    localStorage.clear();
    let response: AnswerResponse = { ...answered, result: 'incorrect' };
    const api = new FakeApiClient()
      .on('POST /skill-mastery/practice/next', () => served())
      .on('POST /skill-mastery/practice/answer', () => response);
    const { el, button, settle } = await setup(api);
    const sound = TestBed.inject(SoundEffects);
    const play = vi.spyOn(sound, 'play').mockReturnValue(undefined);
    const toggle = el.querySelector<HTMLButtonElement>('[data-testid="sound-toggle"]')!;
    expect(toggle.getAttribute('aria-pressed')).toBe('true');

    const answerOnce = async () => {
      el.querySelector<HTMLInputElement>('input[type="radio"]')!.click();
      await settle();
      button('Submit answer')!.click();
      await settle();
    };
    await answerOnce();
    expect(play).toHaveBeenLastCalledWith('incorrect');

    response = { ...answered, masteredNow: true };
    button('Next question')!.click();
    await settle();
    await answerOnce();
    expect(play).toHaveBeenLastCalledWith('mastered');

    toggle.click();
    await settle();
    expect(toggle.getAttribute('aria-pressed')).toBe('false');
    expect(sound.enabled()).toBe(false);
    expect(localStorage.getItem('pracstack:sound')).toBe('off');
    localStorage.clear();
  });

  it('says what answers are worth from 90, and what the last point needs', async () => {
    let scores = { scoreBefore: 92, scoreAfter: 93 };
    const api = new FakeApiClient()
      .on('POST /skill-mastery/practice/next', () => served())
      .on('POST /skill-mastery/practice/answer', () => ({
        ...answered,
        result: 'correct',
        ...scores,
      }));
    const { el, button, settle } = await setup(api);
    const answerOnce = async () => {
      el.querySelector<HTMLInputElement>('input[type="radio"]')!.click();
      await settle();
      button('Submit answer')!.click();
      await settle();
    };
    await answerOnce();
    expect(el.textContent).toContain('Mastery 92 → 93');
    expect(el.textContent).toContain('each correct answer is worth 1 point');

    scores = { scoreBefore: 99, scoreAfter: 99 };
    button('Next question')!.click();
    await settle();
    await answerOnce();
    expect(el.textContent).toContain('The last point to 100 needs a correct answer without hints');
  });

  it('keeps the question when an answer fails, and offers a new one if it expired', async () => {
    const api = new FakeApiClient()
      .on('POST /skill-mastery/practice/next', () => served())
      .on('POST /skill-mastery/practice/answer', () => {
        throw new ApiClientError('token-expired', 'This question has expired.');
      });
    const { el, button, settle } = await setup(api);
    el.querySelector<HTMLInputElement>('input[type="radio"]')!.click();
    await settle();
    button('Submit answer')!.click();
    await settle();

    expect(el.textContent).toContain('Which type is');
    expect(el.querySelector('.action-error')?.textContent).toContain('This question has expired.');
    expect(button('Load a new question')).toBeDefined();
  });
});

describe('PracticePage: reference and Knowledge Check', () => {
  afterEach(() => localStorage.clear());

  async function setupMode(api: FakeApiClient, mode?: string) {
    await TestBed.configureTestingModule({
      imports: [PracticePage],
      providers: [provideRouter([]), provideTestContent(), provideFakeApi(api)],
    }).compileComponents();
    const fixture = TestBed.createComponent(PracticePage);
    fixture.componentRef.setInput('technologyId', 'typescript');
    fixture.componentRef.setInput('skillId', 'primitives');
    if (mode) fixture.componentRef.setInput('mode', mode);
    const settle = async () => {
      for (let i = 0; i < 3; i++) {
        await new Promise((r) => setTimeout(r));
        await fixture.whenStable();
      }
    };
    await settle();
    const el = fixture.nativeElement as HTMLElement;
    const button = (text: string) =>
      [...el.querySelectorAll<HTMLButtonElement>('button')].find((b) =>
        b.textContent?.includes(text),
      );
    return { fixture, el, button, settle };
  }

  it('reports that the reference was opened for the question, even if closed again', async () => {
    const api = new FakeApiClient()
      .on('POST /skill-mastery/practice/next', () => served())
      .on('POST /skill-mastery/practice/answer', () => ({ ...answered, referenceUsed: true }));
    const { el, button, settle } = await setupMode(api);
    const toggle = el.querySelector<HTMLButtonElement>('[data-testid="reference-toggle"]')!;
    toggle.click();
    await settle();
    toggle.click();
    await settle();
    el.querySelector<HTMLInputElement>('input[type="radio"]')!.click();
    await settle();
    button('Submit answer')!.click();
    await settle();
    expect(api.calls.find((c) => c.route.endsWith('/answer'))?.input).toMatchObject({
      referenceUsed: true,
    });
    expect(el.textContent).toContain('You opened the reference for this question');
  });

  it('offers the skill reference, which opens with concepts, examples and docs', async () => {
    const api = new FakeApiClient().on('POST /skill-mastery/practice/next', () => served());
    const { el, settle } = await setupMode(api);
    const toggle = el.querySelector<HTMLButtonElement>('[data-testid="reference-toggle"]');
    expect(toggle).not.toBeNull();
    // Narrow test viewport: a drawer, closed until asked for.
    expect(toggle?.getAttribute('aria-expanded')).toBe('false');
    toggle!.click();
    await settle();
    const drawer = el.querySelector('[role="dialog"]');
    expect(drawer?.textContent).toContain('Type annotation');
    expect(drawer?.textContent).toContain('reduces the points for the current question');
    const tabs = [...el.querySelectorAll('[role="tab"]')].map((t) => t.textContent?.trim());
    expect(tabs).toEqual(['Concepts', 'Examples', 'Mistakes', 'API', 'Docs']);
    // Keyboard: arrow keys move between tabs.
    el.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]')!.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }),
    );
    await settle();
    expect(el.querySelector('[role="tab"][aria-selected="true"]')?.textContent).toContain(
      'Examples',
    );
    expect(el.querySelector('[role="tabpanel"]')?.textContent).toContain('Counting items');
  });

  it('suggests the lesson after a wrong answer', async () => {
    const api = new FakeApiClient()
      .on('POST /skill-mastery/practice/next', () => served())
      .on('POST /skill-mastery/practice/answer', () => ({ ...answered, result: 'incorrect' }));
    const { el, button, settle } = await setupMode(api);
    el.querySelector<HTMLInputElement>('input[type="radio"]')!.click();
    await settle();
    button('Submit answer')!.click();
    await settle();
    expect(el.querySelector('[data-testid="review-suggestions"]')?.textContent).toContain(
      'key concepts',
    );
  });

  it('runs a Knowledge Check: no hints, no reference, no results until the review', async () => {
    let answeredSoFar = 0;
    const api = new FakeApiClient()
      .on('POST /skill-mastery/practice/next', () =>
        served({ check: { checkId: TOKEN, answered: answeredSoFar, length: 2 } }),
      )
      .on('POST /skill-mastery/practice/answer', () => {
        answeredSoFar++;
        return {
          mode: 'check',
          check: {
            checkId: TOKEN,
            answered: answeredSoFar,
            length: 2,
            complete: answeredSoFar === 2,
          },
        };
      });
    const { el, button, settle, fixture } = await setupMode(api, 'check');
    const router = TestBed.inject(Router);
    const navigate = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    const play = vi.spyOn(TestBed.inject(SoundEffects), 'play').mockReturnValue(undefined);

    expect(api.calls.find((c) => c.route.endsWith('/next'))?.input).toEqual({
      skillId: 'primitives',
      mode: 'check',
    });
    expect(el.querySelector('[data-testid="check-banner"]')?.textContent).toContain(
      'Question 1 of 2',
    );
    expect(el.querySelector('[data-testid="reference-toggle"]')).toBeNull();
    expect(button('Hint')).toBeUndefined();
    expect(el.querySelector('[data-testid="mastery-score"]')).toBeNull();

    el.querySelector<HTMLInputElement>('input[type="radio"]')!.click();
    await settle();
    button('Submit and continue')!.click();
    await settle();
    expect(el.querySelector('.feedback-title')).toBeNull();
    expect(el.textContent).toContain('Answer recorded (1 of 2)');
    expect(el.querySelector('[data-testid="check-banner"]')?.textContent).toContain(
      'Question 2 of 2',
    );

    el.querySelector<HTMLInputElement>('input[type="radio"]')!.click();
    await settle();
    button('Submit and continue')!.click();
    await settle();
    expect(navigate).toHaveBeenCalledWith(['/skills', 'typescript', 'primitives', 'check', TOKEN]);
    // No sound per answer (it would give the result away), one when the check is done.
    expect(play.mock.calls).toEqual([['complete']]);
    void fixture;
  });

  it('remembers a hidden reference column', () => {
    expect(REFERENCE_PREFERENCE_KEY).toBe('practice-reference');
  });
});
