/**
 * Prepares the Docker build contexts of the three runner functions:
 *
 *   services/runners/dist/{typescript,java,csharp,sql}/   Dockerfile + everything it copies
 *   services/runners/dist/web-{aspnetcore,spring-boot,django}/   web-challenge runners
 *
 *   npm run build -w @pracstack/runners              # contexts only (CDK builds the images)
 *   npm run build -w @pracstack/runners -- --images  # also build local images for the tests
 *   npm run build -w @pracstack/runners -- --web-images  # also build the web runner images
 *
 * Contexts contain code and the runtime only: no content, no expected values,
 * no secrets.
 */
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'esbuild';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '..');
const packages = resolve(root, '../../packages');
export const DIST = join(root, 'dist');
export const RUNNERS = ['typescript', 'java', 'csharp', 'sql'] as const;
export type RunnerName = (typeof RUNNERS)[number];
/** Tags of locally built images (tests only; AWS deployments are built by the CDK). */
export const localImage = (name: RunnerName | WebRunnerName): string =>
  `pracstack-lambda-${name}:local`;
/** Web-challenge runner functions (one per framework; see src/web-handler.ts). */
export const WEB_RUNNERS = ['web-aspnetcore', 'web-spring-boot', 'web-django'] as const;
/**
 * Prepared web runners: their contexts are built, but the CDK creates their
 * functions only when an operator enables them (web-angular: `-c angularGrading=true`).
 */
export const OPTIONAL_WEB_RUNNERS = ['web-angular'] as const;
export type WebRunnerName = (typeof WEB_RUNNERS)[number] | (typeof OPTIONAL_WEB_RUNNERS)[number];

/** The browser probe imports the mock API as the file its image build writes: bundle the package. */
const mockApiFile = {
  name: 'mock-api-file',
  setup(b: { onResolve: (o: { filter: RegExp }, f: () => { path: string }) => void }) {
    b.onResolve({ filter: /^\.\/mock-api\.mjs$/ }, () => ({
      path: join(packages, 'mock-api', 'src', 'index.ts'),
    }));
  },
};

const bundle = (entry: string, outfile: string, external: string[] = []) =>
  build({
    entryPoints: [entry],
    outfile,
    bundle: true,
    platform: 'node',
    target: 'node22',
    format: 'esm',
    external,
    logLevel: 'warning',
    plugins: [mockApiFile],
    banner: {
      // CommonJS dependencies (TypeScript in the Angular compile worker) use require and __filename.
      js: "import { createRequire as __createRequire } from 'node:module'; import { fileURLToPath as __fileURLToPath } from 'node:url'; const require = __createRequire(import.meta.url); const __filename = __fileURLToPath(import.meta.url); const __dirname = __filename.replace(/[\\/][^\\/]*$/, '');",
    },
  });

export async function buildContexts(): Promise<void> {
  rmSync(DIST, { recursive: true, force: true });
  const codeRunner = join(packages, 'code-runner');

  for (const lang of ['typescript', 'java', 'csharp'] as const) {
    const out = join(DIST, lang);
    mkdirSync(join(out, 'harness'), { recursive: true });
    cpSync(join(root, 'docker', `${lang}.Dockerfile`), join(out, 'Dockerfile'));
    cpSync(join(root, 'docker', 'entrypoint.sh'), join(out, 'entrypoint.sh'));
    await bundle(join(root, 'src', 'code-handler.ts'), join(out, 'handler.mjs'));
  }
  // TypeScript harness: the same files as the local Docker image, plus the shared executor.
  for (const file of ['harness.mjs', 'package.json'])
    cpSync(
      join(codeRunner, 'docker', 'typescript', file),
      join(DIST, 'typescript', 'harness', file),
    );
  await build({
    entryPoints: [join(packages, 'challenge-runtime', 'src', 'execute.ts')],
    outfile: join(DIST, 'typescript', 'harness', 'execute.mjs'),
    bundle: true,
    format: 'esm',
    platform: 'node',
    target: 'node22',
    logLevel: 'warning',
  });
  cpSync(
    join(codeRunner, 'docker', 'java', 'Harness.java'),
    join(DIST, 'java', 'harness', 'Harness.java'),
  );
  // C#: the same harness project as the local image; the Dockerfile publishes it.
  for (const file of ['Harness.cs', 'Harness.csproj'])
    cpSync(join(codeRunner, 'docker', 'csharp', file), join(DIST, 'csharp', 'harness', file));

  // SQL: handler, supervisor process and worker; PGlite is installed in the image.
  const sql = join(DIST, 'sql');
  mkdirSync(sql, { recursive: true });
  cpSync(join(root, 'docker', 'sql.Dockerfile'), join(sql, 'Dockerfile'));
  cpSync(join(root, 'docker', 'entrypoint.sh'), join(sql, 'entrypoint.sh'));
  const pglite = ['@electric-sql/pglite'];
  await bundle(join(root, 'src', 'sql-handler.ts'), join(sql, 'handler.mjs'), pglite);
  await bundle(
    join(packages, 'sql-engine', 'src', 'runtime', 'runner.ts'),
    join(sql, 'sql-runner.mjs'),
    pglite,
  );
  await bundle(
    join(packages, 'sql-engine', 'src', 'runtime', 'sql-worker.ts'),
    join(sql, 'sql-worker.mjs'),
    pglite,
  );
  // Run once while building the image: the empty cluster every query starts from.
  await bundle(
    join(packages, 'sql-engine', 'src', 'runtime', 'make-base-cluster.ts'),
    join(sql, 'make-base-cluster.mjs'),
    pglite,
  );
  await buildWebContexts();
  writeFileSync(
    join(sql, 'package.json'),
    JSON.stringify(
      { private: true, type: 'module', dependencies: { '@electric-sql/pglite': '0.5.17' } },
      null,
      2,
    ),
  );
}

/** Web runners: the handler, the framework's run.sh (as in the local image) and its pinned dependencies. */
async function buildWebContexts(): Promise<void> {
  const webDocker = join(packages, 'web-runner', 'docker');
  for (const name of WEB_RUNNERS) {
    const framework = name.slice('web-'.length);
    const out = join(DIST, name);
    mkdirSync(out, { recursive: true });
    cpSync(join(root, 'docker', `${name}.Dockerfile`), join(out, 'Dockerfile'));
    cpSync(join(root, 'docker', 'web-entrypoint.sh'), join(out, 'web-entrypoint.sh'));
    cpSync(join(webDocker, framework, 'run.sh'), join(out, 'run.sh'));
    if (framework === 'spring-boot')
      cpSync(join(webDocker, framework, 'libs'), join(out, 'libs'), { recursive: true });
    if (framework === 'django')
      cpSync(join(webDocker, framework, 'requirements.txt'), join(out, 'requirements.txt'));
    // playwright-core is loaded only by the Angular runner (and installed only in its image).
    await bundle(join(root, 'src', 'web-handler.ts'), join(out, 'handler.mjs'), [
      'playwright-core',
    ]);
  }
  await buildAngularContext();
}

/**
 * The Angular runner (prepared): the handler, the compile worker, and the
 * browser runtime's pinned files (compiler environment, framework bundle),
 * exactly those the web app serves at /runtime/ (built by
 * packages/frontend-runtime/scripts/build.mjs).
 */
async function buildAngularContext(): Promise<void> {
  const out = join(DIST, 'web-angular');
  const runtime = resolve(root, '../../apps/web/public/runtime');
  const manifestPath = join(runtime, 'manifest.json');
  if (!existsSync(manifestPath)) {
    throw new Error('No browser runtime: run "npm run browser-runtime:build" first.');
  }
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8')) as {
    angular: { version: string; environment: string; vendor: string };
  };
  const fromRuntime = (served: string) => join(runtime, served.replace(/^\/runtime\//, ''));
  mkdirSync(join(out, 'angular'), { recursive: true });
  cpSync(join(root, 'docker', 'web-angular.Dockerfile'), join(out, 'Dockerfile'));
  cpSync(join(root, 'docker', 'web-entrypoint.sh'), join(out, 'web-entrypoint.sh'));
  cpSync(fromRuntime(manifest.angular.environment), join(out, 'angular', 'environment.json'));
  cpSync(fromRuntime(manifest.angular.vendor), join(out, 'angular', 'vendor.js'));
  writeFileSync(join(out, 'angular', 'version.txt'), `${manifest.angular.version}\n`);
  await build({
    stdin: {
      contents:
        "import { installModuleRunner } from './src/preview/modules'; installModuleRunner((e) => console.error(e));",
      resolveDir: join(packages, 'frontend-runtime'),
      loader: 'ts',
    },
    outfile: join(out, 'angular', 'runner.js'),
    bundle: true,
    format: 'iife',
    platform: 'browser',
    target: 'es2022',
    minify: true,
    logLevel: 'warning',
  });
  await bundle(join(root, 'src', 'web-handler.ts'), join(out, 'handler.mjs'), ['playwright-core']);
  await bundle(
    join(root, 'src', 'angular-compile-worker.ts'),
    join(out, 'angular-compile-worker.mjs'),
  );
  const probe = JSON.parse(
    readFileSync(join(packages, 'web-runner', 'docker', 'browser', 'package.json'), 'utf8'),
  ) as { dependencies: Record<string, string> };
  writeFileSync(
    join(out, 'package.json'),
    JSON.stringify(
      {
        private: true,
        type: 'module',
        dependencies: { 'playwright-core': probe.dependencies['playwright-core'] },
      },
      null,
      2,
    ),
  );
}

export function buildLocalImages(names: readonly (RunnerName | WebRunnerName)[] = RUNNERS): void {
  for (const name of names) {
    console.log(`Building ${localImage(name)}…`);
    const result = spawnSync(
      'docker',
      ['build', '--platform', 'linux/amd64', '--tag', localImage(name), join(DIST, name)],
      { stdio: 'inherit' },
    );
    if (result.status !== 0)
      throw new Error(`Building ${localImage(name)} failed. Is Docker running?`);
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  await buildContexts();
  console.log(`Runner build contexts in ${DIST}`);
  if (process.argv.includes('--images')) buildLocalImages();
  if (process.argv.includes('--web-images')) buildLocalImages(WEB_RUNNERS);
}
