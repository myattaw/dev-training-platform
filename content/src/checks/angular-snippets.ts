import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { basename, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { NgtscProgram } from '@angular/compiler-cli';
import { normalizeOutput, type TrackSource, type ValidationIssue } from '@pracstack/content-model';
import * as ts from 'typescript';
import { ANGULAR_IMPORT, collectSnippets, type Snippet } from './typescript-snippets';

/**
 * Checks the Angular and RxJS code in Skill Mastery questions with the real
 * framework:
 *
 * - every snippet is compiled by the Angular compiler (ngtsc, AOT) with
 *   `strictTemplates`, so templates are type-checked like in an Angular app:
 *   an unknown property, a wrong event type or an unclosed `@if` block is a
 *   compile error. Answer keys of `compiles`, `options-compile` and
 *   `type-equals` questions must agree with it, and fill-in-blank templates
 *   must compile with every accepted answer;
 * - predict-output snippets are run (ES modules, real @angular/core and RxJS)
 *   and must print exactly the expected answer;
 * - `renders`, `logs` and `throws` questions are run in a DOM (jsdom, in a
 *   child process): the component is rendered with zoneless change
 *   detection, the actions applied, and the key compared with what it shows,
 *   logs or throws.
 *
 * Results are cached in content/.snippets (keyed by the snippets and the
 * Angular version), so unchanged content does not recompile.
 */

const CHECK_VERSION = 1;
const here = fileURLToPath(new URL('.', import.meta.url));
const WORK_DIR = join(here, '..', '..', '.snippets', 'angular');
const CACHE_FILE = join(here, '..', '..', '.snippets', 'angular-cache.json');
const RUNTIME = join(here, 'angular-runtime.mjs');

const OPTIONS = {
  strict: true,
  noImplicitReturns: true,
  target: ts.ScriptTarget.ES2022,
  module: ts.ModuleKind.ESNext,
  moduleResolution: ts.ModuleResolutionKind.Bundler,
  lib: ['lib.es2022.d.ts', 'lib.dom.d.ts'],
  types: [],
  skipLibCheck: true,
  experimentalDecorators: true,
  moduleDetection: ts.ModuleDetectionKind.Force,
  // Angular compiler options, as in PracStack's own tsconfig.
  strictTemplates: true,
  strictInjectionParameters: true,
  strictInputAccessModifiers: true,
};

interface RunResult {
  readonly text?: string;
  readonly logs: readonly string[];
  readonly errors: readonly string[];
}

const collapse = (s: string): string => s.replace(/\s+/g, ' ').trim();

export async function checkAngularSnippets(
  tracks: readonly TrackSource[],
  options: { readonly workDir?: string; readonly cache?: boolean } = {},
): Promise<ValidationIssue[]> {
  const snippets = collectSnippets(tracks).filter((s) => ANGULAR_IMPORT.test(s.source));
  if (snippets.length === 0) return [];
  const require = createRequire(import.meta.url);
  const angularVersion = (require('@angular/core/package.json') as { version: string }).version;
  // Results are cached per snippet (each is an independent file and job), so a
  // changed question rechecks only its own snippets.
  const base = createHash('sha256')
    .update(JSON.stringify({ CHECK_VERSION, angularVersion }))
    .update(readFileSync(RUNTIME))
    .digest('hex');
  const keyOf = (s: Snippet) =>
    createHash('sha256').update(base).update(JSON.stringify(s)).digest('hex');
  const useCache = options.cache ?? true;
  let cached: Record<string, ValidationIssue[]> = {};
  if (useCache && existsSync(CACHE_FILE)) {
    try {
      const file = JSON.parse(readFileSync(CACHE_FILE, 'utf8')) as {
        entries?: Record<string, ValidationIssue[]>;
      };
      cached = file.entries ?? {};
    } catch {
      cached = {};
    }
  }
  const keys = new Map(snippets.map((s) => [s, keyOf(s)]));
  const missing = snippets.filter((s) => !((keys.get(s) ?? '') in cached));
  const fresh: Record<string, ValidationIssue[]> = {};
  if (missing.length > 0) {
    // A directory per process: content builds can run at the same time (e.g. test files).
    const found = check(missing, options.workDir ?? `${WORK_DIR}-${process.pid}`);
    for (const s of missing) fresh[keys.get(s)!] = found.filter((i) => i.path === s.path);
  }
  const entries = { ...cached, ...fresh };
  if (useCache && missing.length > 0) {
    // Keep only the current snippets' entries, so the file does not grow forever.
    const current = Object.fromEntries([...keys.values()].map((k) => [k, entries[k] ?? []]));
    mkdirSync(join(WORK_DIR, '..'), { recursive: true });
    writeFileSync(CACHE_FILE, JSON.stringify({ entries: current }));
  }
  // Snippets of one question share its path: report each issue once.
  const seen = new Set<string>();
  return snippets
    .flatMap((s) => entries[keys.get(s)!] ?? [])
    .filter((i) => {
      const id = `${i.path}\u0000${i.message}`;
      if (seen.has(id)) return false;
      seen.add(id);
      return true;
    });
}

function check(snippets: readonly Snippet[], workDir: string): ValidationIssue[] {
  rmSync(workDir, { recursive: true, force: true });
  const src = join(workDir, 'src');
  const out = join(workDir, 'out');
  mkdirSync(src, { recursive: true });
  const fileOf = new Map<Snippet, string>();
  for (const s of snippets) {
    const file = join(src, basename(s.fileName));
    writeFileSync(file, s.source);
    fileOf.set(s, file);
  }

  const options = { ...OPTIONS, rootDir: src, outDir: out };
  const host = ts.createCompilerHost(options);
  const write = host.writeFile;
  host.writeFile = (name, text, ...rest) => write(name.replace(/\.js$/, '.mjs'), text, ...rest);
  const program = new NgtscProgram([...fileOf.values()], options as never, host);
  const diagnostics = [
    ...program.getTsSyntacticDiagnostics(),
    ...program.getTsOptionDiagnostics(),
    ...program.getNgOptionDiagnostics(),
    ...program.getTsSemanticDiagnostics(),
    ...program.getNgStructuralDiagnostics(),
    ...program.getNgSemanticDiagnostics(),
  ];
  const errorsByFile = new Map<string, string[]>();
  for (const d of diagnostics) {
    if (d.category !== ts.DiagnosticCategory.Error) continue;
    const name = d.file ? basename(d.file.fileName) : '(global)';
    const where =
      d.file && d.start !== undefined
        ? d.file.getLineAndCharacterOfPosition(d.start).line + 1
        : undefined;
    const text = ts.flattenDiagnosticMessageText(d.messageText, ' ');
    const list = errorsByFile.get(name) ?? [];
    list.push(where ? `line ${where}: ${text}` : text);
    errorsByFile.set(name, list);
  }
  const global = errorsByFile.get('(global)');
  if (global) throw new Error(`Angular snippet compiler setup is broken: ${global.join('; ')}`);

  const issues: ValidationIssue[] = [];
  const toRun: Snippet[] = [];
  for (const s of snippets) {
    const errors = errorsByFile.get(basename(s.fileName)) ?? [];
    if (s.keySaysCompiles !== undefined) {
      const compiles = errors.length === 0;
      if (compiles !== s.keySaysCompiles) {
        issues.push({
          severity: 'error',
          path: s.path,
          message: compiles
            ? 'answer key says this does not compile, but it does'
            : `answer key says this compiles, but it does not: ${errors.join('; ')}`,
        });
      }
      continue;
    }
    for (const message of errors) {
      issues.push({ severity: 'error', path: s.path, message: `does not compile: ${message}` });
    }
    if (errors.length === 0 && (s.expectedOutput !== undefined || s.runtime)) toRun.push(s);
  }
  if (toRun.length === 0) return issues;

  program.emit();
  const jobs = toRun.map((s, i) => ({
    id: String(i),
    file: join(out, basename(s.fileName).replace(/\.ts$/, '.mjs')),
    ...(s.runtime && s.runtime.kind === 'renders'
      ? { component: s.runtime.component ?? 'App' }
      : s.runtime?.component
        ? { component: s.runtime.component }
        : {}),
    ...(s.runtime?.actions ? { actions: s.runtime.actions } : {}),
  }));
  // TestBed snippets set up Angular's test environment, which conflicts with the
  // applications the other snippets bootstrap: each group runs in its own process.
  const testing = /from\s+['"]@angular\/(?:core|platform-browser)\/testing['"]/;
  const results: Record<string, RunResult> = {};
  const groups = [
    jobs.filter((_, i) => !testing.test(toRun[i]?.source ?? '')),
    jobs.filter((_, i) => testing.test(toRun[i]?.source ?? '')),
  ];
  for (const [g, group] of groups.entries()) {
    if (group.length === 0) continue;
    const jobsFile = join(workDir, `jobs-${g}.json`);
    writeFileSync(jobsFile, JSON.stringify(group));
    const child = spawnSync(process.execPath, [RUNTIME, jobsFile], {
      encoding: 'utf8',
      timeout: 300_000,
      maxBuffer: 64 * 1024 * 1024,
    });
    const last = (child.stdout ?? '').trim().split('\n').pop() ?? '';
    try {
      Object.assign(results, JSON.parse(last) as Record<string, RunResult>);
    } catch {
      throw new Error(
        `Angular snippet runtime failed: ${child.error?.message ?? ''} ${(child.stderr ?? '').slice(0, 2000)}`,
      );
    }
  }

  toRun.forEach((s, i) => {
    const r = results[String(i)];
    if (!r) {
      issues.push({ severity: 'error', path: s.path, message: 'was not run' });
      return;
    }
    const issue = (message: string) => issues.push({ severity: 'error', path: s.path, message });
    const runtime = s.runtime;
    if (!runtime) {
      if (r.errors.length > 0) issue(`throws: ${r.errors.join('; ')}`);
      else if (normalizeOutput(r.logs.join('\n')) !== normalizeOutput(s.expectedOutput ?? '')) {
        issue(
          `expected output ${JSON.stringify(s.expectedOutput)} but the code prints ${JSON.stringify(r.logs.join('\n'))}`,
        );
      }
      return;
    }
    if (runtime.kind === 'throws') {
      const error = runtime.error ?? '';
      if (!r.errors.some((e) => e.includes(error))) {
        issue(
          `expected an error containing ${JSON.stringify(error)}, got ${r.errors.length ? JSON.stringify(r.errors) : 'none'}`,
        );
      }
      return;
    }
    if (r.errors.length > 0) {
      issue(`throws: ${r.errors.join('; ')}`);
      return;
    }
    const actual = runtime.kind === 'renders' ? (r.text ?? '') : r.logs.join(', ');
    const correct = runtime.options.filter((o) => o.correct);
    if (correct.length !== 1) {
      issue(`a "${runtime.kind}" question needs exactly one correct option`);
      return;
    }
    if (collapse(correct[0]?.code ?? '') !== collapse(actual)) {
      issue(
        `key ${JSON.stringify(correct[0]?.code)} but the code ${runtime.kind === 'renders' ? 'renders' : 'logs'} ${JSON.stringify(actual)}`,
      );
    }
    for (const o of runtime.options) {
      if (!o.correct && collapse(o.code) === collapse(actual)) {
        issue(`wrong option ${JSON.stringify(o.code)} is also what the code produces`);
      }
    }
  });
  return issues;
}
