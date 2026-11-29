import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { WebImplementationSource } from '@pracstack/content-model';
import { implementation, readProject } from './helpers';

/**
 * Angular implementations of frontend challenges: the shared scaffold
 * (angular-scaffold/: Angular CLI workspace files, bootstrap, base styles,
 * preview support) plus the challenge's own files (<challenge>/angular/starter).
 *
 * The scaffold is configuration (read-only): the learner works in the
 * challenge's components and services. Dependencies are exactly the runner
 * image's pinned workspace (packages/web-runner/docker/angular/workspace), so
 * nothing is installed at run time.
 */

const here = fileURLToPath(new URL('.', import.meta.url));
const SCAFFOLD = join(here, 'angular-scaffold');
const WORKSPACE = join(
  here,
  '..',
  '..',
  '..',
  'packages',
  'web-runner',
  'docker',
  'angular',
  'workspace',
  'package.json',
);

/** The versions taught and run (the runner image's). */
export const ANGULAR_RUNTIME = 'Angular 22.3 · TypeScript 6.0 · RxJS 7.8';

/** The project's package.json: the image's dependencies, as a learner would see them. */
function projectPackageJson(): string {
  const ws = JSON.parse(readFileSync(WORKSPACE, 'utf8')) as {
    dependencies: Record<string, string>;
    devDependencies: Record<string, string>;
  };
  return `${JSON.stringify(
    {
      name: 'app',
      version: '0.0.0',
      private: true,
      scripts: { start: 'ng serve', build: 'ng build' },
      dependencies: ws.dependencies,
      devDependencies: ws.devDependencies,
    },
    null,
    2,
  )}\n`;
}

/** Files every Angular project has, path → content. */
export function angularScaffold(
  options: { readonly routing?: boolean } = {},
): Record<string, string> {
  const files = readProject(SCAFFOLD);
  for (const path of Object.keys(files)) if (path.startsWith('variants/')) delete files[path];
  if (options.routing) {
    files['src/pracstack/preview.ts'] = readFileSync(
      join(SCAFFOLD, 'variants', 'preview-router.ts'),
      'utf8',
    );
  }
  files['package.json'] = projectPackageJson();
  return files;
}

/** Scaffold files that are configuration (read-only, explained as such in the workspace). */
export const ANGULAR_CONFIGURATION = [
  'angular.json',
  'package.json',
  'tsconfig.json',
  'tsconfig.app.json',
  'src/index.html',
  'src/main.ts',
  'src/pracstack/preview.ts',
  'src/app/app.config.ts',
];

/**
 * An Angular implementation: the scaffold under the challenge's starter files
 * (which may add or replace any file, e.g. app.config.ts with routes).
 */
export function angularImplementation(
  dir: string,
  options: Omit<
    WebImplementationSource,
    'framework' | 'starter' | 'reference' | 'probes' | 'runtime'
  > & {
    readonly routing?: boolean;
  },
): WebImplementationSource {
  const { routing, ...rest } = options;
  const own = implementation(dir, { ...rest, framework: 'angular', runtime: ANGULAR_RUNTIME });
  const starter = { ...angularScaffold({ routing }), ...own.starter };
  const configuration = [
    ...new Set([...ANGULAR_CONFIGURATION, ...(rest.configuration ?? [])]),
  ].filter((p) => p in starter && !rest.editable.includes(p));
  return { ...own, starter, configuration };
}
