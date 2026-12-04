import { ChangeDetectionStrategy, Component, computed, input, model } from '@angular/core';
import { ANSWER_LIMITS, type AnswerPayload, type RevealedAnswer } from '@pracstack/api-contracts';
import type { PredictOutputQuestion } from '@pracstack/content-model';
import { CodeTokens } from '../../../../../shared/content/code-highlight/code-tokens';
import { Icon } from '../../../../../shared/ui/icon/icon';

@Component({
  selector: 'app-predict-output',
  imports: [CodeTokens, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <pre
      class="code"
    ><code><app-code-tokens [source]="question().code.source" [language]="question().code.language" /></code></pre>
    <div class="console" [class.console--done]="revealed() !== undefined">
      <div class="console-bar">
        <app-icon name="terminal" [size]="14" />
        <label [for]="inputId()">Console output</label>
      </div>
      <textarea
        class="console-input"
        rows="3"
        spellcheck="false"
        autocomplete="off"
        autocapitalize="off"
        placeholder="Type exactly what the program prints"
        [id]="inputId()"
        [attr.aria-describedby]="inputId() + '-note'"
        [maxLength]="maxLength"
        [value]="value()"
        [readOnly]="revealed() !== undefined"
        (input)="onInput($event)"
      ></textarea>
    </div>
    <p class="note text-secondary" [id]="inputId() + '-note'">
      Type exactly what is printed. Separate lines with line breaks.
    </p>
    @if (expected(); as output) {
      <div class="console console--expected">
        <div class="console-bar">
          <app-icon name="check-circle" [size]="14" />
          <span>Expected output</span>
        </div>
        <pre class="console-text"><code>{{ output }}</code></pre>
      </div>
    }
  `,
  styles: `
    :host {
      display: block;
      --console-bg: #1b1f24;
      --console-bar: #2a3038;
      --console-text: #e6edf3;
      --console-muted: #9aa5b1;
      --console-caret: #3fb950;
    }
    .code {
      margin: 0 0 var(--space-4);
      padding: var(--space-3);
      border: 1px solid var(--color-border-divider);
      border-radius: var(--radius-sm);
      background: var(--color-surface-muted);
      overflow-x: auto;
      line-height: 20px;
    }
    /* A terminal: dark panel with a title bar, so the answer reads as program output. */
    .console {
      overflow: hidden;
      border: 1px solid #0d1117;
      border-radius: var(--radius-sm);
      background: var(--console-bg);
    }
    .console:focus-within {
      outline: 2px solid var(--color-focus-ring);
      outline-offset: 2px;
    }
    .console-bar {
      display: flex;
      align-items: center;
      gap: 6px;
      padding: 4px var(--space-3);
      background: var(--console-bar);
      color: var(--console-muted);
      font-family: var(--font-sans);
      font-size: var(--font-size-sm);
    }
    .console-bar label {
      margin: 0;
      color: inherit;
      font-weight: 600;
    }
    .console-input,
    .console-text {
      display: block;
      width: 100%;
      margin: 0;
      padding: var(--space-2) var(--space-3);
      border: 0;
      background: transparent;
      color: var(--console-text);
      font-family: var(--font-mono);
      font-size: 13px;
      font-weight: 400;
      font-variant-ligatures: none;
      line-height: 20px;
      white-space: pre-wrap;
    }
    .console-input {
      min-height: 76px;
      resize: vertical;
      caret-color: var(--console-caret);
    }
    .console-input:focus {
      outline: none;
    }
    .console-input::placeholder {
      color: var(--console-muted);
      opacity: 0.8;
    }
    .console--done .console-input {
      cursor: default;
    }
    .console--expected {
      margin-top: var(--space-4);
      border-color: var(--color-success);
    }
    .console--expected .console-bar {
      color: #7ee2a8;
    }
    .note {
      margin-top: var(--space-1);
      font-size: var(--font-size-sm);
    }
  `,
})
export class PredictOutput {
  readonly question = input.required<PredictOutputQuestion>();
  readonly answer = model<AnswerPayload | null>(null);
  readonly revealed = input<RevealedAnswer>();

  protected readonly maxLength = ANSWER_LIMITS.maxOutputLength;
  protected readonly inputId = computed(() => `output-${this.question().id}`);
  protected readonly value = computed(() => {
    const a = this.answer();
    return a?.format === 'predict-output' ? a.output : '';
  });
  protected readonly expected = computed(() => {
    const r = this.revealed();
    return r?.format === 'predict-output' ? r.output : undefined;
  });

  protected onInput(event: Event): void {
    const output = (event.target as HTMLTextAreaElement).value;
    this.answer.set(output.trim() === '' ? null : { format: 'predict-output', output });
  }
}
