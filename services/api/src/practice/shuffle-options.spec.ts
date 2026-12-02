import type { PublicQuestion } from '@pracstack/content-model';
import { describe, expect, it } from 'vitest';
import { shuffleOptions } from './shuffle-options';

const question = {
  id: 'q',
  version: 1,
  skillId: 's',
  familyId: 'q',
  difficulty: 1,
  format: 'multiple-choice',
  prompt: [],
  selection: 'single',
  hintCount: 0,
  options: ['a', 'b', 'c', 'd'].map((id) => ({ id, text: `Option ${id}` })),
} as unknown as PublicQuestion;

const order = (seed: string) => {
  const q = shuffleOptions(question, seed);
  return q.format === 'multiple-choice' ? q.options.map((o) => o.id).join('') : '';
};

describe('shuffleOptions', () => {
  it('keeps every option and its id', () => {
    const q = shuffleOptions(question, 'token-1');
    expect(
      q.format === 'multiple-choice' && [...q.options].sort((x, y) => x.id.localeCompare(y.id)),
    ).toEqual(question.format === 'multiple-choice' && question.options);
  });

  it('gives the same order for the same serving, and varies across servings', () => {
    expect(order('token-1')).toBe(order('token-1'));
    const orders = new Set(Array.from({ length: 40 }, (_, i) => order(`token-${i}`)));
    expect(orders.size).toBeGreaterThan(10);
  });

  it('puts the first option anywhere, roughly evenly', () => {
    const firstAt = [0, 0, 0, 0];
    for (let i = 0; i < 4000; i++) firstAt[order(`t${i}`).indexOf('a')]!++;
    for (const n of firstAt) expect(n).toBeGreaterThan(800);
  });

  it('leaves other formats untouched', () => {
    const other = { ...question, format: 'predict-output' } as unknown as PublicQuestion;
    expect(shuffleOptions(other, 'x')).toBe(other);
  });
});
