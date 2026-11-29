import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  isUiTest,
  type MockApiSpec,
  toUiScenario,
  type UiWebTest,
  type WebTest,
} from '@pracstack/content-model';
import { applicationScript } from '@pracstack/frontend-runtime';
import { AngularProjectCompiler } from '@pracstack/frontend-runtime/angular';
import { nodeEnvironment } from '../../../packages/frontend-runtime/src/angular/node-environment';
import { angularProject } from '../../../packages/frontend-runtime/src/testing/projects';
import {
  batchBodyToRun,
  gradeBatch,
  newBatchKey,
  parseWebBatchEvent,
  tarProject,
  verifyBatch,
  type WebBatchEvent,
} from '@pracstack/web-runner';
import { build } from 'esbuild';
import { chromium } from 'playwright-core';
import { beforeAll, describe, expect, it } from 'vitest';
import { formatDiagnostics, runAngularBatch } from './web-angular';

/*
 * The Angular runner function's logic (web-angular.ts), in this process with
 * Playwright's Chromium: compile → serve → probe → signed body, then verified
 * and graded exactly as the web worker does (batchBodyToRun, gradeBatch).
 * The container image itself is checked by the image tests when it is built.
 */
const root = join(fileURLToPath(new URL('.', import.meta.url)), '..', '..', '..');
const runtime = join(root, 'apps/web/public/runtime');
const haveRuntime = existsSync(join(runtime, 'manifest.json'));
const haveBrowser = (() => {
  try {
    return existsSync(chromium.executablePath());
  } catch {
    return false;
  }
})();

describe.skipIf(!haveRuntime || !haveBrowser)(
  'Angular runner (in-process)',
  { timeout: 300_000 },
  () => {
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
    const compiler = new AngularProjectCompiler(nodeEnvironment());
    let vendorScript = '';
    let runnerScript = '';

    beforeAll(async () => {
      const manifest = JSON.parse(readFileSync(join(runtime, 'manifest.json'), 'utf8')) as {
        angular: { vendor: string };
      };
      vendorScript = readFileSync(join(root, 'apps/web/public', manifest.angular.vendor), 'utf8');
      const out = await build({
        stdin: {
          contents:
            "import { installModuleRunner } from './src/preview/modules'; installModuleRunner((e) => console.error(e));",
          resolveDir: join(root, 'packages/frontend-runtime'),
          loader: 'ts',
        },
        bundle: true,
        write: false,
        format: 'iife',
        logLevel: 'error',
      });
      runnerScript = out.outputFiles[0]?.text ?? '';
    });

    const run = async (files: Record<string, string>) => {
      const key = newBatchKey();
      const event: WebBatchEvent = {
        runId: 'run-1',
        key,
        framework: 'angular',
        tar: tarProject(files).toString('base64'),
        sequences: tests.map(() => []),
        ui: { scenarios: tests.map((t) => toUiScenario(t, api)) },
      };
      // The runner validates what it receives.
      expect(parseWebBatchEvent(JSON.parse(JSON.stringify(event)))).toBeDefined();
      const response = await runAngularBatch(
        event,
        {
          compile: (f) => Promise.resolve(compiler.compile(f)),
          vendorScript,
          runnerScript,
          version: '22.3.0',
          chromium,
          port: 4791,
        },
        applicationScript,
      );
      const body = verifyBatch(key, 'run-1', response);
      expect(body).toBeDefined();
      return gradeBatch(batchBodyToRun('angular', body!, event.ui?.scenarios), tests);
    };

    it('grades the reference: every visible and hidden test passes', async () => {
      const outcome = await run(cart.reference);
      expect(outcome.kind).toBe('completed');
      if (outcome.kind !== 'completed') return;
      expect(outcome.results.filter((r) => !r.passed).map((r) => r.id)).toEqual([]);
      expect(outcome.results).toHaveLength(tests.length);
    });

    it('catches a deliberately wrong solution with the hidden tests', async () => {
      const mutant = {
        ...cart.reference,
        'src/app/cart/cart.ts': readFileSync(
          join(
            root,
            'content/src/web-challenges/shopping-cart/angular/mutants/decrease-keeps-zero/src/app/cart/cart.ts',
          ),
          'utf8',
        ),
      };
      const outcome = await run(mutant);
      expect(outcome.kind).toBe('completed');
      if (outcome.kind !== 'completed') return;
      expect(outcome.results.some((r) => !r.passed)).toBe(true);
    });

    it('reports a compile error with its file and line, without running anything', async () => {
      const broken = {
        ...cart.reference,
        'src/app/cart/cart.html': `${cart.reference['src/app/cart/cart.html'] ?? ''}\n<p>{{ notAMember }}</p>\n`,
      };
      const outcome = await run(broken);
      expect(outcome.kind).toBe('build-failed');
      if (outcome.kind !== 'build-failed') return;
      expect(outcome.diagnostics[0]).toMatchObject({ file: 'src/app/cart/cart.html' });
      expect(outcome.diagnostics[0]?.message).toContain('notAMember');
    });

    it('formats diagnostics as the Angular CLI does (what the worker parses)', () => {
      expect(
        formatDiagnostics([
          {
            file: 'src/app/x.html',
            line: 7,
            column: 39,
            code: 'TS2339',
            severity: 'error',
            message: 'Bad',
          },
        ]),
      ).toEqual([
        '✘ [ERROR] TS2339: Bad [plugin angular-compiler]',
        '',
        '    /tmp/app/src/app/x.html:7:38:',
        '',
      ]);
    });
  },
);
