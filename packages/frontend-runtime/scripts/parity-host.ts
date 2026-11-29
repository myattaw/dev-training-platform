// The host page of check-parity.ts: runs tests with the workspace's own browser test runner.
import { runBrowserTests } from '../../../apps/web/src/app/features/web-challenges/execution/browser-tests';

(globalThis as { __parity?: unknown }).__parity = async (
  bundle: Parameters<typeof runBrowserTests>[0]['bundle'],
  api: Parameters<typeof runBrowserTests>[0]['api'],
  tests: Parameters<typeof runBrowserTests>[0]['tests'],
) => {
  const run = await runBrowserTests({ bundle, api, tests });
  (globalThis as { __parityConsole?: readonly string[] }).__parityConsole = run.console;
  return run.results;
};
