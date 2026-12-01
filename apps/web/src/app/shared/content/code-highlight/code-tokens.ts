import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import type { CodeLanguage } from '@pracstack/content-model';
import { highlight } from './highlight';

/**
 * Syntax-highlighted code, for use inside `<pre><code>`. Every run is text
 * interpolation, never HTML. Token colors are global (styles/code-highlight.css)
 * so other code views, such as fill-in-blank templates, can share them.
 */
@Component({
  selector: 'app-code-tokens',
  changeDetection: ChangeDetectionStrategy.OnPush,
  // Kept on one line: whitespace between the runs would show up in the code.
  // prettier-ignore
  template: `@for (t of tokens(); track $index) {@if (t.kind) {<span [class]="'tok-' + t.kind">{{ t.text }}</span>} @else {{{ t.text }}}}`,
})
export class CodeTokens {
  readonly source = input.required<string>();
  readonly language = input<CodeLanguage>('text');
  protected readonly tokens = computed(() => highlight(this.source(), this.language()));
}
