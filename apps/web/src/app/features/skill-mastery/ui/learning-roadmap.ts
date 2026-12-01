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

/** A topic node's box in graph coordinates, and its stage. */
interface NodeBox {
  readonly l: number;
  readonly r: number;
  readonly t: number;
  readonly b: number;
  readonly stage: number;
}

/** Room kept between a connector running past a node and the node's border. */
const LANE_MARGIN = 4;
/** Distance between connectors that share a gap. */
const LANE_SPACING = 5;

/**
 * Where a connector that skips stages can run horizontally: the free vertical
 * ranges (between nodes and below the last) that every stage it passes has.
 */
export function freeLanes(
  columns: readonly (readonly { t: number; b: number }[])[],
): [number, number][] {
  let lanes: [number, number][] = [[-Infinity, Infinity]];
  for (const boxes of columns) {
    const sorted = [...boxes].sort((a, b) => a.t - b.t);
    const free: [number, number][] = [];
    sorted.forEach((box, i) => {
      const next = sorted[i + 1];
      free.push([box.b + LANE_MARGIN, next ? next.t - LANE_MARGIN : Infinity]);
    });
    const out: [number, number][] = [];
    for (const [a1, a2] of lanes) {
      for (const [b1, b2] of free) {
        const lo = Math.max(a1, b1);
        const hi = Math.min(a2, b2);
        if (hi >= lo) out.push([lo, hi]);
      }
    }
    lanes = out;
  }
  return lanes;
}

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
      padding: var(--space-1) 2px var(--space-4);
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
      gap: 16px;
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
    const stages = this.roadmap().stages;
    const nodes = new Map<string, NodeBox>();
    stages.forEach((stage, index) => {
      for (const id of stage.topicIds) {
        const r = graph.querySelector(`[data-topic="${CSS.escape(id)}"]`)?.getBoundingClientRect();
        if (!r) continue;
        const l = r.left - box.left + scrollLeft;
        nodes.set(id, {
          l,
          r: l + r.width,
          t: r.top - box.top,
          b: r.bottom - box.top,
          stage: index,
        });
      }
    });
    const columns = stages.map((_, index) => [...nodes.values()].filter((n) => n.stage === index));
    const colLeft = (i: number) => Math.min(...(columns[i] ?? []).map((n) => n.l));
    const colRight = (i: number) => Math.max(...(columns[i] ?? []).map((n) => n.r));
    const mid = (n: NodeBox) => (n.t + n.b) / 2;

    const edges = this.roadmap()
      .edges.map((e) => ({ ...e, a: nodes.get(e.from), b: nodes.get(e.to) }))
      .filter((e): e is typeof e & { a: NodeBox; b: NodeBox } => !!e.a && !!e.b);

    // Several connectors on one side of a node get their own points, ordered by
    // where they go, so they leave and arrive side by side instead of in a bunch.
    const port = new Map<string, number>();
    const spread = (list: typeof edges, side: 'out' | 'in') => {
      const n = list.length;
      list.forEach((e, k) => {
        const node = side === 'out' ? e.a : e.b;
        const span = n > 1 ? Math.min((node.b - node.t) * 0.5, (n - 1) * 8) : 0;
        port.set(
          `${side}:${e.from}>${e.to}`,
          mid(node) - span / 2 + (n > 1 ? (span * k) / (n - 1) : 0),
        );
      });
    };
    for (const id of nodes.keys()) {
      spread(
        edges.filter((e) => e.from === id).sort((x, y) => mid(x.b) - mid(y.b)),
        'out',
      );
      spread(
        edges.filter((e) => e.to === id).sort((x, y) => mid(x.a) - mid(y.a)),
        'in',
      );
    }

    const selected = this.selected();
    const used: { y: number; from: number; to: number }[] = [];
    const out: Line[] = [];
    for (const e of edges) {
      const key = `${e.from}>${e.to}`;
      const x1 = e.a.r;
      const y1 = port.get(`out:${key}`) ?? mid(e.a);
      const x2 = e.b.l - 1;
      const y2 = port.get(`in:${key}`) ?? mid(e.b);
      let d: string;
      if (e.b.stage - e.a.stage >= 2) {
        // Skips stages: curve into a free lane, run along it past the stages in
        // between (never under a node), and curve out of it into the target.
        const passed = e.a.stage + 1;
        const last = e.b.stage - 1;
        const xa = colLeft(passed);
        const xb = colRight(last);
        const want = (y1 + y2) / 2;
        let lane = want;
        let best = Infinity;
        let range: [number, number] = [want, want];
        for (const [lo, hi] of freeLanes(columns.slice(passed, last + 1))) {
          const y = Math.min(Math.max(want, lo), hi);
          if (Math.abs(y - want) < best) {
            best = Math.abs(y - want);
            lane = y;
            range = [lo, hi];
          }
        }
        // Connectors sharing a lane run side by side.
        const clash = (y: number) =>
          used.some((u) => Math.abs(u.y - y) < LANE_SPACING && u.from < xb && xa < u.to);
        for (let step = 1; clash(lane) && step <= 6; step++) {
          const offset = Math.ceil(step / 2) * LANE_SPACING * (step % 2 ? 1 : -1);
          const y = Math.min(Math.max(lane + offset, range[0]), range[1]);
          if (!clash(y)) lane = y;
        }
        used.push({ y: lane, from: xa, to: xb });
        const m1 = (x1 + xa) / 2;
        const m2 = (xb + x2) / 2;
        d = `M${x1},${y1} C${m1},${y1} ${m1},${lane} ${xa},${lane} L${xb},${lane} C${m2},${lane} ${m2},${y2} ${x2},${y2}`;
      } else {
        const dx = Math.max(16, (x2 - x1) / 2);
        d = `M${x1},${y1} C${x1 + dx},${y1} ${x2 - dx},${y2} ${x2},${y2}`;
      }
      out.push({ key, d, active: e.from === selected || e.to === selected });
    }
    // Highlighted connectors on top of the others.
    out.sort((x, y) => Number(x.active) - Number(y.active));
    this.lines.set(out);
    this.size.set({ w: graph.scrollWidth, h: graph.scrollHeight });
    this.overflowing.set(graph.scrollWidth > graph.clientWidth + 2);
  }
}
