import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import type { ScenarioProgress } from '@pracstack/api-contracts';
import type { Scenario } from '@pracstack/content-model';
import { FIXTURE_SCENARIO, provideTestContent } from '../../../../testing/content-fixtures';
import { provideFakeApi } from '../../../../testing/fake-api';
import { MERMAID_LOADER } from '../../../shared/content/mermaid-diagram/mermaid-loader';
import { STORAGE_PREFIX } from '../../../core/browser/browser-storage';
import { designRoundKey } from '../data-access/design-round-state';
import { ScenarioService } from '../data-access/scenario.service';
import { ScenarioDetail } from './scenario-detail';

const WITH_ANSWER: Scenario = {
  ...FIXTURE_SCENARIO,
  modelAnswer: [
    { kind: 'heading', text: 'The design' },
    { kind: 'paragraph', text: 'Put a cache in front of the orders table.' },
  ],
};

const progressOf = (done: number): ScenarioProgress => ({
  scenarioId: FIXTURE_SCENARIO.id,
  tasks: FIXTURE_SCENARIO.tasks.map((t, i) => ({
    taskId: t.id,
    status: i < done ? 'done' : 'not-started',
  })),
  done,
  total: FIXTURE_SCENARIO.tasks.length,
  completed: done === FIXTURE_SCENARIO.tasks.length,
});

async function setup(scenario: Scenario, progress: ScenarioProgress) {
  const service: Partial<ScenarioService> = {
    scenario: () => Promise.resolve(scenario),
    progress: () => Promise.resolve(progress),
  };
  await TestBed.configureTestingModule({
    imports: [ScenarioDetail],
    providers: [
      provideRouter([]),
      provideTestContent(),
      provideFakeApi(),
      { provide: ScenarioService, useValue: service },
      // Model answers may hold diagrams; never load the real Mermaid in tests.
      { provide: MERMAID_LOADER, useValue: () => new Promise(() => undefined) },
    ],
  }).compileComponents();
  const fixture = TestBed.createComponent(ScenarioDetail);
  fixture.componentRef.setInput('id', scenario.id);
  const el = fixture.nativeElement as HTMLElement;
  const settle = async () => {
    await fixture.whenStable();
    await new Promise((r) => setTimeout(r));
    await fixture.whenStable();
  };
  await settle();
  const button = (text: string) =>
    [...el.querySelectorAll<HTMLButtonElement>('button')].find((b) =>
      b.textContent?.includes(text),
    );
  return { el, button, settle };
}

describe('ScenarioDetail model answer', () => {
  it('is hidden until the learner chooses to see it', async () => {
    const { el, button, settle } = await setup(WITH_ANSWER, progressOf(1));
    expect(el.textContent).toContain('Model answer');
    expect(el.textContent).toContain('best read after you have attempted the tasks');
    expect(el.textContent).not.toContain('Put a cache in front');

    button('Show the model answer')?.click();
    await settle();
    expect(el.textContent).toContain('Put a cache in front');
    expect(button('Show the model answer')).toBeUndefined();
    expect(document.activeElement?.classList.contains('model-answer')).toBe(true);
  });

  it('opens by itself once every task is done', async () => {
    const { el, button } = await setup(WITH_ANSWER, progressOf(2));
    expect(el.textContent).toContain('Put a cache in front');
    expect(button('Show the model answer')).toBeUndefined();
  });

  it('is not shown for scenarios without one', async () => {
    const { el } = await setup(FIXTURE_SCENARIO, progressOf(2));
    expect(el.textContent).toContain('Tasks');
    expect(el.textContent).not.toContain('Model answer');
  });

  it('opens once the learner finishes a design round', async () => {
    const withRound: Scenario = {
      ...WITH_ANSWER,
      designRound: {
        minutes: 30,
        prompt: [{ kind: 'paragraph', text: 'Design the orders API.' }],
        plan: [
          { phase: 'Scope', minutes: 5 },
          { phase: 'Design', minutes: 20 },
          { phase: 'Review', minutes: 5 },
        ],
        rubric: [{ criterion: 'Scope', lookFor: ['Read/write ratio'] }],
      },
    };
    localStorage.setItem(
      STORAGE_PREFIX + designRoundKey(withRound.id, withRound.version),
      JSON.stringify({
        status: 'finished',
        startedAt: 0,
        pausedMs: 0,
        finishedAt: 60_000,
        checked: [],
      }),
    );
    try {
      const { el } = await setup(withRound, progressOf(0));
      expect(el.textContent).toContain('Practice it as a timed design round');
      expect(el.textContent).toContain('You covered 0 of 1 points.');
      expect(el.textContent).toContain('Put a cache in front');
    } finally {
      localStorage.clear();
    }
  });
});
