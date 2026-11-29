import type { UiScenario } from '@pracstack/content-model';

/** Types of browser-probe-lib.mjs (the trusted browser probe's logic). */
export interface UiProbeInput {
  readonly port: number;
  readonly scenarios: readonly UiScenario[];
  readonly preview?: boolean;
  readonly actionTimeoutMs?: number;
  readonly navigationTimeoutMs?: number;
  readonly scenarioTimeoutMs?: number;
}
export interface UiProbeOutput {
  readonly kind: 'completed';
  /** Untrusted: bound with sanitizeUiResult before grading. */
  readonly results: readonly unknown[];
  readonly console: readonly string[];
}
export declare function runUiScenarios(
  chromium: unknown,
  input: UiProbeInput,
  launchOptions?: Record<string, unknown>,
): Promise<UiProbeOutput>;
export declare function waitForHttp(port: number, waitMs: number): Promise<boolean>;
