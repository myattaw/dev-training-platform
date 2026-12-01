import { freeLanes } from './learning-roadmap';

describe('freeLanes', () => {
  it('finds the gaps that every passed stage has free', () => {
    const lanes = freeLanes([
      [
        { t: 0, b: 60 },
        { t: 80, b: 140 },
      ],
      [
        { t: 0, b: 62 },
        { t: 84, b: 140 },
      ],
    ]);
    expect(lanes).toEqual([
      [66, 76],
      [144, Infinity],
    ]);
  });

  it('runs below the nodes when the gaps do not line up', () => {
    const lanes = freeLanes([
      [
        { t: 0, b: 60 },
        { t: 76, b: 136 },
      ],
      [
        { t: 0, b: 70 },
        { t: 86, b: 146 },
      ],
    ]);
    expect(lanes).toEqual([[150, Infinity]]);
  });

  it('keeps a lane off the nodes by a margin', () => {
    expect(freeLanes([[{ t: 0, b: 50 }]])).toEqual([[54, Infinity]]);
  });
});
