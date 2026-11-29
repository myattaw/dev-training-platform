import { execFile } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import {
  isUiTest,
  type MockApiSpec,
  toUiScenario,
  type UiWebTest,
  type WebTest,
} from '@pracstack/content-model';
import {
  batchBodyToRun,
  gradeBatch,
  newBatchKey,
  tarProject,
  verifyBatch,
  type WebBatchEvent,
} from '@pracstack/web-runner';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { angularProject } from '../../../packages/frontend-runtime/src/testing/projects';
import { buildContexts, buildLocalImages, localImage } from '../scripts/build';

/*
 * The Angular runner image (prepared; deployed only with -c angularGrading=true),
 * run with the Lambda Runtime Interface Emulator the way Lambda runs it: a
 * non-root user, a read-only filesystem with a writable /tmp, Lambda's memory
 * and CPU share, fake AWS credentials in the environment (the entrypoint
 * removes them). Every response is verified with the run's key and graded as
 * the trusted worker does. Needs Docker; PRACSTACK_SKIP_DOCKER_TESTS=1 skips.
 */
const skip = process.env['PRACSTACK_SKIP_DOCKER_TESTS'] === '1';
const exec = promisify(execFile);
const root = join(fileURLToPath(new URL('.', import.meta.url)), '..', '..', '..');
const MEMORY_MB = 3008;

describe.skipIf(skip)('Angular web runner image', { timeout: 300_000 }, () => {
  const cart = angularProject('shopping-cart');
  const grading = JSON.parse(
    readFileSync(
      join(root, 'content/dist/private/web-challenges/shopping-cart@1.grading.json'),
      'utf8',
    ),
  ) as { hiddenTests: WebTest[] };
  const api = cart.challenge.frontend?.mockApi as MockApiSpec;
  const tests: UiWebTest[] = [
    ...(cart.challenge.visibleTests as WebTest[]),
    ...grading.hiddenTests,
  ].filter(isUiTest);
  let id = '';
  let url = '';

  beforeAll(async () => {
    await buildContexts();
    buildLocalImages(['web-angular']);
    const { stdout } = await exec('docker', [
      'run',
      '-d',
      '--rm',
      '-p',
      '127.0.0.1::9000',
      '--user',
      '993:990',
      '--read-only',
      '--ulimit',
      'nofile=1024:1024',
      '--tmpfs',
      '/tmp:rw,exec,size=1024m',
      '--memory',
      `${MEMORY_MB}m`,
      '--memory-swap',
      `${MEMORY_MB}m`,
      '--cpus',
      (MEMORY_MB / 1769).toFixed(2),
      '-e',
      'AWS_ACCESS_KEY_ID=AKIAFAKEPRACSTACKTEST',
      '-e',
      'AWS_SECRET_ACCESS_KEY=fake-secret-pracstack-test',
      localImage('web-angular'),
    ]);
    id = stdout.trim();
    const port = (await exec('docker', ['port', id, '9000/tcp'])).stdout.trim().split(':').pop();
    url = `http://127.0.0.1:${port}/2015-03-31/functions/function/invocations`;
  }, 1_800_000);
  afterAll(async () => {
    if (id) await exec('docker', ['rm', '-f', id]).catch(() => undefined);
  });

  const run = async (files: Record<string, string>) => {
    const runId = randomUUID();
    const key = newBatchKey();
    const event: WebBatchEvent = {
      runId,
      key,
      framework: 'angular',
      tar: tarProject(files).toString('base64'),
      sequences: tests.map(() => []),
      ui: { scenarios: tests.map((t) => toUiScenario(t, api)) },
    };
    let payload: unknown;
    for (let attempt = 0; ; attempt++) {
      try {
        const res = await fetch(url, { method: 'POST', body: JSON.stringify(event) });
        payload = await res.json();
        break;
      } catch (err) {
        if (attempt > 40) throw err;
        await new Promise((r) => setTimeout(r, 250));
      }
    }
    const body = verifyBatch(key, runId, payload);
    expect(body, JSON.stringify(payload).slice(0, 500)).toBeDefined();
    return {
      body: body!,
      outcome: gradeBatch(batchBodyToRun('angular', body!, event.ui?.scenarios), tests),
    };
  };

  it('grades the reference in the image: every visible and hidden test passes', async () => {
    const { body, outcome } = await run(cart.reference);
    expect(outcome.kind, JSON.stringify(body).slice(0, 800)).toBe('completed');
    if (outcome.kind !== 'completed') return;
    expect(outcome.results.filter((r) => !r.passed).map((r) => r.id)).toEqual([]);
    console.log('angular runner timings', JSON.stringify(body.timings));
  });

  it('reports the starter as built but failing, and a broken template as a build error', async () => {
    const starter = await run(cart.starter);
    expect(starter.outcome.kind).toBe('completed');
    if (starter.outcome.kind === 'completed') {
      expect(starter.outcome.results.some((r) => !r.passed)).toBe(true);
    }
    const broken = await run({
      ...cart.reference,
      'src/app/cart/cart.ts': 'export class Cart { oops( }',
    });
    expect(broken.outcome.kind).toBe('build-failed');
  });
});
