// Builds the browser runtime for frontend web challenges into
// apps/web/public/runtime/ (served by PracStack's own origin, cached forever:
// every file name carries a content hash):
//
//   angular-<version>/compiler-<hash>.js      the compiler Web Worker (TypeScript + ngtsc)
//   angular-<version>/environment-<hash>.json TypeScript libs + framework declarations
//   angular-<version>/vendor-<hash>.js        the framework for the preview (linked, no JIT)
//   manifest.json                             which files are current (revalidated)
//
// The versions are the installed ones, and must equal the Angular runner image's
// pinned workspace (packages/web-runner/docker/angular/workspace): the browser
// builds exactly what the server grades.
//
//   node packages/frontend-runtime/scripts/build.mjs
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { pathToFileURL } from 'node:url';
import { build } from 'esbuild';

const here = dirname(fileURLToPath(import.meta.url));
const pkg = join(here, '..');
const root = join(pkg, '..', '..');
const out = join(root, 'apps', 'web', 'public', 'runtime');
const require = createRequire(import.meta.url);

const version = (name) =>
  JSON.parse(readFileSync(require.resolve(`${name}/package.json`), 'utf8')).version;
const pinned = JSON.parse(
  readFileSync(join(root, 'packages/web-runner/docker/angular/workspace/package.json'), 'utf8'),
);
const wanted = { ...pinned.dependencies, ...pinned.devDependencies };
for (const name of [
  '@angular/core',
  '@angular/compiler-cli',
  '@angular/compiler',
  '@angular/common',
  '@angular/forms',
  '@angular/router',
  '@angular/platform-browser',
  'rxjs',
  'tslib',
  'typescript',
]) {
  if (wanted[name] && version(name) !== wanted[name]) {
    console.error(
      `${name} ${version(name)} is installed, but the Angular runner pins ${wanted[name]}.`,
    );
    process.exit(1);
  }
}
const angular = version('@angular/core');
const dir = `angular-${angular}`;

const hash = (text) => createHash('sha256').update(text).digest('base64url').slice(0, 8);
const started = Date.now();
const files = {};
function emit(name, ext, text) {
  const file = `${name}-${hash(text)}.${ext}`;
  writeFileSync(join(out, dir, file), text);
  files[name] = `/runtime/${dir}/${file}`;
  return text.length;
}

rmSync(out, { recursive: true, force: true });
mkdirSync(join(out, dir), { recursive: true });

/* ---------- the compiler worker ---------- */

const shims = join(pkg, 'src', 'angular', 'shims');
const NODE_BUILTINS = new Set([
  'fs',
  'os',
  'path',
  'url',
  'module',
  'crypto',
  'perf_hooks',
  'inspector',
  'child_process',
  'worker_threads',
  'util',
  'events',
  'stream',
  'buffer',
  'assert',
  'readline',
  'tty',
  'net',
  'v8',
  'vm',
  'process',
  'fs/promises',
]);
const SHIMMED = { os: 'os.ts', path: 'path.ts', url: 'url.ts', module: 'module.ts' };
const nodeShims = {
  name: 'node-shims',
  setup(b) {
    b.onResolve({ filter: /.*/ }, (args) => {
      const id = args.path.replace(/^node:/, '');
      if (NODE_BUILTINS.has(id)) return { path: join(shims, SHIMMED[id] ?? 'empty.ts') };
      // The CLI's watch mode and argument parsing are never used by the worker.
      if (id === 'chokidar' || id === 'yargs' || id.startsWith('yargs/'))
        return { path: join(shims, 'empty.ts') };
      return undefined;
    });
  },
};
const compiler = await build({
  entryPoints: [join(pkg, 'src', 'angular', 'worker.ts')],
  bundle: true,
  write: false,
  format: 'iife',
  platform: 'browser',
  target: 'es2022',
  minify: true,
  legalComments: 'none',
  logLevel: 'error',
  mainFields: ['module', 'main'],
  conditions: ['module', 'import', 'default'],
  define: {
    'import.meta.url': '"file:///runtime/compiler.js"',
    'process.env.NODE_ENV': '"production"',
  },
  // A minimal `process` (the compiler reads process.env and times its phases with hrtime); `browser: true`
  // keeps TypeScript from treating the worker as Node.
  banner: {
    js: "var process={browser:true,env:{},platform:'browser',version:'',versions:{},argv:[],cwd:function(){return '/'},memoryUsage:function(){return {heapUsed:0,rss:0}},hrtime:function(p){var t=performance.now(),s=Math.floor(t/1e3),n=Math.floor((t%1e3)*1e6);if(!p)return [s,n];var ds=s-p[0],dn=n-p[1];if(dn<0){ds--;dn+=1e9}return [ds,dn]}};",
  },
  plugins: [nodeShims],
});
const compilerBytes = emit('compiler', 'js', compiler.outputFiles[0].text);

/* ---------- the compiler environment ---------- */

// The same logic the tests use (src/angular/node-environment.ts), run through esbuild.
const envModule = await build({
  entryPoints: [join(pkg, 'src', 'angular', 'node-environment.ts')],
  bundle: true,
  write: false,
  format: 'esm',
  platform: 'node',
  packages: 'external',
  logLevel: 'error',
});
const envFile = join(out, '.node-environment.mjs');
writeFileSync(envFile, envModule.outputFiles[0].text);
const { nodeEnvironment } = await import(`file:///${envFile.split('\\').join('/')}`);
rmSync(envFile);
const environment = nodeEnvironment();
const environmentBytes = emit('environment', 'json', JSON.stringify(environment));

/* ---------- the framework for the preview ---------- */

// The Angular linker turns the packages' partial declarations into full
// definitions at build time (as the Angular CLI does), so the preview never
// needs the JIT compiler or eval.
const { default: linkerPlugin } = await import('@angular/compiler-cli/linker/babel');
// The linker needs the Babel version compiler-cli itself depends on (Babel 8).
const cliRequire = createRequire(require.resolve('@angular/compiler-cli/package.json'));
const { transformAsync } = await import(pathToFileURL(cliRequire.resolve('@babel/core')).href);
const angularLinker = {
  name: 'angular-linker',
  setup(b) {
    b.onLoad({ filter: /[\\/]node_modules[\\/]@angular[\\/].*\.m?js$/ }, async (args) => {
      const code = readFileSync(args.path, 'utf8');
      if (!code.includes('ɵɵngDeclare')) return { contents: code, loader: 'js' };
      const result = await transformAsync(code, {
        filename: args.path,
        babelrc: false,
        configFile: false,
        compact: false,
        sourceMaps: false,
        plugins: [linkerPlugin],
      });
      return { contents: result?.code ?? code, loader: 'js' };
    });
  },
};
const vendor = await build({
  entryPoints: [join(pkg, 'src', 'preview', 'vendor-angular.ts')],
  bundle: true,
  write: false,
  format: 'iife',
  platform: 'browser',
  target: 'es2022',
  minify: true,
  legalComments: 'none',
  logLevel: 'error',
  conditions: ['es2022', 'module', 'browser', 'import', 'default'],
  mainFields: ['es2022', 'module', 'browser', 'main'],
  // As the CLI's AOT builds: no JIT; development checks stay on (clearer errors in the preview).
  define: { ngJitMode: 'false', ngI18nClosureMode: 'false' },
  plugins: [angularLinker],
});
const vendorBytes = emit('vendor', 'js', vendor.outputFiles[0].text);

const manifest = {
  angular: {
    version: angular,
    typescript: version('typescript'),
    compiler: files.compiler,
    environment: files.environment,
    vendor: files.vendor,
  },
};
writeFileSync(join(out, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`);
const kb = (n) => `${Math.round(n / 1024)} KB`;
console.log(
  `Browser runtime (Angular ${angular}): compiler ${kb(compilerBytes)}, environment ${kb(environmentBytes)}, vendor ${kb(vendorBytes)} (uncompressed) in ${Date.now() - started} ms.`,
);
