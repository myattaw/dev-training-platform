import { buildRoadmap, splitTrack } from '@pracstack/content-model';
import { describe, expect, it } from 'vitest';
import { TRACKS } from '.';

/*
 * Every technology's learning roadmap (what the technology page draws): its
 * stages run left to right along the prerequisites, stay compact, and use the
 * track's own stage names when it gives them.
 */
describe.each(TRACKS.map((t) => [t.id, t] as const))('%s roadmap', (_id, track) => {
  const { catalog } = splitTrack(track);
  const roadmap = buildRoadmap(catalog.technology, catalog.topics, catalog.skills);

  it('places every topic once, after everything it builds on', () => {
    const placed = roadmap.stages.flatMap((s) => s.topicIds);
    expect([...placed].sort()).toEqual(catalog.topics.map((t) => t.id).sort());
    for (const edge of roadmap.edges) {
      expect(roadmap.stageOf.get(edge.from)).toBeLessThan(roadmap.stageOf.get(edge.to) ?? 0);
    }
  });

  it('only connects topics whose skills really build on each other', () => {
    const topicOf = new Map(catalog.skills.map((s) => [s.id, s.topicId]));
    for (const edge of roadmap.edges) {
      const real = catalog.skills.some(
        (s) =>
          s.topicId === edge.to &&
          (s.prerequisites ?? []).some((p) => topicOf.get(p) === edge.from),
      );
      // A direct connection is a real dependency (transitive ones are dropped, never added).
      expect(real, `${edge.from} → ${edge.to}`).toBe(true);
    }
  });

  it('stays compact: at most 4 topics per stage, at most 7 stages', () => {
    expect(Math.max(...roadmap.stages.map((s) => s.topicIds.length))).toBeLessThanOrEqual(4);
    expect(roadmap.stages.length).toBeLessThanOrEqual(7);
  });

  it('names its stages: its own names must match the number of stages', () => {
    if (track.roadmapStages) {
      expect(track.roadmapStages).toHaveLength(roadmap.stages.length);
      expect(roadmap.stages.map((s) => s.name)).toEqual(track.roadmapStages);
    }
  });
});
