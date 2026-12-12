import { isPlatformBrowser } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  effect,
  inject,
  input,
  PLATFORM_ID,
  signal,
  untracked,
} from '@angular/core';
import { DomSanitizer, type SafeHtml } from '@angular/platform-browser';
import { mediaQuery } from '../../../core/browser/media-query';
import { MERMAID_LOADER } from './mermaid-loader';

type DiagramState =
  | { readonly status: 'loading' }
  | { readonly status: 'ready'; readonly svg: SafeHtml }
  | { readonly status: 'error' };

/** Narrow screens scroll a wide diagram rather than shrink its text below this width. */
const MIN_READABLE_WIDTH = 520;

let nextId = 0;

/**
 * Mermaid's theme for the app's color scheme. The app is light-only today
 * (`color-scheme: light` in tokens.css); if it ever declares a dark scheme,
 * diagrams follow it, and the OS preference when it allows both.
 */
export function mermaidTheme(colorScheme: string, prefersDark: boolean): 'default' | 'dark' {
  const schemes = colorScheme.split(/\s+/);
  if (schemes.includes('only')) return schemes.includes('dark') ? 'dark' : 'default';
  const dark = schemes.includes('dark');
  const light = schemes.includes('light');
  return dark && (!light || prefersDark) ? 'dark' : 'default';
}

const escapeAttribute = (value: string): string =>
  value.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/**
 * Makes Mermaid's SVG one image for assistive technology, named by the
 * caption (Mermaid's own roles would expose every node and edge), and keeps
 * wide diagrams readable on narrow screens (they scroll instead).
 */
export function finishSvg(svg: string, caption: string): string {
  return svg.replace(/^\s*<svg\b([^>]*)>/, (_tag, attributes: string) => {
    const kept = attributes.replace(
      /\s(?:role|aria-roledescription|aria-label|aria-labelledby|aria-describedby)="[^"]*"/g,
      '',
    );
    // Mermaid sizes the SVG to its container (width 100%, max-width its own
    // width); a minimum width makes a wide diagram scroll on a narrow screen.
    const viewBoxWidth = Number(/\sviewBox="[-\d.]+[\s,]+[-\d.]+[\s,]+([\d.]+)/.exec(kept)?.[1]);
    const minWidth =
      viewBoxWidth > 0
        ? `min-width: ${Math.round(Math.min(viewBoxWidth, MIN_READABLE_WIDTH))}px;`
        : '';
    const sized = !minWidth
      ? kept
      : /\sstyle="/.test(kept)
        ? kept.replace(/\sstyle="/, ` style="${minWidth} `)
        : `${kept} style="${minWidth}"`;
    return `<svg${sized} role="img" aria-label="${escapeAttribute(caption)}">`;
  });
}

/**
 * A Mermaid diagram, drawn in the browser. Mermaid is loaded only when a
 * diagram is on the page. The caption is always shown (it is the text
 * alternative); while Mermaid loads only the caption shows, and if drawing
 * fails the Mermaid source is shown instead, so the figure is never blank.
 */
@Component({
  selector: 'app-mermaid-diagram',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <figure>
      @switch (state().status) {
        @case ('ready') {
          <div class="drawing" tabindex="0" [innerHTML]="svg()"></div>
        }
        @case ('error') {
          <pre class="source" tabindex="0"><code>{{ source() }}</code></pre>
          <p class="error-note">The diagram could not be drawn, so its Mermaid source is shown.</p>
        }
        @default {
          <div class="placeholder" aria-hidden="true"></div>
        }
      }
      <figcaption>{{ caption() }}</figcaption>
    </figure>
  `,
  styles: `
    :host {
      display: block;
      margin: 0 0 var(--space-4);
    }
    figure {
      margin: 0;
      max-width: 100%;
    }
    .drawing {
      max-width: 100%;
      overflow-x: auto;
      padding: var(--space-3);
      border: 1px solid var(--color-border-divider);
      border-radius: var(--radius-sm);
      background: var(--color-surface);
      text-align: center;
    }
    .placeholder {
      min-height: 120px;
      border: 1px dashed var(--color-border-divider);
      border-radius: var(--radius-sm);
      background: var(--color-surface-muted);
    }
    .source {
      margin: 0;
      padding: var(--space-3);
      border: 1px solid var(--color-border-divider);
      border-radius: var(--radius-sm);
      background: var(--color-surface-muted);
      overflow-x: auto;
      white-space: pre;
      line-height: 20px;
    }
    .error-note {
      margin: var(--space-1) 0 0;
      color: var(--color-text-secondary);
      font-size: var(--font-size-sm);
    }
    figcaption {
      margin-top: var(--space-2);
      color: var(--color-text-secondary);
      font-size: var(--font-size-sm);
      line-height: 1.5;
    }
  `,
})
export class MermaidDiagram {
  /** Mermaid source (validated by the content build: flowchart, sequenceDiagram and so on). */
  readonly source = input.required<string>();
  /** Describes the diagram in words: shown under it and used as its accessible name. */
  readonly caption = input.required<string>();

  private readonly sanitizer = inject(DomSanitizer);
  private readonly loadMermaid = inject(MERMAID_LOADER);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly prefersDark = mediaQuery('(prefers-color-scheme: dark)');

  protected readonly state = signal<DiagramState>({ status: 'loading' });
  /** Each render gets its own element id; Mermaid uses it for the SVG and its styles. */
  private readonly id = `mermaid-diagram-${nextId++}`;
  /** Ignores results of renders that a newer input or theme change superseded. */
  private generation = 0;

  constructor() {
    inject(DestroyRef).onDestroy(() => this.generation++);
    // Never draws on a server: Mermaid needs a real DOM to measure text.
    if (!this.isBrowser) return;
    effect(() => {
      const source = this.source();
      const caption = this.caption();
      const prefersDark = this.prefersDark();
      untracked(() => void this.draw(source, caption, prefersDark));
    });
  }

  protected svg(): SafeHtml | undefined {
    const s = this.state();
    return s.status === 'ready' ? s.svg : undefined;
  }

  private async draw(source: string, caption: string, prefersDark: boolean): Promise<void> {
    const generation = ++this.generation;
    if (this.state().status === 'error') this.state.set({ status: 'loading' });
    const renderId = `${this.id}-${generation}`;
    try {
      const mermaid = await this.loadMermaid();
      if (generation !== this.generation) return;
      const root = getComputedStyle(document.documentElement);
      mermaid.initialize({
        startOnLoad: false,
        // Strict: labels are sanitized, HTML tags are encoded and `click` handlers are off.
        securityLevel: 'strict',
        theme: mermaidTheme(root.colorScheme, prefersDark),
        fontFamily: getComputedStyle(document.body).fontFamily || undefined,
        // On a syntax error, throw instead of drawing Mermaid's error graphic.
        suppressErrorRendering: true,
      });
      const { svg } = await mermaid.render(renderId, source);
      if (generation !== this.generation) return;
      this.state.set({
        status: 'ready',
        // Safe to trust: this markup is the SVG Mermaid itself generated, in
        // strict mode (which sanitizes labels with DOMPurify and disables
        // interaction), from build-time-authored content that the content
        // build validated (allowed diagram types only; no `%%{` directives,
        // `click` lines or scripts). Angular's own sanitizer would strip the
        // SVG elements Mermaid needs, so it cannot be used here.
        svg: this.sanitizer.bypassSecurityTrustHtml(finishSvg(svg, caption)),
      });
    } catch {
      // Mermaid may leave its measuring element behind when it throws.
      document.getElementById(`d${renderId}`)?.remove();
      if (generation === this.generation) this.state.set({ status: 'error' });
    }
  }
}
