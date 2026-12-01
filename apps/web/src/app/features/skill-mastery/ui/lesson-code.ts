import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import type { LessonCode } from '@pracstack/content-model';
import { CodeTokens } from '../../../shared/content/code-highlight/code-tokens';

const LANGUAGE_LABELS: Readonly<Record<string, string>> = {
  typescript: 'TypeScript',
  sql: 'SQL',
  html: 'HTML',
  css: 'CSS',
  csharp: 'C#',
  java: 'Java',
  python: 'Python',
  swift: 'Swift',
  yaml: 'YAML',
  json: 'JSON',
  text: '',
};

/**
 * A lesson code sample: the code, its language, and what it prints when the
 * lesson states it (checked by the content build). Rendered as text, never
 * as HTML.
 */
@Component({
  selector: 'app-lesson-code',
  imports: [CodeTokens],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <figure>
      @if (label() || caption()) {
        <figcaption>
          @if (label()) {
            <span class="lang">{{ label() }}</span>
          }
          @if (caption()) {
            <span>{{ caption() }}</span>
          }
        </figcaption>
      }
      <pre
        class="code"
        tabindex="0"
        [attr.aria-label]="(label() || 'Code') + ' sample'"
      ><code><app-code-tokens [source]="code().source" [language]="code().language" /></code></pre>
      @if (code().output !== undefined) {
        <div class="output">
          <span class="output-label">Output</span>
          <pre><code>{{ code().output === '' ? '(no output)' : code().output }}</code></pre>
        </div>
      }
    </figure>
  `,
  styles: `
    figure {
      margin: var(--space-2) 0 var(--space-3);
    }
    figcaption {
      display: flex;
      gap: var(--space-2);
      align-items: baseline;
      margin-bottom: 2px;
      color: var(--color-text-secondary);
      font-size: var(--font-size-sm);
    }
    .lang {
      font-weight: var(--font-weight-bold);
      font-size: 11px;
      text-transform: uppercase;
      letter-spacing: 0.04em;
    }
    .code {
      margin: 0;
      padding: var(--space-2) var(--space-3);
      border: 1px solid var(--color-border-divider);
      border-radius: var(--radius-sm);
      background: var(--color-surface-muted);
      overflow-x: auto;
      font-size: 13px;
      line-height: 1.5;
    }
    .code:focus-visible {
      outline: 2px solid var(--color-focus-ring);
    }
    .output {
      display: flex;
      gap: var(--space-2);
      align-items: baseline;
      margin-top: 2px;
      padding: 4px var(--space-3);
      border-left: 3px solid var(--color-success);
      background: var(--color-success-bg);
      font-size: 13px;
    }
    .output-label {
      color: var(--color-text-secondary);
      font-size: var(--font-size-sm);
    }
    .output pre {
      margin: 0;
      white-space: pre-wrap;
    }
  `,
})
export class LessonCodeSample {
  readonly code = input.required<LessonCode>();
  readonly caption = input<string>();
  protected readonly label = computed(() => LANGUAGE_LABELS[this.code().language] ?? '');
}
