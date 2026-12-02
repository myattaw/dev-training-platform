import type { PublicQuestion } from '@pracstack/content-model';

/**
 * A multiple-choice question with its options in an order of their own for one
 * serving (`seed`: the question token), so a learner can't remember an answer by
 * its position. The same token always gives the same order (a reload shows what
 * was on screen); the next serving of the question gets another. Option ids are
 * unchanged, so answers, grading and reviews never depend on the order. Other
 * formats are returned as they are.
 */
export function shuffleOptions<Q extends PublicQuestion>(question: Q, seed: string): Q {
  if (question.format !== 'multiple-choice') return question;
  const random = seededRandom(`${seed}|${question.id}`);
  const options = [...question.options];
  for (let i = options.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [options[i], options[j]] = [options[j]!, options[i]!];
  }
  return { ...question, options };
}

/** mulberry32 seeded from a string (FNV-1a): deterministic, not for security. */
function seededRandom(seed: string): () => number {
  let h = 0x811c9dc5;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 0x01000193);
  let a = h >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
