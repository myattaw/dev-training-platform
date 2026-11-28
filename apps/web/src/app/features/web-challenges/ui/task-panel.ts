import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import type { WebTask } from '@pracstack/content-model';
import { InlineText } from '../../../shared/content/inline-text/inline-text';
import { Icon } from '../../../shared/ui/icon/icon';

/** What the tests last said about a task (never "done" because something was typed). */
export type TaskStatus = 'verified' | 'failing' | 'not-run';

const STATUS_LABELS: Readonly<Record<TaskStatus, string>> = {
  verified: 'Verified by tests',
  failing: 'A test for this task fails',
  'not-run': 'Not verified yet',
};

/**
 * The assignment checklist: each task names its file and editable region,
 * opens it on click, lists what counts as done, and offers three hints one
 * at a time (idea → APIs → implementation guidance). A task shows as verified
 * only when the tests named in its metadata passed in the latest run that
 * included them. In timed (interview) sessions the third hint is not offered.
 */
@Component({
  selector: 'app-task-panel',
  imports: [Icon, InlineText],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <p class="summary text-secondary">
      {{ verifiedCount() }} of {{ tasks().length }} tasks verified by tests · <kbd>Alt</kbd>+<kbd
        >]</kbd
      >
      next TODO
    </p>
    <ol class="tasks">
      @for (task of tasks(); track task.id; let i = $index) {
        <li
          class="task"
          [class.open]="expanded() === task.id"
          [class.active]="active() === task.id"
        >
          <div class="head">
            <span
              class="status"
              [class]="'status ' + statusOf(task.id)"
              [attr.title]="statusLabel(task.id)"
            >
              <app-icon
                [name]="
                  statusOf(task.id) === 'verified'
                    ? 'check-circle'
                    : statusOf(task.id) === 'failing'
                      ? 'error-circle'
                      : 'not-started'
                "
              />
              <span class="sr-only">{{ statusLabel(task.id) }}</span>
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
            </button>
          </div>
          @if (expanded() === task.id) {
            <div class="body">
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
                <p class="refs">
                  Reference:
                  @for (r of task.references; track r) {
                    <button
                      type="button"
                      class="btn btn--link btn--sm"
                      (click)="openReference.emit(r)"
                    >
                      {{ referenceTitle()(r) }}
                    </button>
                  }
                </p>
              }
              <p class="verified text-secondary">
                {{ statusLabel(task.id) }} ({{ task.verifiedBy.length }}
                {{ task.verifiedBy.length === 1 ? 'test' : 'tests' }}: {{ verifiedByLabel(task) }})
              </p>
            </div>
          }
        </li>
      }
    </ol>
  `,
  styles: `
    :host {
      display: block;
      font-size: var(--font-size-sm);
    }
    .summary {
      margin: 0 0 var(--space-2);
    }
    .tasks {
      margin: 0;
      padding: 0;
      list-style: none;
    }
    .task {
      border-bottom: 1px solid var(--color-border-divider);
    }
    .task.active .title {
      color: var(--color-primary);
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
    .status.verified {
      color: var(--color-success, #1d8102);
    }
    .status.failing {
      color: var(--color-error, #d13212);
    }
    .title {
      flex: 1;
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
    .where {
      display: block;
      font-weight: normal;
      font-size: var(--font-size-xs, 12px);
    }
    .body {
      padding: 0 0 var(--space-2) 24px;
    }
    .body p,
    .body ul {
      margin: 0 0 var(--space-2);
    }
    .body ul {
      padding-left: var(--space-4);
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
    .refs .btn {
      padding-inline: 4px;
    }
    .note,
    .verified,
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
  readonly status = input<ReadonlyMap<string, TaskStatus>>(new Map());
  /** Timed (interview) session: fewer hints. */
  readonly timed = input(false);
  /** The task whose region holds the cursor. */
  readonly active = input<string | undefined>(undefined);
  readonly referenceTitle = input<(id: string) => string>((id) => id);

  readonly openTask = output<WebTask>();
  readonly openReference = output<string>();

  protected readonly expanded = signal<string | undefined>(undefined);
  private readonly hints = signal<ReadonlyMap<string, number>>(new Map());

  protected readonly hintLimit = computed(() => (this.timed() ? 2 : 3));
  protected readonly verifiedCount = computed(
    () => this.tasks().filter((t) => this.status().get(t.id) === 'verified').length,
  );

  protected statusOf(id: string): TaskStatus {
    return this.status().get(id) ?? 'not-run';
  }

  protected statusLabel(id: string): string {
    return STATUS_LABELS[this.statusOf(id)];
  }

  protected verifiedByLabel(task: WebTask): string {
    return task.verifiedBy
      .map((v) => (v.startsWith('hidden:') ? `hidden ${v.slice(7)} tests` : v))
      .join(', ');
  }

  protected fileName(path: string): string {
    return path.slice(path.lastIndexOf('/') + 1);
  }

  protected select(task: WebTask): void {
    this.expanded.set(this.expanded() === task.id ? undefined : task.id);
    this.openTask.emit(task);
  }

  /** Expands a task (e.g. when the cursor moves into its region). */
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
