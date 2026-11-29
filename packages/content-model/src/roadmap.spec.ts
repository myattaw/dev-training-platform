import { describe, expect, it } from 'vitest';
import { buildRoadmap, stageNames } from './roadmap';
import type { Topic } from './skill';

const topic = (id: string, stage?: number): Topic => ({
  id,
  technologyId: 't',
  name: id,
  description: '',
  ...(stage !== undefined ? { stage } : {}),
});
const skill = (id: string, topicId: string, prerequisites: string[] = []) => ({
  id,
  topicId,
  prerequisites,
});

describe('buildRoadmap', () => {
  it('puts every topic after what it builds on, with direct connections only', () => {
    const topics = ['a', 'b', 'c'].map((id) => topic(id));
    const skills = [skill('a1', 'a'), skill('b1', 'b', ['a1']), skill('c1', 'c', ['b1', 'a1'])];
    const r = buildRoadmap({}, topics, skills);
    expect(r.stages.map((s) => s.topicIds)).toEqual([['a'], ['b'], ['c']]);
    // a → c is implied by a → b → c: not drawn.
    expect(r.edges).toEqual([
      { from: 'a', to: 'b' },
      { from: 'b', to: 'c' },
    ]);
    expect(r.buildsOn.get('c')).toEqual(['b']);
  });

  it('never invents connections, and keeps a stage at most four topics tall', () => {
    const topics = ['a', 'b', 'c', 'd', 'e', 'f'].map((id) => topic(id));
    const r = buildRoadmap(
      {},
      topics,
      topics.map((t) => skill(`${t.id}1`, t.id)),
    );
    expect(r.edges).toEqual([]);
    expect(r.stages.map((s) => s.topicIds)).toEqual([
      ['a', 'b', 'c', 'd'],
      ['e', 'f'],
    ]);
  });

  it('respects stage hints without breaking prerequisite order', () => {
    const topics = [topic('a'), topic('b', 3), topic('c')];
    const skills = [skill('a1', 'a'), skill('b1', 'b'), skill('c1', 'c', ['b1'])];
    const r = buildRoadmap({}, topics, skills);
    expect(r.stageOf.get('b')).toBe(3);
    expect(r.stageOf.get('c')).toBe(4);
  });

  it('orders a stage by what its topics build on (fewer crossing lines)', () => {
    const topics = ['a', 'b', 'x', 'y'].map((id) => topic(id));
    // x builds on b, y on a: y goes above x.
    const skills = [
      skill('a1', 'a'),
      skill('b1', 'b'),
      skill('x1', 'x', ['b1']),
      skill('y1', 'y', ['a1']),
    ];
    const r = buildRoadmap({}, topics, skills);
    expect(r.stages[1]?.topicIds).toEqual(['y', 'x']);
  });

  it('is deterministic and independent of anything but the curriculum', () => {
    const topics = ['a', 'b', 'c', 'd', 'e'].map((id) => topic(id));
    const skills = [
      skill('a1', 'a'),
      skill('b1', 'b', ['a1']),
      skill('c1', 'c', ['a1']),
      skill('d1', 'd', ['b1', 'c1']),
      skill('e1', 'e'),
    ];
    expect(JSON.stringify(buildRoadmap({}, topics, skills).stages)).toBe(
      JSON.stringify(buildRoadmap({}, topics, skills).stages),
    );
  });

  it('names stages: the technology’s own names when they fit, generic otherwise', () => {
    expect(stageNames(3, ['One', 'Two', 'Three'])).toEqual(['One', 'Two', 'Three']);
    expect(stageNames(3, ['Only two', 'names'])).toEqual([
      'Foundations',
      'Core concepts',
      'Advanced',
    ]);
    expect(stageNames(8)).toHaveLength(8);
  });
});
