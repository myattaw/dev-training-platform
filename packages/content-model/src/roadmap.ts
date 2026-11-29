import type { Skill, Technology, Topic } from './skill';

/*
 * The learning roadmap of a technology: its topics in left-to-right stages,
 * with the prerequisite connections between them. Derived from the curriculum
 * only (topics, skills and their prerequisites, plus optional layout hints),
 * never from a learner's progress, so the layout never moves as scores change.
 *
 * A topic depends on another when one of its skills builds on one of the
 * other's skills. Connections are those dependencies, reduced to the direct
 * ones (A → B → C does not also draw A → C). No connection is invented.
 *
 * Layout: each topic goes in the first stage after everything it builds on
 * (and not before its `stage` hint), and a stage holds at most `maxPerStage`
 * topics (more wait for the next stage), so the roadmap stays a few nodes tall.
 * The limit grows when that would need more than `maxStages` stages. Within a
 * stage, topics are ordered by the position of what they build on (fewer
 * crossing lines), then by curriculum order. Deterministic.
 */

export interface RoadmapStage {
  /** 1-based. */
  readonly index: number;
  readonly name: string;
  /** Topic ids, top to bottom. */
  readonly topicIds: readonly string[];
}

export interface RoadmapEdge {
  readonly from: string;
  readonly to: string;
}

export interface Roadmap {
  readonly stages: readonly RoadmapStage[];
  /** Direct prerequisite connections between topics (always to a later stage). */
  readonly edges: readonly RoadmapEdge[];
  /** For each topic: the topics it builds on directly. */
  readonly buildsOn: ReadonlyMap<string, readonly string[]>;
  /** Stage index (1-based) of each topic. */
  readonly stageOf: ReadonlyMap<string, number>;
}

export interface RoadmapOptions {
  /** Most topics per stage before a stage overflows into the next (default 4). */
  readonly maxPerStage?: number;
  /** Stages beyond which the per-stage limit grows (default 6). */
  readonly maxStages?: number;
}

/** Generic stage names, by number of stages (when a technology names none of its own). */
const GENERIC_STAGES: Readonly<Record<number, readonly string[]>> = {
  1: ['Essentials'],
  2: ['Foundations', 'Applying it'],
  3: ['Foundations', 'Core concepts', 'Advanced'],
  4: ['Foundations', 'Core concepts', 'Applications', 'Advanced'],
  5: ['Foundations', 'Core concepts', 'Applications', 'Advanced', 'Professional practice'],
  6: [
    'Foundations',
    'Core concepts',
    'Applications',
    'Intermediate',
    'Advanced',
    'Professional practice',
  ],
};

export function stageNames(count: number, own?: readonly string[]): string[] {
  if (own && own.length === count) return [...own];
  return [...(GENERIC_STAGES[count] ?? Array.from({ length: count }, (_, i) => `Stage ${i + 1}`))];
}

/** Topic → topics it depends on (direct and indirect), from skill prerequisites. */
function dependencies(
  topics: readonly Topic[],
  skills: readonly Pick<Skill, 'id' | 'topicId' | 'prerequisites'>[],
): Map<string, Set<string>> {
  const topicOf = new Map(skills.map((s) => [s.id, s.topicId]));
  const deps = new Map(topics.map((t) => [t.id, new Set<string>()]));
  for (const skill of skills) {
    for (const pre of skill.prerequisites ?? []) {
      const from = topicOf.get(pre);
      if (from && from !== skill.topicId && deps.has(from)) deps.get(skill.topicId)?.add(from);
    }
  }
  return deps;
}

export function buildRoadmap(
  technology: Pick<Technology, 'roadmapStages'>,
  topics: readonly Topic[],
  skills: readonly Pick<Skill, 'id' | 'topicId' | 'prerequisites'>[],
  options: RoadmapOptions = {},
): Roadmap {
  const maxStages = options.maxStages ?? 6;
  const order = new Map(topics.map((t, i) => [t.id, i]));
  const deps = dependencies(topics, skills);

  // A topic graph from content is acyclic (skill prerequisites point to earlier skills);
  // a cycle would be a content error, and is broken here by curriculum order.
  for (const [to, froms] of deps) {
    for (const from of [...froms]) {
      if ((order.get(from) ?? 0) > (order.get(to) ?? 0) && deps.get(from)?.has(to))
        froms.delete(from);
    }
  }

  // Transitive closure, then the direct dependencies (transitive reduction).
  const reach = new Map<string, Set<string>>();
  const closure = (id: string, seen = new Set<string>()): Set<string> => {
    const known = reach.get(id);
    if (known) return known;
    const all = new Set<string>();
    if (seen.has(id)) return all;
    seen.add(id);
    for (const d of deps.get(id) ?? []) {
      all.add(d);
      for (const x of closure(d, seen)) all.add(x);
    }
    reach.set(id, all);
    return all;
  };
  const direct = new Map<string, string[]>();
  for (const t of topics) {
    const ds = [...(deps.get(t.id) ?? [])];
    direct.set(
      t.id,
      ds
        .filter((d) => !ds.some((other) => other !== d && closure(other).has(d)))
        .sort((a, b) => (order.get(a) ?? 0) - (order.get(b) ?? 0)),
    );
  }

  // Topological order (curriculum order among ready topics).
  const sorted: string[] = [];
  const placed = new Set<string>();
  while (sorted.length < topics.length) {
    const next =
      topics.find(
        (t) => !placed.has(t.id) && [...(deps.get(t.id) ?? [])].every((d) => placed.has(d)),
      ) ?? topics.find((t) => !placed.has(t.id));
    if (!next) break;
    sorted.push(next.id);
    placed.add(next.id);
  }

  const hint = new Map(topics.map((t) => [t.id, t.stage]));
  const layer = (perStage: number) => {
    const stageOf = new Map<string, number>();
    const height = new Map<number, number>();
    for (const id of sorted) {
      let stage = Math.max(
        1,
        hint.get(id) ?? 1,
        ...[...(deps.get(id) ?? [])].map((d) => (stageOf.get(d) ?? 0) + 1),
      );
      while ((height.get(stage) ?? 0) >= perStage) stage++;
      stageOf.set(id, stage);
      height.set(stage, (height.get(stage) ?? 0) + 1);
    }
    return stageOf;
  };
  let perStage = Math.max(1, options.maxPerStage ?? 4);
  let stageOf = layer(perStage);
  // The longest prerequisite chain sets a floor: a deeper curriculum gets more stages.
  const chain = layer(Number.MAX_SAFE_INTEGER);
  const floor = Math.max(maxStages, ...chain.values());
  while (Math.max(...stageOf.values()) > floor && perStage < topics.length) {
    stageOf = layer(++perStage);
  }

  // Order within stages: by the average position of what a topic builds on, then curriculum.
  const count = Math.max(0, ...stageOf.values());
  const columns: string[][] = Array.from({ length: count }, () => []);
  for (const id of sorted) columns[(stageOf.get(id) ?? 1) - 1]?.push(id);
  const position = new Map<string, number>();
  columns.forEach((col, ci) => {
    if (ci > 0) {
      const weight = (id: string) => {
        const ps = (direct.get(id) ?? [])
          .map((d) => position.get(d))
          .filter((p): p is number => p !== undefined);
        return ps.length ? ps.reduce((a, b) => a + b, 0) / ps.length : Number.POSITIVE_INFINITY;
      };
      col.sort((a, b) => weight(a) - weight(b) || (order.get(a) ?? 0) - (order.get(b) ?? 0));
    } else {
      col.sort((a, b) => (order.get(a) ?? 0) - (order.get(b) ?? 0));
    }
    col.forEach((id, i) => position.set(id, i / Math.max(1, col.length - 1)));
  });

  const names = stageNames(count, technology.roadmapStages);
  return {
    stages: columns.map((topicIds, i) => ({
      index: i + 1,
      name: names[i] ?? `Stage ${i + 1}`,
      topicIds,
    })),
    edges: topics.flatMap((t) => (direct.get(t.id) ?? []).map((from) => ({ from, to: t.id }))),
    buildsOn: direct,
    stageOf,
  };
}
