import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import type { Lesson } from '@pracstack/content-model';
import { InlineText } from '../../../shared/content/inline-text/inline-text';
import { MermaidDiagram } from '../../../shared/content/mermaid-diagram/mermaid-diagram';
import { Icon } from '../../../shared/ui/icon/icon';
import { LessonCodeSample } from './lesson-code';

/** Sections of a lesson, in reading order, with the anchor ids the table of contents uses. */
export const LESSON_SECTIONS = [
  { id: 'introduction', label: 'Introduction' },
  { id: 'concepts', label: 'Key concepts' },
  { id: 'syntax', label: 'Syntax' },
  { id: 'examples', label: 'Worked examples' },
  { id: 'mistakes', label: 'Common mistakes' },
  { id: 'api', label: 'API reference' },
  { id: 'patterns', label: 'In practice' },
  { id: 'docs', label: 'Official documentation' },
] as const;

export type LessonSectionId = (typeof LESSON_SECTIONS)[number]['id'];

/** The sections a lesson actually has (optional ones may be missing). */
export function presentSections(lesson: Lesson): (typeof LESSON_SECTIONS)[number][] {
  const has: Record<LessonSectionId, boolean> = {
    introduction: lesson.introduction.length > 0,
    concepts: lesson.concepts.length > 0,
    syntax: (lesson.syntax?.length ?? 0) > 0,
    examples: lesson.examples.length > 0,
    mistakes: lesson.mistakes.length > 0,
    api: (lesson.api?.length ?? 0) > 0,
    patterns: (lesson.patterns?.length ?? 0) > 0,
    docs: lesson.docs.length > 0,
  };
  return LESSON_SECTIONS.filter((s) => has[s.id]);
}

/**
 * A whole lesson, for reading. Everything is structured data rendered with
 * interpolation (no HTML from content), and links are official documentation
 * the content build has allow-listed.
 */
@Component({
  selector: 'app-lesson-view',
  imports: [InlineText, Icon, LessonCodeSample, MermaidDiagram],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let l = lesson();
    @for (section of sections(); track section.id) {
      <section
        [attr.id]="idPrefix() + section.id"
        [attr.aria-labelledby]="idPrefix() + section.id + '-h'"
      >
        <h2 [attr.id]="idPrefix() + section.id + '-h'">{{ section.label }}</h2>
        @switch (section.id) {
          @case ('introduction') {
            @for (block of l.introduction; track $index) {
              @switch (block.kind) {
                @case ('paragraph') {
                  <p><app-inline-text [text]="block.text" /></p>
                }
                @case ('list') {
                  <ul>
                    @for (item of block.items; track $index) {
                      <li><app-inline-text [text]="item" /></li>
                    }
                  </ul>
                }
                @case ('code') {
                  <app-lesson-code [code]="block.code" [caption]="block.caption" />
                }
                @case ('diagram') {
                  <app-mermaid-diagram [source]="block.mermaid" [caption]="block.caption" />
                }
                @case ('note') {
                  <p class="note" [class.warning]="block.tone === 'warning'">
                    <app-icon [name]="block.tone === 'warning' ? 'warning' : 'info'" [size]="16" />
                    <span>
                      <strong>{{ block.tone === 'warning' ? 'Watch out' : 'Tip' }}:</strong>
                      <app-inline-text [text]="block.text" />
                    </span>
                  </p>
                }
              }
            }
          }
          @case ('concepts') {
            <dl class="concepts">
              @for (c of l.concepts; track c.term) {
                <div>
                  <dt><app-inline-text [text]="c.term" /></dt>
                  <dd>
                    <app-inline-text [text]="c.text" />
                    @if (c.code) {
                      <app-lesson-code [code]="c.code" />
                    }
                  </dd>
                </div>
              }
            </dl>
          }
          @case ('syntax') {
            @for (s of l.syntax ?? []; track s.title) {
              <h3><app-inline-text [text]="s.title" /></h3>
              @if (s.text) {
                <p><app-inline-text [text]="s.text" /></p>
              }
              <app-lesson-code [code]="s.code" />
            }
          }
          @case ('examples') {
            @for (e of l.examples; track e.title; let i = $index) {
              <article class="example">
                <h3>Example {{ i + 1 }}: <app-inline-text [text]="e.title" /></h3>
                <p class="goal"><strong>Goal:</strong> <app-inline-text [text]="e.goal" /></p>
                <app-lesson-code [code]="e.code" />
                <ol class="steps">
                  @for (step of e.steps; track $index) {
                    <li><app-inline-text [text]="step" /></li>
                  }
                </ol>
              </article>
            }
          }
          @case ('mistakes') {
            @for (m of l.mistakes; track m.title) {
              <article class="mistake">
                <h3><app-inline-text [text]="m.title" /></h3>
                <p><app-inline-text [text]="m.text" /></p>
                @if (m.wrong) {
                  <p class="label wrong"><app-icon name="error-circle" [size]="14" /> Instead of</p>
                  <app-lesson-code [code]="m.wrong" />
                }
                @if (m.right) {
                  <p class="label right"><app-icon name="check-circle" [size]="14" /> Write</p>
                  <app-lesson-code [code]="m.right" />
                }
              </article>
            }
          }
          @case ('api') {
            <dl class="api">
              @for (a of l.api ?? []; track a.name) {
                <div>
                  <dt>
                    <code>{{ a.name }}</code>
                  </dt>
                  <dd>
                    @if (a.signature) {
                      <code class="signature">{{ a.signature }}</code>
                    }
                    <app-inline-text [text]="a.summary" />
                  </dd>
                </div>
              }
            </dl>
          }
          @case ('patterns') {
            @for (p of l.patterns ?? []; track p.title) {
              <h3><app-inline-text [text]="p.title" /></h3>
              <p><app-inline-text [text]="p.text" /></p>
              @if (p.code) {
                <app-lesson-code [code]="p.code" />
              }
            }
          }
          @case ('docs') {
            <ul class="docs">
              @for (d of l.docs; track d.url) {
                <li>
                  <a [href]="d.url" target="_blank" rel="noopener noreferrer"
                    >{{ d.title }} <app-icon name="external" [size]="12" /><span class="sr-only">
                      (opens in a new tab)</span
                    ></a
                  >
                </li>
              }
            </ul>
          }
        }
      </section>
    }
  `,
  styles: `
    :host {
      display: block;
      line-height: 1.6;
    }
    section + section {
      margin-top: var(--space-5);
      padding-top: var(--space-4);
      border-top: 1px solid var(--color-border-divider);
    }
    h2 {
      margin: 0 0 var(--space-2);
      font-size: var(--font-size-lg);
    }
    h3 {
      margin: var(--space-3) 0 var(--space-1);
      font-size: var(--font-size-base);
    }
    p {
      margin: 0 0 var(--space-2);
    }
    ul,
    ol {
      margin: 0 0 var(--space-2);
      padding-left: var(--space-5);
    }
    .note {
      display: flex;
      gap: var(--space-2);
      padding: var(--space-2) var(--space-3);
      border-left: 3px solid var(--color-info);
      background: var(--color-info-bg);
    }
    .note.warning {
      border-left-color: var(--color-warning);
      background: var(--color-warning-bg, var(--color-info-bg));
    }
    .concepts,
    .api {
      display: grid;
      gap: var(--space-2);
      margin: 0;
    }
    .concepts dt,
    .api dt {
      font-weight: var(--font-weight-bold);
    }
    .concepts dd,
    .api dd {
      margin: 0;
    }
    .signature {
      display: block;
      margin-bottom: 2px;
      color: var(--color-text-secondary);
      font-size: 13px;
      overflow-wrap: anywhere;
    }
    .example,
    .mistake {
      margin-bottom: var(--space-3);
    }
    .goal {
      color: var(--color-text-secondary);
    }
    .steps li + li {
      margin-top: 2px;
    }
    .label {
      display: flex;
      align-items: center;
      gap: 4px;
      margin: var(--space-2) 0 0;
      font-size: var(--font-size-sm);
      font-weight: var(--font-weight-bold);
    }
    .label.wrong {
      color: var(--color-error);
    }
    .label.right {
      color: var(--color-success);
    }
    .docs a {
      display: inline-flex;
      align-items: center;
      gap: 4px;
    }
  `,
})
export class LessonView {
  readonly lesson = input.required<Lesson>();
  /** Prefix for section anchor ids (unique per page). */
  readonly idPrefix = input('lesson-');
  protected readonly sections = computed(() => presentSections(this.lesson()));
}
