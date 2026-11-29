import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, relative } from 'node:path';
import type { AngularCompilerEnvironment } from './compiler';

/**
 * Builds the compiler environment from the installed (pinned) toolchain, in
 * Node: for the tests, and for scripts/build.mjs, which writes it as the
 * static files the browser downloads. Never part of the browser bundle.
 */

/** Packages whose declarations the compiler reads (what learner projects may import). */
export const ANGULAR_PACKAGES = [
  '@angular/core',
  '@angular/common',
  '@angular/forms',
  '@angular/router',
  '@angular/platform-browser',
  'rxjs',
  'tslib',
] as const;

/** Declaration folders learners never import (kept out to keep the download small). */
const SKIP =
  /\/(?:locales|schematics|upgrade|esm5|esm|cjs|third_party|src\/internal\/testing)(?:\/|$)/;
/** The default lib of the projects' target (ES2022, no `lib` option). */
const ROOT_LIB = 'lib.es2022.full.d.ts';

const require = createRequire(import.meta.url);

function packageDir(name: string): string {
  return dirname(require.resolve(`${name}/package.json`));
}

function walk(dir: string, visit: (full: string) => void): void {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) {
      if (name !== 'node_modules') walk(full, visit);
    } else visit(full);
  }
}

/** TypeScript's lib files reachable from the default lib (`/// <reference lib>`). */
export function typeScriptLibs(): Record<string, string> {
  const dir = join(packageDir('typescript'), 'lib');
  const libs: Record<string, string> = {};
  const queue = [ROOT_LIB];
  while (queue.length > 0) {
    const name = queue.pop() as string;
    if (name in libs) continue;
    const text = readFileSync(join(dir, name), 'utf8');
    libs[name] = text;
    for (const m of text.matchAll(/\/\/\/\s*<reference\s+lib="([^"]+)"/g))
      queue.push(`lib.${(m[1] ?? '').toLowerCase()}.d.ts`);
  }
  return libs;
}

/** Declarations and package.json manifests, as `node_modules/<pkg>/<path>`. */
export function packageFiles(): Record<string, string> {
  const files: Record<string, string> = {};
  for (const pkg of ANGULAR_PACKAGES) {
    const base = packageDir(pkg);
    walk(base, (full) => {
      const rel = relative(base, full).split('\\').join('/');
      const keep = rel.endsWith('.d.ts') ? !SKIP.test(`/${rel}`) : /(^|\/)package\.json$/.test(rel);
      if (keep) files[`node_modules/${pkg}/${rel}`] = readFileSync(full, 'utf8');
    });
  }
  return files;
}

export function angularVersion(): string {
  return (
    JSON.parse(readFileSync(join(packageDir('@angular/core'), 'package.json'), 'utf8')) as {
      version: string;
    }
  ).version;
}

export function nodeEnvironment(): AngularCompilerEnvironment {
  return { version: angularVersion(), libs: typeScriptLibs(), packages: packageFiles() };
}

/** Reads a project folder (path → content), e.g. a challenge's starter. */
export function readProject(dir: string): Record<string, string> {
  const files: Record<string, string> = {};
  if (!existsSync(dir)) return files;
  walk(dir, (full) => {
    files[relative(dir, full).split('\\').join('/')] = readFileSync(full, 'utf8');
  });
  return files;
}
