import { DEFAULT_SCORING_CONFIG, MAX_TIER, MIN_TIER, type ScoringConfig } from './config';

export type AttemptResult = 'correct' | 'partial' | 'incorrect';

export interface Attempt {
  readonly result: AttemptResult;
  /** Difficulty of the question answered, 1–5. */
  readonly difficulty: number;
  readonly hintsUsed: number;
  /**
   * The learner had already answered this exact question correctly before.
   * Repeats earn reduced credit and never count toward promotion or mastery.
   */
  readonly repeat?: boolean;
  /**
   * The learner has never answered this exact question correctly before (new, or missed
   * earlier). A correct answer then always earns something, even past the tier's cap.
   */
  readonly firstCorrect?: boolean;
}

/** Per-learner, per-skill state. Stored by the server; never computed only in the browser. */
export interface MasteryState {
  /** 0–100. 100 means demonstrated mastery. */
  readonly score: number;
  readonly attempts: number;
  readonly correctStreak: number;
  /** Highest checkpoint reached; the score never falls below it. */
  readonly checkpoint: number;
  /** True once the learner has reached 100. Never reset. */
  readonly mastered: boolean;
  /** Difficulty tier (1–5) of the questions the learner is offered. Separate from the score. */
  readonly tier: number;
  /** Progress toward promotion: qualifying correct answers in a row, those given with help counting less. */
  readonly tierCorrect: number;
  /** Consecutive incorrect answers at the current tier or below (toward demotion). */
  readonly tierMisses: number;
  /** Config version that produced this state. */
  readonly configVersion: number;
}

export type TierChange = 'up' | 'down' | 'none';

export interface AttemptOutcome {
  readonly state: MasteryState;
  readonly scoreDelta: number;
  readonly xpAwarded: number;
  /** Set when this attempt reached a new checkpoint. */
  readonly checkpointReached?: number;
  /** True only on the attempt that first reached 100. */
  readonly masteredNow: boolean;
  readonly tierChange: TierChange;
  /** True when the question's tier cap reduced the gain (or left none). */
  readonly cappedByTier: boolean;
}

export function initialState(config: ScoringConfig = DEFAULT_SCORING_CONFIG): MasteryState {
  return {
    score: 0,
    attempts: 0,
    correctStreak: 0,
    checkpoint: 0,
    mastered: false,
    tier: MIN_TIER,
    tierCorrect: 0,
    tierMisses: 0,
    configVersion: config.version,
  };
}

/**
 * Brings a stored state up to the current shape. States from version 1 had no
 * tier: they get the tier version 1 would have offered at their score, so a
 * returning learner continues at a familiar difficulty. Scores, streaks,
 * checkpoints and mastery are kept unchanged. States from before version 3 could
 * be stuck at a tier whose cap they had reached: they move to the first tier
 * that can still raise their score in full.
 */
export function migrateState(state: Partial<MasteryState> & { score: number }): MasteryState {
  if (typeof state.tier === 'number') {
    const current = state as MasteryState;
    if (current.configVersion >= 3) return current;
    const { tiers } = DEFAULT_SCORING_CONFIG;
    const useful = tiers.findIndex((t) => t.scoreCap > current.score) + 1 || MAX_TIER;
    if (useful <= current.tier) return current;
    return { ...current, tier: useful, tierCorrect: 0, tierMisses: 0 };
  }
  const legacyTier = [24, 49, 69, 89, 99].findIndex((max) => Math.min(99, state.score) <= max) + 1;
  return {
    attempts: 0,
    correctStreak: 0,
    checkpoint: 0,
    mastered: false,
    configVersion: 1,
    ...state,
    tier: legacyTier || MIN_TIER,
    tierCorrect: 0,
    tierMisses: 0,
  };
}

/** The difficulty tier to offer next. */
export function targetDifficulty(state: MasteryState): number {
  return clampTier(migrateState(state).tier);
}

/**
 * Applies one answer to a mastery state. Pure and deterministic: the same
 * inputs always give the same output, so outcomes can be recomputed and audited.
 * The rules are documented in docs/scoring.md.
 */
export function applyAttempt(
  stored: MasteryState,
  attempt: Attempt,
  config: ScoringConfig = DEFAULT_SCORING_CONFIG,
): AttemptOutcome {
  const state = migrateState(stored);
  const difficulty = clampTier(attempt.difficulty);
  const rules = config.tiers[difficulty - 1] ?? config.tiers[0]!;
  const repeat = attempt.repeat === true;
  const hintFree = attempt.hintsUsed === 0;
  const floor = Math.max(state.checkpoint, state.mastered ? config.mastery.floorAfterMastery : 0);

  let score = state.score;
  let correctStreak = state.correctStreak;
  let tierCorrect = state.tierCorrect;
  let tierMisses = state.tierMisses;
  let cappedByTier = false;
  const inZone = state.score >= config.mastery.zoneStart;

  switch (attempt.result) {
    case 'correct': {
      correctStreak += 1;
      tierMisses = 0;
      // First-time answers at or above the current tier show readiness for more; with help, less so.
      if (!repeat && difficulty >= state.tier)
        tierCorrect += hintFree ? 1 : config.progression.helpedWeight;
      if (inZone) {
        const gain = zoneGain(attempt, difficulty, config);
        score += gain;
        cappedByTier = gain === 0;
        break;
      }
      const gain = gainFor(state.score, attempt.hintsUsed, repeat, config);
      const pastCap = attempt.firstCorrect === true ? config.pastCapMultiplier : 0;
      ({ score, cappedByTier } = raise(score, gain, rules.scoreCap, state.mastered, pastCap));
      break;
    }
    case 'partial': {
      // Not a mistake: no loss, streak kept. In the mastery zone only full answers earn points.
      if (inZone) break;
      const gain = Math.round(
        gainFor(state.score, attempt.hintsUsed, repeat, config) * config.partialCredit,
      );
      ({ score, cappedByTier } = raise(score, gain, rules.scoreCap, state.mastered, 0));
      break;
    }
    case 'incorrect': {
      score -= lossFor(state.score, difficulty > state.tier, state.correctStreak, config);
      correctStreak = 0;
      tierCorrect = 0;
      // A miss on a question above the learner's tier is expected, not a reason to step down.
      tierMisses = difficulty <= state.tier ? tierMisses + 1 : tierMisses;
      break;
    }
  }

  // Tier moves one step at a time, and its counters restart after every move. A learner whose
  // score has reached a tier's cap belongs above it: they move up, and never back down to it.
  const reachedCap = (t: number) => score >= (config.tiers[t - 1]?.scoreCap ?? Infinity);
  let tier = state.tier;
  let tierChange: TierChange = 'none';
  const ready =
    tierCorrect >= config.progression.promoteAfter ||
    (attempt.result !== 'incorrect' && reachedCap(tier));
  if (ready && tier < MAX_TIER) {
    tier += 1;
    tierChange = 'up';
  } else if (
    tierMisses >= config.progression.demoteAfter &&
    tier > MIN_TIER &&
    !reachedCap(tier - 1)
  ) {
    tier -= 1;
    tierChange = 'down';
  }
  if (tierChange !== 'none') {
    tierCorrect = 0;
    tierMisses = 0;
  }

  // The last point must be earned without help, and not by a repeat (unless already mastered once).
  const canFinish = inZone && attempt.result === 'correct' && hintFree && !repeat;
  const ceiling = state.mastered || canFinish ? 100 : 99;
  score = Math.min(ceiling, Math.max(floor, score));
  const masteredNow = !state.mastered && score === 100;
  const mastered = state.mastered || masteredNow;

  const reached = config.checkpoints.filter((c) => score >= c && c > state.checkpoint);
  const checkpoint = Math.max(state.checkpoint, ...reached);

  return {
    state: {
      score,
      attempts: state.attempts + 1,
      correctStreak,
      checkpoint,
      mastered,
      tier,
      tierCorrect,
      tierMisses,
      configVersion: config.version,
    },
    scoreDelta: score - state.score,
    xpAwarded: xpFor(attempt, config),
    ...(reached.length > 0 ? { checkpointReached: checkpoint } : {}),
    masteredNow,
    tierChange,
    cappedByTier,
  };
}

/**
 * Adds a gain in full up to the tier's cap; the part past the cap is multiplied by
 * `pastCap` (0 stops at the cap). With a `pastCap`, a gain is always at least 1.
 */
function raise(
  score: number,
  gain: number,
  cap: number,
  mastered: boolean,
  pastCap: number,
): { score: number; cappedByTier: boolean } {
  const limit = mastered ? 100 : cap;
  const full = Math.min(gain, Math.max(0, limit - score));
  const rest = gain - full;
  const reduced =
    pastCap > 0 && rest > 0 ? Math.max(full > 0 ? 0 : 1, Math.round(rest * pastCap)) : 0;
  return { score: score + full + reduced, cappedByTier: rest > 0 };
}

/**
 * Points for a correct answer in the mastery zone: 1, or 2 for a new Expert question answered
 * without help. An easier question than the zone's earns its point only once.
 */
function zoneGain(attempt: Attempt, difficulty: number, config: ScoringConfig): number {
  const { points, expertPoints, minDifficulty } = config.mastery;
  const first = attempt.firstCorrect === true;
  if (difficulty === MAX_TIER && first && attempt.hintsUsed === 0) return expertPoints;
  return difficulty >= minDifficulty || first ? points : 0;
}

/** Points for a correct answer below the mastery zone: fewer the higher the score. */
function gainFor(score: number, hintsUsed: number, repeat: boolean, config: ScoringConfig): number {
  const base = [...config.gain].reverse().find((g) => score >= g.fromScore)?.points ?? 1;
  const hints = hintMultiplier(hintsUsed, config);
  const again = repeat ? config.repeatMultiplier : 1;
  const gain = Math.round(base * hints * again);
  return Math.min(config.maxGainPerAnswer, Math.max(1, gain));
}

function lossFor(
  score: number,
  harderThanTier: boolean,
  streakBefore: number,
  config: ScoringConfig,
): number {
  const base = [...config.loss].reverse().find((l) => score >= l.fromScore)?.points ?? 0;
  const harder = harderThanTier ? config.harderMissMultiplier : 1;
  const slip =
    streakBefore >= config.slipForgiveness.minStreak ? config.slipForgiveness.lossMultiplier : 1;
  return Math.min(config.maxLossPerAnswer, Math.max(1, Math.round(base * harder * slip)));
}

/** XP rewards effort: always at least 1, scaled by difficulty, reduced by hints and repeats. */
function xpFor(attempt: Attempt, config: ScoringConfig): number {
  const per = config.xpPerDifficulty[attempt.result];
  const hints = attempt.result === 'incorrect' ? 1 : hintMultiplier(attempt.hintsUsed, config);
  const again = attempt.repeat && attempt.result !== 'incorrect' ? config.repeatMultiplier : 1;
  return Math.max(1, Math.round(per * clampTier(attempt.difficulty) * hints * again));
}

function hintMultiplier(hintsUsed: number, config: ScoringConfig): number {
  const index = Math.min(Math.max(0, hintsUsed), config.hintMultipliers.length - 1);
  return config.hintMultipliers[index] ?? 1;
}

function clampTier(tier: number): number {
  return Math.min(MAX_TIER, Math.max(MIN_TIER, Math.round(tier)));
}

/** Applies a sequence of attempts from a starting state. Useful for tests, docs and replays. */
export function replay(
  attempts: readonly Attempt[],
  config: ScoringConfig = DEFAULT_SCORING_CONFIG,
  start: MasteryState = initialState(config),
): AttemptOutcome[] {
  const outcomes: AttemptOutcome[] = [];
  let state = start;
  for (const attempt of attempts) {
    const outcome = applyAttempt(state, attempt, config);
    outcomes.push(outcome);
    state = outcome.state;
  }
  return outcomes;
}
