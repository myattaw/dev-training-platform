import {
  ChangeDetectionStrategy,
  Component,
  type ElementRef,
  input,
  output,
  viewChild,
} from '@angular/core';

/**
 * Suggests reading a skill's lesson before the first practice. Native
 * `<dialog>`: focus trap, Escape and an inert background for free. Escape or
 * the backdrop just closes it; only the two buttons navigate.
 */
@Component({
  selector: 'app-lesson-first-dialog',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <!-- Backdrop click is a mouse shortcut for Escape, which <dialog> already handles natively. -->
    <!-- eslint-disable-next-line @angular-eslint/template/click-events-have-key-events, @angular-eslint/template/interactive-supports-focus -->
    <dialog
      #dialog
      aria-labelledby="lesson-first-heading"
      aria-describedby="lesson-first-body"
      data-testid="lesson-first-dialog"
      (click)="onBackdropClick($event)"
    >
      <form method="dialog">
        <h2 id="lesson-first-heading">Read the lesson first?</h2>
        <p id="lesson-first-body" class="body">
          You haven't opened the lesson for {{ skillName() }} yet. It takes about
          {{ readingMinutes() }} min and covers what the questions ask about. During practice, you
          can still open it as a reference, but that reduces the points for the question.
        </p>
        <div class="actions">
          <button type="submit" class="btn" value="practice" (click)="practice.emit()">
            Practice anyway
          </button>
          <button
            type="submit"
            class="btn btn--primary"
            value="lesson"
            autofocus
            (click)="readLesson.emit()"
          >
            Read lesson
          </button>
        </div>
      </form>
    </dialog>
  `,
  styles: `
    dialog {
      width: min(460px, calc(100vw - 32px));
      padding: 0;
      border: 1px solid var(--color-border);
      border-radius: var(--radius-md);
      background: var(--color-surface);
      color: var(--color-text);
      box-shadow: var(--shadow-popover);
    }
    dialog::backdrop {
      background: rgb(15 23 42 / 0.35);
    }
    form {
      padding: var(--space-5);
    }
    h2 {
      font-size: var(--font-size-lg);
    }
    .body {
      margin: var(--space-2) 0 0;
      color: var(--color-text-secondary);
    }
    .actions {
      display: flex;
      justify-content: flex-end;
      gap: var(--space-2);
      margin-top: var(--space-5);
    }
  `,
})
export class LessonFirstDialog {
  readonly skillName = input.required<string>();
  readonly readingMinutes = input.required<number>();
  readonly readLesson = output<void>();
  readonly practice = output<void>();

  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');

  open(): void {
    this.dialog().nativeElement.showModal();
  }

  protected onBackdropClick(event: MouseEvent): void {
    if (event.target === this.dialog().nativeElement) this.dialog().nativeElement.close('cancel');
  }
}
