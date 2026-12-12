import { isPlatformBrowser } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  inject,
  input,
  output,
  PLATFORM_ID,
  signal,
  untracked,
} from '@angular/core';
import type { DesignRound } from '@pracstack/content-model';
import { InstructionBlocks } from '../../../shared/content/instruction-blocks/instruction-blocks';
import { Panel } from '../../../shared/ui/panel/panel';
import {
  designRoundKey,
  elapsedMs,
  finishRound,
  formatClock,
  loadRound,
  pauseRound,
  phaseIndexAt,
  pointId,
  resumeRound,
  type SavedDesignRound,
  saveRound,
  startRound,
  togglePoint,
  totalMs,
  totalPoints,
} from '../data-access/design-round-state';

/** How often the clock re-reads the time. The display only changes once a second. */
const TICK_MS = 250;

/**
 * A timed, self-reviewed practice round for a design case study: the learner
 * sketches a design on paper against the clock, then checks it against a
 * rubric. Nothing is graded. The round is saved in localStorage per scenario
 * version, so a reload resumes the clock and keeps the rubric checks.
 */
@Component({
  selector: 'app-design-round',
  imports: [InstructionBlocks, Panel],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let d = design();
    @let r = round();
    <app-panel heading="Practice it as a timed design round" headingId="design-round-heading">
      <!-- Announces phase changes and the end of time only, never the seconds. -->
      <p class="sr-only" aria-live="polite" aria-atomic="true">{{ announcement() }}</p>

      @if (!r) {
        <p class="intro">
          Sketch your design on paper or a whiteboard in {{ d.minutes }} minutes, as in an
          interview. Nothing is graded: when time is up you review your design against a rubric.
        </p>
      }

      @if (r?.status !== 'finished') {
        <h3>The prompt</h3>
        <app-instruction-blocks [blocks]="d.prompt" />
      }

      @if (r && r.status !== 'finished') {
        <div class="clock" role="group" aria-label="Design round clock">
          <span class="time" [class.low]="remainingMs() < 300000">
            <span class="sr-only">Time left: </span>{{ clock() }}
          </span>
          @if (r.status === 'paused') {
            <span class="paused">Paused</span>
          }
        </div>
      }

      @if (r?.status !== 'finished') {
        <h3>Time plan</h3>
        <ol class="plan">
          @for (p of d.plan; track $index; let i = $index) {
            <li
              [class.current]="r && i === phaseIndex()"
              [class.past]="r && i < phaseIndex()"
              [attr.aria-current]="r && i === phaseIndex() ? 'step' : null"
            >
              <span class="phase">{{ p.phase }}</span>
              <span class="minutes">{{ p.minutes }} min</span>
            </li>
          }
        </ol>
      }

      @if (!r) {
        <button type="button" class="btn btn--primary" (click)="start()">
          Start the {{ d.minutes }}-minute round
        </button>
      } @else if (r.status !== 'finished') {
        <p class="actions">
          @if (r.status === 'running') {
            <button type="button" class="btn btn--sm" (click)="pause()">Pause</button>
          } @else {
            <button type="button" class="btn btn--sm btn--primary" (click)="resume()">
              Resume
            </button>
          }
          <button type="button" class="btn btn--sm" (click)="finish()">Finish early</button>
        </p>
      } @else {
        <p class="intro">
          Round over ({{ usedClock() }} used). Check each point your design covered, then compare it
          with the model answer.
        </p>
        <div class="rubric">
          @for (c of d.rubric; track $index; let ci = $index) {
            <fieldset>
              <legend>{{ c.criterion }}</legend>
              @for (item of c.lookFor; track $index; let ii = $index) {
                <label>
                  <input type="checkbox" [checked]="isChecked(ci, ii)" (change)="toggle(ci, ii)" />
                  <span>{{ item }}</span>
                </label>
              }
            </fieldset>
          }
        </div>
        <p class="tally" role="status">You covered {{ covered() }} of {{ total() }} points.</p>
        <p class="actions">
          <button type="button" class="btn btn--sm btn--primary" (click)="openModelAnswer.emit()">
            Read the model answer
          </button>
          <button type="button" class="btn btn--sm" (click)="reset()">Start again</button>
        </p>
      }
    </app-panel>
  `,
  styles: `
    :host {
      display: block;
    }
    h3 {
      margin: var(--space-3) 0 var(--space-2);
      font-size: var(--font-size-base);
    }
    .intro {
      margin: 0 0 var(--space-2);
    }
    .clock {
      display: flex;
      align-items: baseline;
      gap: var(--space-3);
      margin: var(--space-3) 0;
    }
    .time {
      font-family: var(--font-mono);
      font-size: 2rem;
      font-weight: var(--font-weight-bold);
      font-variant-numeric: tabular-nums;
    }
    .time.low {
      color: var(--color-warning);
    }
    .paused {
      color: var(--color-text-secondary);
      font-weight: var(--font-weight-bold);
    }
    .plan {
      display: grid;
      gap: var(--space-1);
      margin: 0 0 var(--space-3);
      padding: 0;
      list-style: none;
      counter-reset: phase;
    }
    .plan li {
      display: flex;
      justify-content: space-between;
      gap: var(--space-2);
      padding: var(--space-1) var(--space-2);
      border-left: 3px solid var(--color-border-divider);
    }
    .plan li.past {
      color: var(--color-text-secondary);
    }
    .plan li.current {
      border-left-color: var(--color-primary);
      background: var(--color-surface-selected);
      font-weight: var(--font-weight-bold);
    }
    .minutes {
      color: var(--color-text-secondary);
      white-space: nowrap;
    }
    .actions {
      display: flex;
      flex-wrap: wrap;
      gap: var(--space-2);
      margin: var(--space-3) 0 0;
    }
    .rubric {
      display: grid;
      gap: var(--space-3);
    }
    fieldset {
      margin: 0;
      padding: var(--space-2) var(--space-3);
      border: 1px solid var(--color-border);
      border-radius: var(--radius-sm);
    }
    legend {
      padding: 0 var(--space-1);
      font-weight: var(--font-weight-bold);
    }
    label {
      display: flex;
      align-items: flex-start;
      gap: var(--space-2);
      margin: var(--space-1) 0;
    }
    label input {
      margin-top: 4px;
    }
    .tally {
      margin: var(--space-3) 0 0;
      font-weight: var(--font-weight-bold);
    }
  `,
})
export class DesignRoundPanel {
  readonly scenarioId = input.required<string>();
  readonly version = input.required<number>();
  readonly design = input.required<DesignRound>();
  /** Emits when the round is finished (also when a finished round is restored). */
  readonly finished = output<void>();
  /** The learner asked to read the model answer. */
  readonly openModelAnswer = output<void>();

  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly key = computed(() => designRoundKey(this.scenarioId(), this.version()));

  /** The saved round for the current scenario version (undefined before Start). */
  protected readonly round = signal<SavedDesignRound | undefined>(undefined);
  /** The current time, refreshed while the clock runs. */
  private readonly now = signal(Date.now());
  protected readonly announcement = signal('');

  protected readonly elapsed = computed(() => {
    const r = this.round();
    return r ? elapsedMs(r, this.now()) : 0;
  });
  protected readonly remainingMs = computed(() =>
    Math.max(0, totalMs(this.design()) - this.elapsed()),
  );
  protected readonly clock = computed(() => formatClock(this.remainingMs()));
  protected readonly usedClock = computed(() => formatClock(this.elapsed()));
  protected readonly phaseIndex = computed(() => phaseIndexAt(this.design().plan, this.elapsed()));
  protected readonly total = computed(() => totalPoints(this.design()));
  protected readonly covered = computed(() => {
    const r = this.round();
    if (!r) return 0;
    const valid = new Set(
      this.design().rubric.flatMap((c, ci) => c.lookFor.map((_, ii) => pointId(ci, ii))),
    );
    return r.checked.filter((id) => valid.has(id)).length;
  });

  private interval: ReturnType<typeof setInterval> | undefined;

  constructor() {
    inject(DestroyRef).onDestroy(() => this.stopTicking());

    // Load the saved round whenever the scenario (or its version) changes.
    effect(() => {
      const key = this.key();
      untracked(() => {
        const saved = this.isBrowser ? loadRound(key) : undefined;
        this.now.set(Date.now());
        this.round.set(saved);
        this.announcement.set('');
        // A round that ran out while the page was closed ends now.
        if (saved?.status === 'running' && this.remainingMs() === 0) this.end('Time is up.');
        else if (saved?.status === 'finished') this.finished.emit();
      });
    });

    // Tick only while running; the interval just refreshes `now`.
    effect(() => {
      if (this.round()?.status === 'running') this.startTicking();
      else this.stopTicking();
    });

    // Announce phase changes while the clock runs (not every second).
    let lastPhase: number | undefined;
    effect(() => {
      const r = this.round();
      const phase = this.phaseIndex();
      if (r?.status !== 'running') {
        lastPhase = r ? phase : undefined;
        return;
      }
      if (lastPhase !== undefined && phase !== lastPhase) {
        const p = this.design().plan[phase];
        if (p) this.announcement.set(`Next phase: ${p.phase}, ${p.minutes} minutes.`);
      }
      lastPhase = phase;
    });
  }

  protected start(): void {
    const now = Date.now();
    this.now.set(now);
    const first = this.design().plan[0];
    this.update(startRound(now));
    this.announcement.set(
      `Round started: ${this.design().minutes} minutes.` +
        (first ? ` First phase: ${first.phase}.` : ''),
    );
  }

  protected pause(): void {
    const r = this.round();
    if (r) this.update(pauseRound(r, this.tick()));
  }

  protected resume(): void {
    const r = this.round();
    if (r) this.update(resumeRound(r, this.tick()));
  }

  protected finish(): void {
    this.end('Round finished.');
  }

  protected reset(): void {
    this.announcement.set('');
    this.update(undefined);
  }

  protected isChecked(criterion: number, item: number): boolean {
    return this.round()?.checked.includes(pointId(criterion, item)) ?? false;
  }

  protected toggle(criterion: number, item: number): void {
    const r = this.round();
    if (r) this.update(togglePoint(r, pointId(criterion, item)));
  }

  private end(message: string): void {
    const r = this.round();
    if (!r || r.status === 'finished') return;
    this.update(finishRound(r, this.tick(), this.design()));
    this.announcement.set(`${message} Review your design against the rubric.`);
    this.finished.emit();
  }

  private update(next: SavedDesignRound | undefined): void {
    this.round.set(next);
    saveRound(this.key(), next);
  }

  /** Refreshes `now` and returns it. */
  private tick(): number {
    const now = Date.now();
    this.now.set(now);
    return now;
  }

  private startTicking(): void {
    if (this.interval !== undefined || !this.isBrowser) return;
    this.interval = setInterval(() => {
      this.tick();
      if (this.remainingMs() === 0) this.end('Time is up.');
    }, TICK_MS);
  }

  private stopTicking(): void {
    if (this.interval === undefined) return;
    clearInterval(this.interval);
    this.interval = undefined;
  }
}
