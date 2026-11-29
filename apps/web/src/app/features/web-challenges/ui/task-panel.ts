import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import type { WebTask } from '@pracstack/content-model';
import { InlineText } from '../../../shared/content/inline-text/inline-text';
import {
  progressLabel,
  type TaskState,
  type TaskView,
  taskProgress,
} from '../data-access/task-status';

const STATE_LABELS: Readonly<Record<TaskState, string>> = {
  'not-started': 'Not started',
  'not-tested': 'Not tested',
  failed: 'Failed',
  blocked: 'Cannot be verified yet',
  passing: 'Visible tests passed',
  verified: 'Verified on submission',
  stale: 'Needs retesting',
};

/**
 * The assignment checklist: each task names its file and editable region,
 * opens it on click, lists what counts as done, offers three hints one at a
 * time (idea → APIs → implementation guidance), and shows what the tests say
 * about it (../data-access/task-status.ts): not tested, failed, blocked,
 * visible tests passing, verified, or needs retesting. Icons have text
 * labels; nothing relies on color alone. In timed (interview) sessions the
 * third hint is not offered.
 */
@Component({
  selector: 'app-task-panel',
  imports: [InlineText],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="progress">
      <p class="summary">
        <strong>{{ progressText() }}</strong>
        <span class="text-secondary"> · provisional until you submit</span>
      </p>
      <div class="bar" aria-hidden="true">
        <span class="seg verified" [style.width.%]="percent().verified"></span>
        <span class="seg passing" [style.width.%]="percent().passing"></span>
      </div>
      <p class="keys text-secondary"><kbd>Alt</kbd>+<kbd>]</kbd> next TODO</p>
    </div>
    <ol class="tasks">
      @for (task of tasks(); track task.id; let i = $index) {
        @let view = viewOf(task.id);
        <li class="task" [class.open]="expanded() === task.id">
          <div class="head">
            <span class="status" [class]="'status ' + view.state" [attr.title]="view.explanation">
              <svg viewBox="0 0 16 16" aria-hidden="true">
                @switch (view.state) {
                  @case ('verified') {
                    <circle cx="8" cy="8" r="6.75" class="fill" />
                    <path d="M5.1 8.2l1.9 1.9 3.9-4.1" class="on-fill" />
                  }
                  @case ('passing') {
                    <circle cx="8" cy="8" r="6.25" />
                    <path d="M5.1 8.2l1.9 1.9 3.9-4.1" />
                  }
                  @case ('failed') {
                    <circle cx="8" cy="8" r="6.25" />
                    <path d="M5.75 5.75l4.5 4.5M10.25 5.75l-4.5 4.5" />
                  }
                  @case ('blocked') {
                    <circle cx="8" cy="8" r="6.25" />
                    <path d="M3.6 12.4l8.8-8.8" />
                  }
                  @case ('stale') {
                    <circle cx="8" cy="8" r="6.25" />
                    <path d="M8 4.75V8h2.75" />
                  }
                  @default {
                    <circle cx="8" cy="8" r="6.25" />
                  }
                }
              </svg>
              <span class="sr-only">{{ stateLabel(view.state) }}:</span>
            </span>
            <button
              type="button"
              class="title"
              [attr.aria-expanded]="expanded() === task.id"
              (click)="select(task)"
            >
              <span class="number">{{ i + 1 }}.</span> {{ task.title }}
              <span class="where text-secondary"
                >{{ fileName(task.file) }} · {{ task.region }}</span
              >
              <span class="state-line" [class]="'state-line ' + view.state">
                {{ stateLabel(view.state) }}
              </span>
            </button>
          </div>
          @if (expanded() === task.id) {
            <div class="body">
              <p class="explanation" [class]="'explanation ' + view.state">
                {{ view.explanation }}
              </p>
              <p><app-inline-text [text]="task.description" /></p>
              <h4>Done when</h4>
              <ul>
                @for (a of task.acceptance; track a) {
                  <li><app-inline-text [text]="a" /></li>
                }
              </ul>
              <p class="concepts text-secondary">Practices: {{ task.concepts.join(' · ') }}</p>
              <div class="hints">
                @for (hint of shownHints(task); track $index) {
                  <div class="hint">
                    <span class="hint-level">Hint {{ $index + 1 }}</span>
                    <app-inline-text [text]="hint" />
                  </div>
                }
                @if (revealed(task.id) < hintLimit()) {
                  <button type="button" class="btn btn--sm" (click)="revealHint(task.id)">
                    Show hint {{ revealed(task.id) + 1 }} of {{ hintLimit() }}
                  </button>
                } @else if (timed()) {
                  <p class="text-secondary note">
                    Timed session: the third hint (implementation guidance) is not available.
                  </p>
                }
              </div>
              @if (task.references.length > 0) {
                <div class="refs">
                  <span class="text-secondary">Reference:</span>
                  <ul>
                    @for (r of task.references; track r) {
                      <li>
                        <button type="button" class="link" (click)="openReference.emit(r)">
                          {{ referenceTitle()(r) }}
                        </button>
                      </li>
                    }
                  </ul>
                </div>
              }
              <div class="checks">
                <p class="text-secondary">
                  Checked by {{ visibleCount(task) }} visible
                  {{ visibleCount(task) === 1 ? 'test' : 'tests' }}
                  @if (hiddenCount(task) > 0) {
                    and hidden {{ hiddenNames(task) }} tests on submission
                  }
                </p>
                @if (canRun()) {
                  <button
                    type="button"
                    class="btn btn--sm"
                    [disabled]="busy()"
                    (click)="runTask.emit(task)"
                    title="Runs only this task's visible tests (one run, like Run tests)"
                  >
                    Run task tests
                  </button>
                }
              </div>
            </div>
          }
        </li>
      }
    </ol>
  `,
  styles: `
    :host {
      display: block;
      min-width: 0;
      font-size: var(--font-size-sm);
      overflow-wrap: anywhere;
    }
    .progress {
      margin-bottom: var(--space-2);
    }
    .summary,
    .keys {
      margin: 0 0 4px;
    }
    .keys {
      font-size: var(--font-size-xs, 12px);
    }
    .bar {
      display: flex;
      height: 6px;
      margin-bottom: 4px;
      overflow: hidden;
      border-radius: 3px;
      background: var(--color-surface-muted);
    }
    .seg.verified {
      background: var(--color-success, #1d8102);
    }
    .seg.passing {
      background: #8fcf7a;
    }
    .tasks {
      margin: 0;
      padding: 0;
      list-style: none;
    }
    .task {
      border-bottom: 1px solid var(--color-border-divider);
    }
    .head {
      display: flex;
      align-items: flex-start;
      gap: var(--space-2);
      padding: 6px 0;
    }
    .status {
      flex: none;
      padding-top: 2px;
      color: var(--color-text-secondary);
    }
    .status svg {
      display: block;
      width: 16px;
      height: 16px;
      fill: none;
      stroke: currentColor;
      stroke-width: 1.5;
      stroke-linecap: round;
      stroke-linejoin: round;
    }
    .status .fill {
      fill: currentColor;
      stroke: currentColor;
    }
    .status .on-fill {
      stroke: #fff;
      stroke-width: 1.75;
    }
    .status.verified,
    .status.passing {
      color: var(--color-success, #1d8102);
    }
    .status.failed {
      color: var(--color-error, #d13212);
    }
    .status.stale {
      color: var(--color-warning-text, #8a5a00);
    }
    .title {
      flex: 1;
      min-width: 0;
      padding: 0;
      border: 0;
      background: none;
      font: inherit;
      font-weight: var(--font-weight-bold);
      text-align: left;
      cursor: pointer;
      color: inherit;
    }
    .title:focus-visible {
      outline: 2px solid var(--color-primary);
      outline-offset: 2px;
    }
    .number {
      color: var(--color-text-secondary);
    }
    .where,
    .state-line {
      display: block;
      font-weight: normal;
      font-size: var(--font-size-xs, 12px);
    }
    .state-line.failed {
      color: var(--color-error, #d13212);
    }
    .state-line.passing,
    .state-line.verified {
      color: var(--color-success, #1d8102);
    }
    .state-line.not-tested,
    .state-line.blocked {
      color: var(--color-text-secondary);
    }
    .state-line.stale {
      color: var(--color-warning-text, #8a5a00);
    }
    .body {
      padding: 0 0 var(--space-2) 24px;
      min-width: 0;
    }
    .body p,
    .body ul {
      margin: 0 0 var(--space-2);
    }
    .body ul {
      padding-left: var(--space-4);
    }
    .explanation {
      padding: 4px 8px;
      border-left: 3px solid var(--color-border-strong);
      background: var(--color-surface-muted);
    }
    .explanation.failed {
      border-left-color: var(--color-error, #d13212);
    }
    .explanation.passing,
    .explanation.verified {
      border-left-color: var(--color-success, #1d8102);
    }
    h4 {
      margin: 0 0 4px;
      font-size: var(--font-size-sm);
    }
    .hints {
      display: grid;
      gap: var(--space-2);
      margin-bottom: var(--space-2);
      justify-items: start;
    }
    .hint {
      max-width: 100%;
      padding: 6px 8px;
      border-left: 3px solid var(--color-primary);
      background: var(--color-surface-muted);
    }
    .hint-level {
      display: block;
      font-weight: var(--font-weight-bold);
      font-size: var(--font-size-xs, 12px);
      color: var(--color-text-secondary);
    }
    .refs ul {
      display: flex;
      flex-wrap: wrap;
      gap: 2px 10px;
      margin: 2px 0 var(--space-2);
      padding: 0;
      list-style: none;
    }
    .link {
      padding: 0;
      border: 0;
      background: none;
      font: inherit;
      text-align: left;
      color: var(--color-primary);
      cursor: pointer;
      overflow-wrap: anywhere;
    }
    .link:hover {
      text-decoration: underline;
    }
    .checks {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 4px var(--space-2);
    }
    .checks p {
      margin: 0;
      font-size: var(--font-size-xs, 12px);
    }
    .note,
    .concepts {
      font-size: var(--font-size-xs, 12px);
    }
    kbd {
      font: inherit;
      padding: 0 3px;
      border: 1px solid var(--color-border);
      border-radius: 3px;
    }
  `,
})
export class TaskPanel {
  readonly tasks = input.required<readonly WebTask[]>();
  readonly views = input<ReadonlyMap<string, TaskView>>(new Map());
  /** Timed (interview) session: fewer hints. */
  readonly timed = input(false);
  /** Whether tests can run now (execution available, session not over). */
  readonly canRun = input(true);
  /** A run is in progress. */
  readonly busy = input(false);
  readonly referenceTitle = input<(id: string) => string>((id) => id);

  readonly openTask = output<WebTask>();
  readonly openReference = output<string>();
  readonly runTask = output<WebTask>();

  protected readonly expanded = signal<string | undefined>(undefined);
  private readonly hints = signal<ReadonlyMap<string, number>>(new Map());

  protected readonly hintLimit = computed(() => (this.timed() ? 2 : 3));

  /** A view for every task (not tested when none was given). */
  private readonly allViews = computed(() => {
    const views = new Map<string, TaskView>();
    for (const t of this.tasks()) views.set(t.id, this.viewOf(t.id));
    return views;
  });
  private readonly progress = computed(() => taskProgress(this.allViews()));
  protected readonly progressText = computed(() => progressLabel(this.progress()));
  protected readonly percent = computed(() => {
    const p = this.progress();
    const total = Math.max(1, p.total);
    return { verified: (p.verified / total) * 100, passing: (p.passing / total) * 100 };
  });

  protected viewOf(id: string): TaskView {
    return (
      this.views().get(id) ?? {
        state: 'not-tested',
        explanation: 'Not tested yet: run the tests.',
        visiblePassed: 0,
        visibleTotal: 0,
      }
    );
  }

  protected stateLabel(state: TaskState): string {
    return STATE_LABELS[state];
  }

  protected visibleCount(task: WebTask): number {
    return task.verifiedBy.filter((v) => !v.startsWith('hidden:')).length;
  }

  protected hiddenCount(task: WebTask): number {
    return task.verifiedBy.filter((v) => v.startsWith('hidden:')).length;
  }

  protected hiddenNames(task: WebTask): string {
    return task.verifiedBy
      .filter((v) => v.startsWith('hidden:'))
      .map((v) => v.slice(7))
      .join(', ');
  }

  protected fileName(path: string): string {
    return path.slice(path.lastIndexOf('/') + 1);
  }

  protected select(task: WebTask): void {
    this.expanded.set(this.expanded() === task.id ? undefined : task.id);
    this.openTask.emit(task);
  }

  /** Expands a task (e.g. when Next TODO lands in its region). */
  expand(id: string): void {
    this.expanded.set(id);
  }

  protected revealed(id: string): number {
    return Math.min(this.hints().get(id) ?? 0, this.hintLimit());
  }

  protected shownHints(task: WebTask): readonly string[] {
    return task.hints.slice(0, this.revealed(task.id));
  }

  protected revealHint(id: string): void {
    const next = new Map(this.hints());
    next.set(id, Math.min((next.get(id) ?? 0) + 1, this.hintLimit()));
    this.hints.set(next);
  }
}
