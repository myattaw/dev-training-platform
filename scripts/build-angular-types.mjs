// Collects the installed Angular, RxJS and tslib type definitions into one JSON
// file for the workspace editor (apps/web/public/editor/angular-types.json),
// so Monaco's TypeScript worker can type-check Angular assignments and offer
// real completions, hovers and signature help for the framework's APIs.
//
// The versions are exactly those installed (and baked into the Angular runner
// image): the editor never suggests an API the build would reject. Loaded
// lazily, only in Angular workspaces.
//
// Output: { version, files: { "node_modules/<pkg>/<path>.d.ts": text } }, with
// an index.d.ts per package entry point (`@angular/core/rxjs-interop`, `rxjs/operators`)
// that re-exports its types file, so classic node module resolution finds it.
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, posix, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const modules = join(root, 'node_modules');
const PACKAGES = [
  '@angular/core',
  '@angular/common',
  '@angular/forms',
  '@angular/router',
  '@angular/platform-browser',
  'rxjs',
  'tslib',
];
/** Entry points learners import (others are skipped to keep the file small). */
const SKIP = /\/(?:locales|schematics|upgrade|esm5|esm|cjs|third_party)(?:\/|$)/;

const files = {};
const add = (path, text) => {
  files[posix.normalize(path.split('\\').join('/'))] = text;
};

function walk(dir, visit) {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) {
      if (name === 'node_modules') continue;
      walk(full, visit);
    } else visit(full);
  }
}

for (const pkg of PACKAGES) {
  const base = join(modules, pkg);
  const manifest = JSON.parse(readFileSync(join(base, 'package.json'), 'utf8'));
  walk(base, (full) => {
    const rel = relative(base, full).split('\\').join('/');
    if (!rel.endsWith('.d.ts') || SKIP.test(`/${rel}`)) return;
    add(`node_modules/${pkg}/${rel}`, readFileSync(full, 'utf8'));
  });
  // Entry points: package.json "exports" (or "types") → <entry>/index.d.ts re-exports.
  const entries = [];
  if (manifest.exports && typeof manifest.exports === 'object') {
    for (const [key, value] of Object.entries(manifest.exports)) {
      const types = typeof value === 'object' && value ? (value.types ?? value.typings) : undefined;
      if (typeof types === 'string' && key.startsWith('.') && !key.includes('*'))
        entries.push([key, types]);
    }
  }
  const main = manifest.types ?? manifest.typings;
  if (typeof main === 'string' && !entries.some(([k]) => k === '.')) entries.push(['.', main]);
  for (const [key, types] of entries) {
    if (SKIP.test(`/${key.slice(2)}`)) continue;
    const entryDir = posix.join(`node_modules/${pkg}`, key);
    const target = posix.join(`node_modules/${pkg}`, types).replace(/\.d\.ts$/, '');
    if (!existsSync(join(base, types))) continue;
    let spec = posix.relative(entryDir, target);
    if (!spec.startsWith('.')) spec = `./${spec}`;
    const index = `${entryDir}/index.d.ts`;
    if (!(index in files)) add(index, `export * from '${spec}';\n`);
  }
}

const version = JSON.parse(
  readFileSync(join(modules, '@angular/core/package.json'), 'utf8'),
).version;
const out = join(root, 'apps/web/public/editor/angular-types.json');
mkdirSync(dirname(out), { recursive: true });
const json = JSON.stringify({ version, files });
writeFileSync(out, json);
console.log(
  `Angular ${version} types for the editor: ${Object.keys(files).length} files, ${Math.round(json.length / 1024)} KB.`,
);
