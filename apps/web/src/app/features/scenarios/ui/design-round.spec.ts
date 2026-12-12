import { TestBed } from '@angular/core/testing';
import type { DesignRound } from '@pracstack/content-model';
import { STORAGE_PREFIX } from '../../../core/browser/browser-storage';
import { MERMAID_LOADER } from '../../../shared/content/mermaid-diagram/mermaid-loader';
import {
  designRoundKey,
  elapsedMs,
  finishRound,
  formatClock,
  pauseRound,
  phaseIndexAt,
  resumeRound,
  startRound,
} from '../data-access/design-round-state';
import { DesignRoundPanel } from './design-round';

const MIN = 60_000;

const DESIGN: DesignRound = {
  minutes: 30,
  prompt: [{ kind: 'paragraph', text: 'Design a URL shortener.' }],
  plan: [
    { phase: 'Requirements', minutes: 5 },
    { phase: 'High-level design', minutes: 15 },
    { phase: 'Deep dive', minutes: 10 },
  ],
  rubric: [
    { criterion: 'Requirements', lookFor: ['Read/write ratio', 'Link expiry'] },
    { criterion: 'Storage', lookFor: ['Key-value store', 'Unique short codes', 'Replication'] },
  ],
};

const STORED_KEY = STORAGE_PREFIX + designRoundKey('design-url-shortener', 1);

describe('design round state', () => {
  it('computes time from timestamps, excluding pauses', () => {
    let r = startRound(0);
    expect(elapsedMs(r, 4 * MIN)).toBe(4 * MIN);
    r = pauseRound(r, 4 * MIN);
    expect(elapsedMs(r, 60 * MIN)).toBe(4 * MIN);
    r = resumeRound(r, 10 * MIN);
    expect(r.pausedMs).toBe(6 * MIN);
    expect(elapsedMs(r, 12 * MIN)).toBe(6 * MIN);
    r = finishRound(r, 12 * MIN, DESIGN);
    expect(r.status).toBe('finished');
    expect(elapsedMs(r, 99 * MIN)).toBe(6 * MIN);
  });

  it('caps a finished round at the time on the clock', () => {
    const r = finishRound(startRound(0), 90 * MIN, DESIGN);
    expect(elapsedMs(r, 100 * MIN)).toBe(30 * MIN);
  });

  it('finds the phase for the elapsed time', () => {
    expect(phaseIndexAt(DESIGN.plan, 0)).toBe(0);
    expect(phaseIndexAt(DESIGN.plan, 5 * MIN - 1)).toBe(0);
    expect(phaseIndexAt(DESIGN.plan, 5 * MIN)).toBe(1);
    expect(phaseIndexAt(DESIGN.plan, 20 * MIN)).toBe(2);
    expect(phaseIndexAt(DESIGN.plan, 99 * MIN)).toBe(2);
  });

  it('formats the clock as mm:ss, rounding up', () => {
    expect(formatClock(30 * MIN)).toBe('30:00');
    expect(formatClock(61_001)).toBe('01:02');
    expect(formatClock(1)).toBe('00:01');
    expect(formatClock(-5)).toBe('00:00');
  });
});

describe('DesignRoundPanel', () => {
  beforeEach(() => {
    // Only the interval and the clock are faked; Angular's scheduling stays real.
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'Date'] });
    vi.setSystemTime(new Date('2026-12-12T10:00:00Z'));
  });
  afterEach(() => {
    vi.useRealTimers();
    localStorage.clear();
  });

  function create() {
    TestBed.configureTestingModule({
      providers: [{ provide: MERMAID_LOADER, useValue: () => new Promise(() => undefined) }],
    });
    const fixture = TestBed.createComponent(DesignRoundPanel);
    fixture.componentRef.setInput('scenarioId', 'design-url-shortener');
    fixture.componentRef.setInput('version', 1);
    fixture.componentRef.setInput('design', DESIGN);
    let finished = 0;
    fixture.componentInstance.finished.subscribe(() => finished++);
    const el = fixture.nativeElement as HTMLElement;
    const render = async () => {
      fixture.detectChanges();
      await fixture.whenStable();
    };
    const advance = async (ms: number) => {
      vi.advanceTimersByTime(ms);
      await render();
    };
    const button = (text: string) =>
      [...el.querySelectorAll<HTMLButtonElement>('button')].find((b) =>
        b.textContent?.includes(text),
      );
    const text = (selector: string) => el.querySelector(selector)?.textContent?.trim();
    return { fixture, el, render, advance, button, text, finishedCount: () => finished };
  }

  it('shows the prompt, the plan and a Start button before the round', async () => {
    const { el, render, button } = create();
    await render();
    expect(el.textContent).toContain('Design a URL shortener.');
    expect(el.querySelectorAll('.plan li')).toHaveLength(3);
    expect(el.textContent).toContain('Nothing is graded');
    expect(button('Start the 30-minute round')).toBeDefined();
    expect(el.querySelector('.time')).toBeNull();
  });

  it('counts down, follows the plan and pauses', async () => {
    const { el, render, advance, button, text } = create();
    await render();
    button('Start')!.click();
    await render();
    expect(text('.time')).toContain('30:00');
    expect(text('.plan li.current .phase')).toBe('Requirements');

    await advance(6 * MIN);
    expect(text('.time')).toContain('24:00');
    expect(text('.plan li.current .phase')).toBe('High-level design');
    expect(el.querySelector('.plan li.current')?.getAttribute('aria-current')).toBe('step');
    expect(text('[aria-live]')).toBe('Next phase: High-level design, 15 minutes.');

    button('Pause')!.click();
    await advance(10 * MIN);
    expect(text('.time')).toContain('24:00');
    expect(el.textContent).toContain('Paused');

    button('Resume')!.click();
    await render(); // the clock starts ticking again on the next render
    await advance(MIN);
    expect(text('.time')).toContain('23:00');
  });

  it('ends when time is up and reveals the rubric', async () => {
    const { el, render, advance, button, text, finishedCount } = create();
    await render();
    button('Start')!.click();
    await render();
    await advance(30 * MIN + 500);
    expect(el.querySelector('.time')).toBeNull();
    expect(el.querySelectorAll('.rubric input[type="checkbox"]')).toHaveLength(5);
    expect(text('[aria-live]')).toContain('Time is up.');
    expect(text('.tally')).toBe('You covered 0 of 5 points.');
    expect(finishedCount()).toBe(1);
  });

  it('resumes a running round after a reload, from the saved start time', async () => {
    const first = create();
    await first.render();
    first.button('Start')!.click();
    await first.render();
    await first.advance(2 * MIN);
    first.fixture.destroy();
    TestBed.resetTestingModule();

    vi.advanceTimersByTime(3 * MIN); // the page was closed for three minutes
    const second = create();
    await second.render();
    expect(second.text('.time')).toContain('25:00');
    expect(second.text('.plan li.current .phase')).toBe('High-level design');
  });

  it('saves rubric checks and clears them on Start again', async () => {
    const first = create();
    await first.render();
    first.button('Start')!.click();
    await first.render();
    first.button('Finish early')!.click();
    await first.render();
    const boxes = first.el.querySelectorAll<HTMLInputElement>('.rubric input');
    boxes[0].click();
    boxes[3].click();
    await first.render();
    expect(first.text('.tally')).toBe('You covered 2 of 5 points.');
    expect(JSON.parse(localStorage.getItem(STORED_KEY)!).checked).toEqual(['0.0', '1.1']);
    first.fixture.destroy();
    TestBed.resetTestingModule();

    const second = create();
    await second.render();
    expect(second.finishedCount()).toBe(1);
    const restored = second.el.querySelectorAll<HTMLInputElement>('.rubric input');
    expect([...restored].map((b) => b.checked)).toEqual([true, false, false, true, false]);
    expect(second.text('.tally')).toBe('You covered 2 of 5 points.');

    second.button('Start again')!.click();
    await second.render();
    expect(localStorage.getItem(STORED_KEY)).toBeNull();
    expect(second.button('Start the 30-minute round')).toBeDefined();
  });
});
