import {
  afterRenderEffect,
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  type ElementRef,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import type { Roadmap } from '@pracstack/content-model';

/** How a topic is doing for this learner. */
export type TopicState = 'not-started' | 'in-progress' | 'mastered' | 'coming-soon';

export interface RoadmapTopicView {
  readonly id: string;
  readonly name: string;
  readonly total: number;
  readonly mastered: number;
  /** Average mastery score of its skills, 0–100. */
  readonly score: number;
  readonly state: TopicState;
}

const STATE_TEXT: Readonly<Record<TopicState, string>> = {
  'not-started': 'Not started',
  'in-progress': 'In progress',
  mastered: 'Mastered',
  'coming-soon': 'Coming soon',
};

interface Line {
  readonly key: string;
  readonly d: string;
  readonly active: boolean;
}

/**
 * A technology's learning roadmap, left to right: stages of compact topic
 * nodes (HTML buttons) with the prerequisite connections drawn behind them
 * (SVG, decorative: the same information is in the topic details, "Builds
 * on"). The layout comes from the curriculum only (buildRoadmap), so it never
 * moves as scores change. Small screens get a grouped list instead.
 *
 * Keyboard: one tab stop; arrow keys move between topics (up and down in a
 * stage, left and right between stages), Home and End go to the first and
 * last; Enter or Space selects.
 */
@Component({
  selector: 'app-learning-roadmap',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="graph" #graph role="group" [attr.aria-label]="label()">
      <svg class="lines" aria-hidden="true" [attr.width]="size().w" [attr.height]="size().h">
        <defs>
          <marker
            id="rm-arrow"
            viewBox="0 0 8 8"
            refX="7"
            refY="4"
            markerWidth="6"
            markerHeight="6"
            orient="auto"
          >
            <path d="M0,0 L8,4 L0,8 z" class="arrow" />
          </marker>
          <marker
            id="rm-arrow-active"
            viewBox="0 0 8 8"
            refX="7"
            refY="4"
            markerWidth="6"
            markerHeight="6"
            orient="auto"
          >
            <path d="M0,0 L8,4 L0,8 z" class="arrow active" />
          </marker>
        </defs>
        @for (line of lines(); track line.key) {
          <path
            [attr.d]="line.d"
            [class.active]="line.active"
            [attr.marker-end]="line.active ? 'url(#rm-arrow-active)' : 'url(#rm-arrow)'"
          />
        }
      </svg>
      <div
        class="stages"
        [class.single]="roadmap().stages.length === 1"
        [style.--stages]="roadmap().stages.length"
      >
        @for (stage of roadmap().stages; track stage.index) {
          <section class="stage" [attr.aria-labelledby]="'rm-stage-' + stage.index">
            <h3 class="stage-name" [id]="'rm-stage-' + stage.index">
              <span
                ><span class="stage-number">{{ stage.index }}</span> {{ stage.name }}</span
              >
            </h3>
            <ul class="nodes">
              @for (id of stage.topicIds; track id) {
                @let t = topic(id);
                @if (t) {
                  <li>
                    <button
                      type="button"
                      class="node"
                      [attr.data-topic]="id"
                      [class]="'node ' + t.state"
                      [class.selected]="id === selected()"
                      [class.next]="id === recommended()"
                      [attr.aria-pressed]="id === selected()"
                      [attr.tabindex]="id === tabStop() ? 0 : -1"
                      (click)="choose(id)"
                      (focus)="focusId.set(id)"
                      (keydown)="onKey($event, id)"
                    >
                      <span class="name">{{ t.name }}</span>
                      <span class="meta">
                        <span class="count">{{ t.mastered }}/{{ t.total }} mastered</span>
                        @if (id === recommended()) {
                          <span class="flag next-flag">Next</span>
                        } @else if (t.state === 'mastered') {
                          <span class="flag done-flag"
                            ><span aria-hidden="true">✓</span> Mastered</span
                          >
                        } @else if (t.state === 'coming-soon') {
                          <span class="flag soon-flag">Coming soon</span>
                        } @else if (t.state === 'in-progress') {
                          <span class="sr-only">In progress</span>
                        }
                      </span>
                      <span class="bar" aria-hidden="true"
                        ><span [style.width.%]="t.score"></span
                      ></span>
                    </button>
                  </li>
                }
              }
            </ul>
          </section>
        }
      </div>
    </div>

    @if (overflowing()) {
      <p class="scroll-hint">
        Scroll sideways to see all {{ roadmap().stages.length }} stages
        <span aria-hidden="true">→</span>
      </p>
    }

    <div class="list" [attr.aria-label]="label()" role="group">
      @for (stage of roadmap().stages; track stage.index) {
        <section class="list-stage" [attr.aria-labelledby]="'rm-list-stage-' + stage.index">
          <h3 class="stage-name" [id]="'rm-list-stage-' + stage.index">
            <span
              ><span class="stage-number">{{ stage.index }}</span> {{ stage.name }}</span
            >
          </h3>
          <ul class="list-nodes">
            @for (id of stage.topicIds; track id) {
              @let t = topic(id);
              @if (t) {
                <li>
                  <button
                    type="button"
                    class="list-node"
                    [class.selected]="id === selected()"
                    [attr.aria-pressed]="id === selected()"
                    (click)="choose(id)"
                  >
                    <span class="name">{{ t.name }}</span>
                    <span class="meta">
                      {{ t.mastered }}/{{ t.total }} mastered ·
                      {{ id === recommended() ? 'Next' : stateText[t.state] }}
                    </span>
                  </button>
                </li>
              }
            }
          </ul>
        </section>
      }
    </div>
  `,
  styles: `
    :host {
      display: block;
    }
    .graph {
      position: relative;
      overflow-x: auto;
      padding: var(--space-1) 2px var(--space-2);
    }
    .lines {
      position: absolute;
      inset: 0 auto auto 0;
      pointer-events: none;
      overflow: visible;
    }
    .lines path {
      fill: none;
      stroke: var(--color-border-strong);
      stroke-opacity: 0.45;
      stroke-width: 1.25;
    }
    .lines path.active {
      stroke: var(--color-primary);
      stroke-opacity: 1;
      stroke-width: 1.75;
    }
    .lines .arrow {
      fill: var(--color-border-strong);
      fill-opacity: 0.6;
      stroke: none;
    }
    .lines .arrow.active {
      fill: var(--color-primary);
    }
    .stages {
      position: relative;
      display: grid;
      grid-template-columns: repeat(var(--stages), minmax(124px, 210px));
      justify-content: space-between;
      column-gap: clamp(18px, 2vw, 40px);
      min-width: min-content;
    }
    .stage-name {
      display: flex;
      gap: 6px;
      align-items: flex-end;
      margin: 0 0 var(--space-2);
      line-height: 1.25;
      font-size: 11px;
      font-weight: 700;
      letter-spacing: 0.04em;
      text-transform: uppercase;
      color: var(--color-text-secondary);
    }
    /* Every stage's header is two lines tall, so the nodes of all stages line up. */
    .graph .stage-name {
      min-height: 2.5em;
    }
    .stage-number {
      color: var(--color-text-secondary);
      font-weight: 400;
    }
    .nodes,
    .list-nodes {
      display: flex;
      flex-direction: column;
      gap: 12px;
      margin: 0;
      padding: 0;
      list-style: none;
    }
    /* One stage (topics that build on nothing in each other): a row, not a column. */
    .stages.single {
      grid-template-columns: 1fr;
    }
    .stages.single .nodes {
      flex-direction: row;
      flex-wrap: wrap;
    }
    .stages.single .nodes > li {
      width: 210px;
    }
    .node {
      position: relative;
      display: flex;
      flex-direction: column;
      gap: 3px;
      width: 100%;
      min-height: 56px;
      padding: 7px 9px 9px;
      text-align: left;
      font: inherit;
      color: var(--color-text);
      background: var(--color-surface);
      border: 1px solid var(--color-border);
      border-radius: 6px;
      cursor: pointer;
    }
    .node:hover {
      border-color: var(--color-primary);
    }
    .node:focus-visible {
      outline: 2px solid var(--color-focus-ring);
      outline-offset: 2px;
    }
    .node.next {
      border-color: var(--color-primary);
      box-shadow: inset 3px 0 0 var(--color-primary);
    }
    .node.selected {
      border-color: var(--color-primary);
      background: var(--color-surface-selected);
      box-shadow: 0 0 0 1px var(--color-primary);
    }
    .node.coming-soon {
      color: var(--color-text-secondary);
      background: var(--color-surface-muted);
      border-style: dashed;
    }
    .name {
      font-size: 13px;
      font-weight: 600;
      line-height: 1.25;
    }
    .meta {
      display: flex;
      gap: 6px;
      justify-content: space-between;
      font-size: 11px;
      color: var(--color-text-secondary);
    }
    .flag {
      font-weight: 600;
      white-space: nowrap;
    }
    .next-flag {
      color: var(--color-primary);
    }
    .done-flag {
      color: var(--color-success);
    }
    .bar {
      display: block;
      height: 3px;
      background: var(--color-border-divider);
      border-radius: 2px;
      overflow: hidden;
    }
    .bar > span {
      display: block;
      height: 100%;
      background: var(--color-primary);
    }
    .node.mastered .bar > span {
      background: var(--color-success);
    }
    .list {
      display: none;
    }
    .scroll-hint {
      margin: 0;
      font-size: 11px;
      text-align: right;
      color: var(--color-text-secondary);
    }
    .list-stage + .list-stage {
      margin-top: var(--space-3);
    }
    .list-nodes {
      gap: 6px;
    }
    .list-node {
      display: flex;
      justify-content: space-between;
      gap: var(--space-2);
      width: 100%;
      padding: 8px 10px;
      font: inherit;
      text-align: left;
      color: var(--color-text);
      background: var(--color-surface);
      border: 1px solid var(--color-border);
      border-radius: 6px;
    }
    .list-node.selected {
      border-color: var(--color-primary);
      background: var(--color-surface-selected);
    }
    .list-node .meta {
      flex-shrink: 0;
    }
    @media (max-width: 640px) {
      .graph,
      .scroll-hint {
        display: none;
      }
      .list {
        display: block;
      }
    }
  `,
})
export class LearningRoadmap {
  readonly roadmap = input.required<Roadmap>();
  readonly topics = input.required<readonly RoadmapTopicView[]>();
  readonly selected = input<string | undefined>(undefined);
  readonly recommended = input<string | undefined>(undefined);
  readonly label = input('Learning roadmap');
  readonly topicSelected = output<string>();

  protected readonly stateText = STATE_TEXT;
  protected readonly focusId = signal<string | undefined>(undefined);
  protected readonly lines = signal<readonly Line[]>([]);
  protected readonly size = signal({ w: 0, h: 0 });
  /** The stages are wider than the space: the graph scrolls sideways (only it, never the page). */
  protected readonly overflowing = signal(false);
  private readonly graph = viewChild.required<ElementRef<HTMLElement>>('graph');
  private readonly byId = computed(() => new Map(this.topics().map((t) => [t.id, t])));

  constructor() {
    // Connectors follow the nodes: drawn after rendering and whenever the graph resizes.
    let observer: ResizeObserver | undefined;
    afterRenderEffect(() => {
      this.roadmap();
      this.selected();
      const el = this.graph().nativeElement;
      if (!observer && typeof ResizeObserver !== 'undefined') {
        observer = new ResizeObserver(() => this.draw());
        observer.observe(el);
      }
      this.draw();
    });
    inject(DestroyRef).onDestroy(() => observer?.disconnect());
  }

  protected topic(id: string): RoadmapTopicView | undefined {
    return this.byId().get(id);
  }

  protected choose(id: string): void {
    this.focusId.set(id);
    this.topicSelected.emit(id);
  }

  /** The node with the tab stop: the focused one, else the selected one, else the first. */
  protected readonly tabStop = computed(
    () => this.focusId() ?? this.selected() ?? this.roadmap().stages[0]?.topicIds[0],
  );

  protected onKey(event: KeyboardEvent, id: string): void {
    const stages = this.roadmap().stages.map((s) => s.topicIds);
    const s = stages.findIndex((ids) => ids.includes(id));
    const i = stages[s]?.indexOf(id) ?? 0;
    let target: string | undefined;
    switch (event.key) {
      case 'ArrowDown':
        target = stages[s]?.[i + 1];
        break;
      case 'ArrowUp':
        target = stages[s]?.[i - 1];
        break;
      case 'ArrowRight':
      case 'ArrowLeft': {
        const next = stages[s + (event.key === 'ArrowRight' ? 1 : -1)];
        target = next?.[Math.min(i, next.length - 1)];
        break;
      }
      case 'Home':
        target = stages[0]?.[0];
        break;
      case 'End':
        target = stages.at(-1)?.at(-1);
        break;
      default:
        return;
    }
    event.preventDefault();
    if (!target) return;
    this.focusId.set(target);
    this.graph()
      .nativeElement.querySelector<HTMLButtonElement>(`[data-topic="${CSS.escape(target)}"]`)
      ?.focus();
  }

  private draw(): void {
    const graph = this.graph().nativeElement;
    const box = graph.getBoundingClientRect();
    if (box.width === 0) return;
    const scrollLeft = graph.scrollLeft;
    const rect = (id: string) =>
      graph.querySelector(`[data-topic="${CSS.escape(id)}"]`)?.getBoundingClientRect();
    const selected = this.selected();
    const out: Line[] = [];
    for (const edge of this.roadmap().edges) {
      const a = rect(edge.from);
      const b = rect(edge.to);
      if (!a || !b) continue;
      const x1 = a.right - box.left + scrollLeft;
      const y1 = a.top + a.height / 2 - box.top;
      const x2 = b.left - box.left + scrollLeft - 1;
      const y2 = b.top + b.height / 2 - box.top;
      const dx = Math.max(16, (x2 - x1) / 2);
      out.push({
        key: `${edge.from}>${edge.to}`,
        d: `M${x1},${y1} C${x1 + dx},${y1} ${x2 - dx},${y2} ${x2},${y2}`,
        active: edge.from === selected || edge.to === selected,
      });
    }
    this.lines.set(out);
    this.size.set({ w: graph.scrollWidth, h: graph.scrollHeight });
    this.overflowing.set(graph.scrollWidth > graph.clientWidth + 2);
  }
}
