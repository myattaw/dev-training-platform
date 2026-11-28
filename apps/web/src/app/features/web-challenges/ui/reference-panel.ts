import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  input,
  output,
  signal,
} from '@angular/core';
import type { WebProjectFile, WebReferenceTopic } from '@pracstack/content-model';
import { InlineText } from '../../../shared/content/inline-text/inline-text';
import { Icon } from '../../../shared/ui/icon/icon';
import { parseClass } from '../editor/members';
import { projectSymbols } from '../editor/project-symbols';

/** A provided class of the project, summarized from its source (read-only files only). */
interface ProjectClass {
  readonly name: string;
  readonly path: string;
  readonly kind: string;
  readonly members: readonly string[];
}

const SOURCE_LABELS: Readonly<Record<WebReferenceTopic['source'], string>> = {
  framework: 'Framework',
  project: 'Provided by PracStack',
  language: 'Language',
};

/**
 * The assignment's reference panel: framework APIs, HTTP status codes and the
 * project's provided code, written for this assignment (generic examples, never
 * the solution), searchable and grouped by section, with links to the
 * official documentation. A "Project code" section lists the provided
 * read-only classes and their public members, read from the project itself.
 */
@Component({
  selector: 'app-reference-panel',
  imports: [Icon, InlineText],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="search">
      <app-icon name="search" />
      <input
        type="search"
        class="input input--sm"
        placeholder="Search the reference (e.g. created, 409, PathVariable)"
        aria-label="Search the reference"
        [value]="query()"
        (input)="query.set($any($event.target).value)"
      />
    </div>
    @if (sections().length === 0 && classes().length === 0) {
      <p class="text-secondary">Nothing matches “{{ query() }}”.</p>
    }
    @for (section of sections(); track section.name) {
      <section>
        <h3>{{ section.name }}</h3>
        @for (topic of section.topics; track topic.id) {
          <details
            [open]="focus() === topic.id || query().length > 1"
            [attr.id]="'ref-' + topic.id"
          >
            <summary>
              {{ topic.title }}
              <span class="source text-secondary">{{ sourceLabel(topic) }}</span>
            </summary>
            <p><app-inline-text [text]="topic.summary" /></p>
            @if (topic.signatures?.length) {
              <pre class="code">{{
                topic.signatures?.join(
                  '
'
                )
              }}</pre>
            }
            @if (topic.example) {
              <p class="label text-secondary">Example (generic)</p>
              <pre class="code">{{ topic.example }}</pre>
            }
            @if (topic.docUrl) {
              <a [href]="topic.docUrl" target="_blank" rel="noopener noreferrer" class="doc">
                Official documentation <app-icon name="external" />
              </a>
            }
          </details>
        }
      </section>
    }
    @if (classes().length > 0) {
      <section>
        <h3>Project code (read-only, provided)</h3>
        @for (c of classes(); track c.path + c.name) {
          <details>
            <summary>
              {{ c.kind }} {{ c.name }}
              <button type="button" class="btn btn--link btn--sm" (click)="openFile.emit(c.path)">
                {{ c.path }}
              </button>
            </summary>
            @if (c.members.length > 0) {
              <pre class="code">{{
                c.members.join(
                  '
'
                )
              }}</pre>
            }
          </details>
        }
      </section>
    }
  `,
  styles: `
    :host {
      display: block;
      font-size: var(--font-size-sm);
    }
    .search {
      position: sticky;
      top: 0;
      display: flex;
      align-items: center;
      gap: var(--space-2);
      padding-bottom: var(--space-2);
      background: var(--color-surface);
    }
    .search input {
      flex: 1;
      max-width: 420px;
    }
    h3 {
      margin: var(--space-3) 0 var(--space-1);
      font-size: var(--font-size-sm);
      color: var(--color-text-secondary);
      text-transform: uppercase;
      letter-spacing: 0.03em;
    }
    details {
      border-bottom: 1px solid var(--color-border-divider);
      padding: 4px 0;
    }
    summary {
      cursor: pointer;
      font-weight: var(--font-weight-bold);
    }
    .source {
      margin-left: var(--space-2);
      font-weight: normal;
      font-size: var(--font-size-xs, 12px);
    }
    details p {
      margin: var(--space-1) 0;
    }
    .label {
      margin-bottom: 2px;
      font-size: var(--font-size-xs, 12px);
    }
    .code {
      margin: 0 0 var(--space-2);
      padding: 6px 8px;
      overflow-x: auto;
      background: var(--color-surface-muted);
      font-size: 12px;
      line-height: 1.5;
    }
    .doc {
      display: inline-flex;
      align-items: center;
      gap: 4px;
    }
  `,
})
export class ReferencePanel {
  readonly topics = input.required<readonly WebReferenceTopic[]>();
  readonly files = input<readonly WebProjectFile[]>([]);
  /** A topic to open and scroll to (e.g. from a task's reference link). */
  readonly focusTopic = input<string | undefined>(undefined);
  readonly openFile = output<string>();

  protected readonly query = signal('');
  protected readonly focus = signal<string | undefined>(undefined);

  constructor() {
    effect(() => {
      const id = this.focusTopic();
      if (!id) return;
      this.query.set('');
      this.focus.set(id);
      setTimeout(() => document.getElementById(`ref-${id}`)?.scrollIntoView({ block: 'nearest' }));
    });
  }

  private readonly matches = (text: string) => {
    const q = this.query().trim().toLowerCase();
    return q.length === 0 || text.toLowerCase().includes(q);
  };

  protected readonly sections = computed(() => {
    const groups = new Map<string, WebReferenceTopic[]>();
    for (const t of this.topics()) {
      const text = [t.title, t.summary, t.section, ...(t.signatures ?? []), t.example ?? ''].join(
        ' ',
      );
      if (!this.matches(text)) continue;
      const list = groups.get(t.section) ?? [];
      list.push(t);
      groups.set(t.section, list);
    }
    return [...groups].map(([name, topics]) => ({ name, topics }));
  });

  /** Provided (read-only, not configuration) classes and their public members. */
  private readonly provided = computed<readonly ProjectClass[]>(() => {
    const files = Object.fromEntries(this.files().map((f) => [f.path, f.content]));
    const readOnly = new Set(
      this.files()
        .filter((f) => f.access === 'read-only')
        .map((f) => f.path),
    );
    return projectSymbols(files)
      .symbols.filter((s) => readOnly.has(s.path) && !s.nested)
      .map((s) => {
        const info = parseClass(s.path, files[s.path] ?? '', s.name);
        const members = (info?.members ?? [])
          .filter((m) => !m.isPrivate && m.kind !== 'type')
          .map((m) =>
            m.kind === 'method'
              ? `${m.isStatic ? 'static ' : ''}${m.type} ${m.name}(${m.params})`
              : `${m.isStatic ? 'static ' : ''}${m.type} ${m.name}`.trim(),
          );
        return { name: s.name, path: s.path, kind: info?.keyword ?? s.kind, members };
      });
  });

  protected readonly classes = computed(() =>
    this.provided().filter((c) => this.matches([c.name, c.path, ...c.members].join(' '))),
  );

  protected sourceLabel(topic: WebReferenceTopic): string {
    return SOURCE_LABELS[topic.source];
  }
}
