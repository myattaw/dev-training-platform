import type { DesignRound } from '@pracstack/content-model';
import { readJson, removeKey, writeJson } from '../../../core/browser/browser-storage';

/**
 * A design round in progress or finished, as saved in localStorage. Times are
 * epoch milliseconds; the clock is always computed from them (never by
 * counting ticks), so a throttled background tab or a reload does not drift.
 */
export interface SavedDesignRound {
  readonly status: 'running' | 'paused' | 'finished';
  readonly startedAt: number;
  /** Total time spent paused before the current pause (if any). */
  readonly pausedMs: number;
  /** When the current pause began (status `paused`). */
  readonly pausedAt?: number;
  /** When the round ended (status `finished`). */
  readonly finishedAt?: number;
  /** Rubric points the learner checked, as `criterion.item` indexes. */
  readonly checked: readonly string[];
}

export const designRoundKey = (scenarioId: string, version: number): string =>
  `design-round:${scenarioId}@${version}`;

function isSavedRound(value: unknown): value is SavedDesignRound {
  if (typeof value !== 'object' || value === null) return false;
  const v = value as Record<string, unknown>;
  return (
    (v['status'] === 'running' || v['status'] === 'paused' || v['status'] === 'finished') &&
    typeof v['startedAt'] === 'number' &&
    typeof v['pausedMs'] === 'number' &&
    (v['pausedAt'] === undefined || typeof v['pausedAt'] === 'number') &&
    (v['finishedAt'] === undefined || typeof v['finishedAt'] === 'number') &&
    Array.isArray(v['checked']) &&
    v['checked'].every((c) => typeof c === 'string')
  );
}

export function loadRound(key: string): SavedDesignRound | undefined {
  return readJson(key, isSavedRound);
}

export function saveRound(key: string, round: SavedDesignRound | undefined): void {
  if (round) writeJson(key, round);
  else removeKey(key);
}

/** Time on the clock so far, excluding pauses. */
export function elapsedMs(round: SavedDesignRound, now: number): number {
  const end = round.finishedAt ?? round.pausedAt ?? now;
  return Math.max(0, end - round.startedAt - round.pausedMs);
}

export const totalMs = (design: DesignRound): number => design.minutes * 60_000;

/** The plan phase the clock is in (the last one once time is up). */
export function phaseIndexAt(plan: DesignRound['plan'], elapsed: number): number {
  let end = 0;
  for (let i = 0; i < plan.length; i++) {
    end += plan[i].minutes * 60_000;
    if (elapsed < end) return i;
  }
  return plan.length - 1;
}

/** Whole seconds as `mm:ss`, rounding up so the clock shows 00:00 only at the end. */
export function formatClock(ms: number): string {
  const seconds = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const pointId = (criterion: number, item: number): string => `${criterion}.${item}`;

export const totalPoints = (design: DesignRound): number =>
  design.rubric.reduce((sum, c) => sum + c.lookFor.length, 0);

/* ---------- Transitions (pure: return the next saved state) ---------- */

export const startRound = (now: number): SavedDesignRound => ({
  status: 'running',
  startedAt: now,
  pausedMs: 0,
  checked: [],
});

export function pauseRound(round: SavedDesignRound, now: number): SavedDesignRound {
  return round.status === 'running' ? { ...round, status: 'paused', pausedAt: now } : round;
}

export function resumeRound(round: SavedDesignRound, now: number): SavedDesignRound {
  if (round.status !== 'paused' || round.pausedAt === undefined) return round;
  const { pausedAt, ...rest } = round;
  return { ...rest, status: 'running', pausedMs: round.pausedMs + (now - pausedAt) };
}

/** Ends the round; time already used is kept (a paused round ends at its pause). */
export function finishRound(
  round: SavedDesignRound,
  now: number,
  design: DesignRound,
): SavedDesignRound {
  if (round.status === 'finished') return round;
  const used = Math.min(elapsedMs(round, now), totalMs(design));
  const { pausedAt: _pausedAt, ...rest } = round;
  void _pausedAt;
  return { ...rest, status: 'finished', finishedAt: round.startedAt + round.pausedMs + used };
}

export function togglePoint(round: SavedDesignRound, id: string): SavedDesignRound {
  const checked = round.checked.includes(id)
    ? round.checked.filter((c) => c !== id)
    : [...round.checked, id];
  return { ...round, checked };
}
