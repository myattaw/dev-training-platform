import {
  allocateByWeight,
  type Certification,
  depthRank,
  type MultipleChoiceQuestion,
  type SplitQuestion,
} from '@pracstack/content-model';

/*
 * Choosing the questions of a certification practice exam. Pure and seeded:
 * the same bank, history and seed always give the same exam, so selection is
 * testable and a retried request cannot shop for an easier draw.
 *
 * Rules:
 * - A question belongs to one objective and one domain: the first objective
 *   (in syllabus order) that maps its skill at the depth the exam requires.
 * - A full exam takes from each domain in proportion to its official weight.
 * - Within a domain, objectives take turns, so no objective is left out while
 *   another supplies most of the questions.
 * - At most one question per family: two variants of one concept never meet.
 * - Families and questions the learner has seen least come first.
 */

export interface BankQuestion {
  readonly question: MultipleChoiceQuestion;
  readonly domainId: string;
  readonly objectiveId: string;
}

/** What a learner has already been asked for this certification. */
export interface SeenHistory {
  /** Times a question of the family was drawn. */
  readonly families: ReadonlyMap<string, number>;
  readonly questions: ReadonlySet<string>;
}

export const NOTHING_SEEN: SeenHistory = { families: new Map(), questions: new Set() };

/** The multiple-choice questions a certification's exams draw from. */
export function examBank(
  certification: Certification,
  questions: (skillId: string) => readonly SplitQuestion[],
): BankQuestion[] {
  const bank: BankQuestion[] = [];
  const claimed = new Set<string>();
  for (const domain of certification.domains) {
    for (const objective of domain.objectives) {
      for (const mapped of objective.skills) {
        if (claimed.has(mapped.skillId)) continue;
        if (depthRank(mapped.depth) < depthRank(objective.requiredDepth)) continue;
        claimed.add(mapped.skillId);
        for (const { question } of questions(mapped.skillId)) {
          if (question.format !== 'multiple-choice') continue;
          bank.push({ question, domainId: domain.id, objectiveId: objective.id });
        }
      }
    }
  }
  return bank;
}

/** mulberry32 seeded from a string (FNV-1a): deterministic, not for security. */
export function seededRandom(seed: string): () => number {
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

function shuffle<T>(items: readonly T[], random: () => number): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j] as T, copy[i] as T];
  }
  return copy;
}

/**
 * Up to `count` questions from `pool`, one per family, objectives taking
 * turns, least-seen first. Families in `used` are skipped and the chosen ones
 * are added to it.
 */
export function draw(
  pool: readonly BankQuestion[],
  count: number,
  seen: SeenHistory,
  random: () => number,
  used = new Set<string>(),
): BankQuestion[] {
  // objective -> family -> questions
  const byObjective = new Map<string, Map<string, BankQuestion[]>>();
  for (const item of pool) {
    const family = item.question.familyId;
    if (used.has(family)) continue;
    let families = byObjective.get(item.objectiveId);
    if (!families) byObjective.set(item.objectiveId, (families = new Map()));
    const list = families.get(family);
    if (list) list.push(item);
    else families.set(family, [item]);
  }
  // Each objective's families: least seen first, random among equals.
  const queues = shuffle([...byObjective.values()], random).map((families) =>
    shuffle([...families.entries()], random).sort(
      ([a], [b]) => (seen.families.get(a) ?? 0) - (seen.families.get(b) ?? 0),
    ),
  );
  const chosen: BankQuestion[] = [];
  let progress = true;
  while (chosen.length < count && progress) {
    progress = false;
    for (const queue of queues) {
      if (chosen.length >= count) break;
      const next = queue.shift();
      if (!next) continue;
      progress = true;
      const [family, variants] = next;
      const fresh = variants.filter((v) => !seen.questions.has(v.question.id));
      const candidates = fresh.length > 0 ? fresh : variants;
      chosen.push(candidates[Math.floor(random() * candidates.length)] as BankQuestion);
      used.add(family);
    }
  }
  return chosen;
}

/**
 * A weighted exam of `count` questions: each domain supplies its official
 * share; a domain that runs short is topped up from the others. The result is
 * in a random order, as in a real exam.
 */
export function selectWeighted(
  certification: Pick<Certification, 'domains'>,
  bank: readonly BankQuestion[],
  count: number,
  seen: SeenHistory,
  seed: string,
): BankQuestion[] {
  const random = seededRandom(seed);
  const allocation = allocateByWeight(certification.domains, count);
  const used = new Set<string>();
  const chosen: BankQuestion[] = [];
  for (const domain of certification.domains) {
    const pool = bank.filter((b) => b.domainId === domain.id);
    chosen.push(...draw(pool, allocation.get(domain.id) ?? 0, seen, random, used));
  }
  if (chosen.length < count) chosen.push(...draw(bank, count - chosen.length, seen, random, used));
  return shuffle(chosen, random);
}

/** `count` questions from one pool (a domain, or the weakest objectives), in random order. */
export function selectFromPool(
  pool: readonly BankQuestion[],
  count: number,
  seen: SeenHistory,
  seed: string,
): BankQuestion[] {
  const random = seededRandom(seed);
  return shuffle(draw(pool, count, seen, random), random);
}
