import {
  ChangeDetectionStrategy,
  Component,
  computed,
  type ElementRef,
  input,
  signal,
  viewChildren,
} from '@angular/core';
import type { Lesson } from '@pracstack/content-model';
import { InlineText } from '../../../shared/content/inline-text/inline-text';
import { Icon } from '../../../shared/ui/icon/icon';
import { LessonCodeSample } from './lesson-code';

type Tab = 'concepts' | 'examples' | 'mistakes' | 'api' | 'docs';

const TABS: readonly { readonly id: Tab; readonly label: string }[] = [
  { id: 'concepts', label: 'Concepts' },
  { id: 'examples', label: 'Examples' },
  { id: 'mistakes', label: 'Mistakes' },
  { id: 'api', label: 'API' },
  { id: 'docs', label: 'Docs' },
];

/** Search applies when there is enough reference material to need it. */
const SEARCH_MIN_ITEMS = 8;

/**
 * The skill's reference, beside a practice question: concepts, worked
 * examples, common mistakes, API reference and documentation links, in tabs,
 * searchable. It is the skill's lesson material (general and public), never
 * the current question's answer: lessons are checked at build time not to
 * repeat any question's code, hints or explanations.
 */
@Component({
  selector: 'app-skill-reference',
  imports: [InlineText, Icon, LessonCodeSample],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (searchable()) {
      <div class="search">
        <app-icon name="search" [size]="14" />
        <input
          type="search"
          class="input input--sm"
          placeholder="Search concepts, examples, APIs"
          aria-label="Search the reference"
          [value]="query()"
          (input)="query.set($any($event.target).value)"
        />
      </div>
    }
    @if (query().trim().length > 0) {
      <p class="results text-secondary" role="status">
        {{
          resultCount() === 0
            ? 'Nothing matches “' + query().trim() + '”.'
            : resultCount() + ' matching ' + (resultCount() === 1 ? 'entry' : 'entries')
        }}
      </p>
    } @else {
      <div class="tabs" role="tablist" aria-label="Reference sections">
        @for (t of tabs(); track t.id) {
          <button
            #tab
            type="button"
            role="tab"
            class="tab"
            [id]="'ref-tab-' + t.id"
            [attr.aria-selected]="active() === t.id"
            [attr.aria-controls]="'ref-panel-' + t.id"
            [tabIndex]="active() === t.id ? 0 : -1"
            (click)="active.set(t.id)"
            (keydown)="onTabKey($event)"
          >
            {{ t.label }}
          </button>
        }
      </div>
    }

    @let l = lesson();
    @let searching = query().trim().length > 0;
    <div
      class="body"
      [attr.role]="searching ? null : 'tabpanel'"
      [attr.id]="searching ? null : 'ref-panel-' + active()"
      [attr.aria-labelledby]="searching ? null : 'ref-tab-' + active()"
    >
      @if (show('concepts')) {
        @if (searching && concepts().length) {
          <h3>Concepts</h3>
        }
        @for (c of concepts(); track c.term) {
          <div class="item">
            <p class="term"><app-inline-text [text]="c.term" /></p>
            <p><app-inline-text [text]="c.text" /></p>
            @if (c.code) {
              <app-lesson-code [code]="c.code" />
            }
          </div>
        }
      }
      @if (show('examples')) {
        @if (searching && examples().length) {
          <h3>Examples</h3>
        }
        @for (e of examples(); track e.title) {
          <details class="item" [open]="searching || examples().length === 1">
            <summary><app-inline-text [text]="e.title" /></summary>
            <p class="text-secondary"><app-inline-text [text]="e.goal" /></p>
            <app-lesson-code [code]="e.code" />
            <ol>
              @for (step of e.steps; track $index) {
                <li><app-inline-text [text]="step" /></li>
              }
            </ol>
          </details>
        }
      }
      @if (show('mistakes')) {
        @if (searching && mistakes().length) {
          <h3>Mistakes</h3>
        }
        @for (m of mistakes(); track m.title) {
          <details class="item" [open]="searching">
            <summary><app-inline-text [text]="m.title" /></summary>
            <p><app-inline-text [text]="m.text" /></p>
            @if (m.wrong) {
              <p class="label wrong">Instead of</p>
              <app-lesson-code [code]="m.wrong" />
            }
            @if (m.right) {
              <p class="label right">Write</p>
              <app-lesson-code [code]="m.right" />
            }
          </details>
        }
      }
      @if (show('api')) {
        @if (searching && api().length) {
          <h3>API</h3>
        }
        <dl class="api">
          @for (a of api(); track a.name) {
            <div class="item">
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
      @if (show('docs')) {
        @if (searching && docs().length) {
          <h3>Docs</h3>
        }
        <ul class="docs">
          @for (d of docs(); track d.url) {
            <li>
              <a [href]="d.url" target="_blank" rel="noopener noreferrer"
                >{{ d.title }} <app-icon name="external" [size]="12" /><span class="sr-only">
                  (opens in a new tab)</span
                ></a
              >
            </li>
          }
        </ul>
        @if (!searching) {
          <p class="versions text-secondary">Written for {{ l.versions }}.</p>
        }
      }
    </div>
  `,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      min-height: 0;
      font-size: var(--font-size-sm);
      line-height: 1.55;
    }
    .search {
      display: flex;
      align-items: center;
      gap: var(--space-2);
      margin-bottom: var(--space-2);
    }
    .search input {
      flex: 1;
      min-width: 0;
    }
    .results {
      margin: 0 0 var(--space-2);
    }
    .tabs {
      display: flex;
      flex-wrap: wrap;
      gap: 2px;
      margin-bottom: var(--space-2);
      border-bottom: 1px solid var(--color-border-divider);
    }
    .tab {
      padding: 4px 8px;
      border: none;
      border-bottom: 2px solid transparent;
      background: none;
      color: var(--color-text-secondary);
      font: inherit;
      font-weight: var(--font-weight-bold);
      cursor: pointer;
    }
    .tab[aria-selected='true'] {
      border-bottom-color: var(--color-primary);
      color: var(--color-text);
    }
    .tab:focus-visible {
      outline: 2px solid var(--color-focus-ring);
      outline-offset: -2px;
    }
    .body {
      min-height: 0;
      overflow-y: auto;
    }
    h3 {
      margin: var(--space-3) 0 var(--space-1);
      color: var(--color-text-secondary);
      font-size: var(--font-size-xs);
      text-transform: uppercase;
      letter-spacing: 0.04em;
    }
    .item {
      padding: 6px 0;
      border-bottom: 1px solid var(--color-border-divider);
    }
    .item p {
      margin: 0 0 4px;
    }
    .term {
      font-weight: var(--font-weight-bold);
    }
    summary {
      cursor: pointer;
      font-weight: var(--font-weight-bold);
    }
    ol {
      margin: 0;
      padding-left: var(--space-5);
    }
    .label {
      margin: 4px 0 0;
      font-weight: var(--font-weight-bold);
    }
    .label.wrong {
      color: var(--color-error);
    }
    .label.right {
      color: var(--color-success);
    }
    .api {
      margin: 0;
    }
    .api dd {
      margin: 0;
    }
    .signature {
      display: block;
      color: var(--color-text-secondary);
      overflow-wrap: anywhere;
    }
    .docs {
      margin: 0;
      padding-left: var(--space-4);
    }
    .docs a {
      display: inline-flex;
      align-items: center;
      gap: 4px;
    }
    .versions {
      margin-top: var(--space-2);
    }
  `,
})
export class SkillReference {
  readonly lesson = input.required<Lesson>();

  protected readonly query = signal('');
  protected readonly active = signal<Tab>('concepts');
  private readonly tabButtons = viewChildren<ElementRef<HTMLButtonElement>>('tab');

  protected readonly tabs = computed(() => {
    const l = this.lesson();
    const counts: Record<Tab, number> = {
      concepts: l.concepts.length,
      examples: l.examples.length,
      mistakes: l.mistakes.length,
      api: l.api?.length ?? 0,
      docs: l.docs.length,
    };
    return TABS.filter((t) => counts[t.id] > 0);
  });

  protected readonly searchable = computed(() => {
    const l = this.lesson();
    return (
      l.concepts.length + l.examples.length + l.mistakes.length + (l.api?.length ?? 0) >=
      SEARCH_MIN_ITEMS
    );
  });

  private readonly matches = (...texts: (string | undefined)[]): boolean => {
    const q = this.query().trim().toLowerCase();
    return q === '' || texts.some((t) => t?.toLowerCase().includes(q));
  };

  protected readonly concepts = computed(() =>
    this.lesson().concepts.filter((c) => this.matches(c.term, c.text, c.code?.source)),
  );
  protected readonly examples = computed(() =>
    this.lesson().examples.filter((e) => this.matches(e.title, e.goal, e.code.source, ...e.steps)),
  );
  protected readonly mistakes = computed(() =>
    this.lesson().mistakes.filter((m) =>
      this.matches(m.title, m.text, m.wrong?.source, m.right?.source),
    ),
  );
  protected readonly api = computed(() =>
    (this.lesson().api ?? []).filter((a) => this.matches(a.name, a.signature, a.summary)),
  );
  protected readonly docs = computed(() =>
    this.lesson().docs.filter((d) => this.matches(d.title, d.url)),
  );
  protected readonly resultCount = computed(
    () =>
      this.concepts().length +
      this.examples().length +
      this.mistakes().length +
      this.api().length +
      this.docs().length,
  );

  /** While searching, every section shows its matches; otherwise only the active tab. */
  protected show(tab: Tab): boolean {
    return this.query().trim().length > 0 || this.active() === tab;
  }

  /** Arrow keys, Home and End move between tabs (WAI-ARIA tabs pattern, automatic activation). */
  protected onTabKey(event: KeyboardEvent): void {
    const tabs = this.tabs();
    const index = tabs.findIndex((t) => t.id === this.active());
    const last = tabs.length - 1;
    const next =
      event.key === 'ArrowRight'
        ? index === last
          ? 0
          : index + 1
        : event.key === 'ArrowLeft'
          ? index === 0
            ? last
            : index - 1
          : event.key === 'Home'
            ? 0
            : event.key === 'End'
              ? last
              : -1;
    if (next < 0) return;
    event.preventDefault();
    const tab = tabs[next];
    if (!tab) return;
    this.active.set(tab.id);
    this.tabButtons()[next]?.nativeElement.focus();
  }
}
