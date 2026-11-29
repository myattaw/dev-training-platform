import type { UiScenario, UiScenarioResult } from '@pracstack/content-model';

/*
 * Bounding what a browser probe observed (untrusted: it reflects the learner's
 * page) before grading. Pure code with no runner machinery, so the API bundle
 * may include it (the Lambda batch protocol uses it).
 */

/** Bounds an observed value: strings, numbers, booleans, null, and small arrays/objects of them. */
function boundValue(value: unknown, depth = 0): unknown {
  if (value === null || typeof value === 'boolean') return value;
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  if (typeof value === 'string') return value.slice(0, 2000);
  if (depth > 4) return null;
  if (Array.isArray(value)) return value.slice(0, 500).map((x) => boundValue(x, depth + 1));
  if (typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, x] of Object.entries(value as Record<string, unknown>).slice(0, 50)) {
      out[k.slice(0, 100)] = boundValue(x, depth + 1);
    }
    return out;
  }
  return null;
}

/** Bounds what a probe reported for one scenario (untrusted: it reflects page content). */
export function sanitizeUiResult(
  value: unknown,
  scenario: UiScenario | undefined,
): UiScenarioResult {
  const v = (value ?? {}) as { observations?: unknown; failedStep?: unknown; pageErrors?: unknown };
  const steps = scenario?.steps ?? [];
  const observed = Array.isArray(v.observations) ? v.observations : [];
  const observations = observed.slice(0, steps.length).map((list, i) => {
    const want = steps[i]?.observe.length ?? 0;
    const items = Array.isArray(list) ? list : [];
    return Array.from({ length: want }, (_, j) => boundValue(items[j]));
  });
  const f = v.failedStep as { index?: unknown; message?: unknown } | undefined;
  const failedStep =
    f && typeof f.index === 'number' && Number.isInteger(f.index) && typeof f.message === 'string'
      ? { index: Math.max(0, Math.min(steps.length, f.index)), message: f.message.slice(0, 300) }
      : undefined;
  const pageErrors = Array.isArray(v.pageErrors)
    ? v.pageErrors
        .filter((e): e is string => typeof e === 'string')
        .slice(0, 50)
        .map((e) => e.slice(0, 500))
    : [];
  return { observations, ...(failedStep ? { failedStep } : {}), pageErrors };
}
