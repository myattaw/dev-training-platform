// Browser probe for frontend web challenges (local Docker). TRUSTED image that
// runs untrusted page code in Chromium: it joins the application container's
// network namespace (`--network container:<app>`), which has only a loopback
// interface, so the only server it can reach is the learner's application.
//
// stdin:  { nonce, port, scenarios, preview, limits } (actions and observations
//         only; never expected values)
// stdout: "\n<nonce><result JSON>\n"
import { chromium } from 'playwright-core';
import { runUiScenarios } from './browser-probe-lib.mjs';

const chunks = [];
for await (const chunk of process.stdin) chunks.push(chunk);
const input = JSON.parse(Buffer.concat(chunks).toString('utf8'));

function finish(output) {
  return new Promise(() => {
    process.stdout.write(`\n${input.nonce}${JSON.stringify(output)}\n`, () => process.exit(0));
  });
}

if (!Number.isInteger(input.port) || input.port < 1024 || input.port > 65535) {
  await finish({ kind: 'error', message: 'invalid port' });
}
try {
  await finish(await runUiScenarios(chromium, input));
} catch (e) {
  await finish({ kind: 'error', message: String(e?.message ?? e).slice(0, 300) });
}
