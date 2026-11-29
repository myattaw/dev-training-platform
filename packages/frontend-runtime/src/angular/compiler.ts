import {
  type AbsoluteFsPath,
  type CompilerOptions,
  NgtscCompilerHost,
  NgtscProgram,
  readConfiguration,
  setFileSystem,
} from '@angular/compiler-cli';
import ts from 'typescript';
import { loopGuard } from './loop-guard';
import { MemoryFileSystem, normalizePath } from './vfs';

/**
 * Compiles a real Angular project with the real Angular compiler (ngtsc, AOT,
 * with the project's own tsconfig: strict templates) over an in-memory file
 * system. Used in a Web Worker in the learner's browser (worker.ts) and, the
 * same code, by the tests in Node.
 *
 * Output: one CommonJS module per source file (the preview runtime links them
 * with the pinned framework bundle; see ../preview/loader.ts), the global
 * styles from angular.json, and diagnostics with project-relative file, line
 * and column (template errors point into the component's `.html` file).
 */

/** The framework files the compiler needs, from the pinned toolchain (see scripts/build.mjs). */
export interface AngularCompilerEnvironment {
  /** Angular version, e.g. `22.3.0`. */
  readonly version: string;
  /** TypeScript's own lib files, by name (`lib.es2022.d.ts`). */
  readonly libs: Readonly<Record<string, string>>;
  /** `node_modules/<package>/…` declaration files and package.json manifests. */
  readonly packages: Readonly<Record<string, string>>;
}

export interface CompileDiagnostic {
  /** Project-relative path, e.g. `src/app/cart/cart.html`. */
  readonly file?: string;
  readonly line?: number;
  readonly column?: number;
  /** `TS2339`, `NG8002`, … */
  readonly code: string;
  readonly severity: 'error' | 'warning';
  readonly message: string;
}

export interface CompiledProject {
  /** Whether the project compiled without errors (warnings allowed). */
  readonly ok: boolean;
  readonly diagnostics: readonly CompileDiagnostic[];
  /** Module id (`src/app/app.js`) → CommonJS code. Empty when there are errors. */
  readonly modules: Readonly<Record<string, string>>;
  /** The entry module id (`src/main.js`). */
  readonly entry: string;
  /** Global styles (angular.json `styles`), concatenated. */
  readonly styles: string;
  readonly timings: { readonly analyzeMs: number; readonly emitMs: number };
}

const ROOT = '/project';
const OUT = '/out';
const LIB = '/typescript/lib';
const MAX_DIAGNOSTICS = 50;

export class AngularProjectCompiler {
  private readonly fs = new MemoryFileSystem(LIB);
  private projectFiles: string[] = [];
  private previous: NgtscProgram | undefined;
  private readonly sourceCache = new Map<string, ts.SourceFile>();

  constructor(readonly environment: AngularCompilerEnvironment) {
    for (const [name, text] of Object.entries(environment.libs))
      this.fs.addFile(`${LIB}/${name}`, text);
    for (const [path, text] of Object.entries(environment.packages))
      this.fs.addFile(`${ROOT}/${path}`, text);
  }

  /** Compiles the whole project (path → content, project-relative). */
  compile(files: Readonly<Record<string, string>>): CompiledProject {
    setFileSystem(this.fs);
    for (const p of this.projectFiles) this.fs.removeFile(p as AbsoluteFsPath);
    this.fs.removeDeep(OUT as AbsoluteFsPath);
    this.projectFiles = [];
    for (const [path, content] of Object.entries(files)) {
      const rel = normalizePath(path);
      if (rel.startsWith('..') || rel.startsWith('/') || rel.startsWith('node_modules/')) continue;
      const abs = `${ROOT}/${rel}`;
      this.fs.addFile(abs, content);
      this.projectFiles.push(abs);
    }

    const started = performance.now();
    const config = readConfiguration(`${ROOT}/tsconfig.app.json`);
    const configErrors = config.errors.filter((d) => d.category === ts.DiagnosticCategory.Error);
    if (configErrors.length > 0) return this.failed(configErrors, started);

    const options: CompilerOptions = {
      ...config.options,
      // As the Angular CLI builds an application: full AOT output, no declarations.
      noEmit: false,
      noEmitOnError: false,
      declaration: false,
      sourceMap: false,
      inlineSourceMap: false,
      incremental: false,
      composite: false,
      rootDir: ROOT,
      outDir: OUT,
      supportTestBed: false,
      supportJitMode: false,
    };
    const host = new NgtscCompilerHost(this.fs, options);
    // Framework and lib declarations are parsed once per worker (they never change).
    const getSourceFile = host.getSourceFile.bind(host);
    host.getSourceFile = (
      fileName: string,
      languageVersion: ts.ScriptTarget | ts.CreateSourceFileOptions,
      onError?: (message: string) => void,
      shouldCreate?: boolean,
    ) => {
      const stable = fileName.startsWith(LIB) || fileName.includes('/node_modules/');
      const cached = stable ? this.sourceCache.get(fileName) : undefined;
      if (cached) return cached;
      const sf = (getSourceFile as ts.CompilerHost['getSourceFile'])(
        fileName,
        languageVersion,
        onError,
        shouldCreate,
      );
      if (sf && stable) this.sourceCache.set(fileName, sf);
      return sf;
    };

    const program = new NgtscProgram(config.rootNames, options, host, this.previous);
    const diagnostics: ts.Diagnostic[] = [
      ...program.getTsOptionDiagnostics(),
      ...program.getNgOptionDiagnostics(),
      ...program.getTsSyntacticDiagnostics(),
    ];
    if (!diagnostics.some(isError)) {
      diagnostics.push(...program.getTsSemanticDiagnostics());
      diagnostics.push(...program.getNgStructuralDiagnostics());
      if (!diagnostics.some(isError)) diagnostics.push(...program.getNgSemanticDiagnostics());
    }
    this.previous = program;
    const analyzed = performance.now();
    if (diagnostics.some(isError)) return this.failed(diagnostics, started, analyzed);

    const emitted = program.emit();
    diagnostics.push(...emitted.diagnostics);
    if (diagnostics.some(isError)) return this.failed(diagnostics, started, analyzed);

    const modules: Record<string, string> = {};
    for (const out of this.fs.filesUnder(OUT)) {
      if (!out.endsWith('.js')) continue;
      const id = out.slice(OUT.length + 1);
      modules[id] = toCommonJs(this.fs.readFile(out as AbsoluteFsPath), id);
    }
    return {
      ok: true,
      diagnostics: convert(diagnostics),
      modules,
      entry: entryModule(config.rootNames),
      styles: this.globalStyles(),
      timings: {
        analyzeMs: Math.round(analyzed - started),
        emitMs: Math.round(performance.now() - analyzed),
      },
    };
  }

  private failed(
    diagnostics: readonly ts.Diagnostic[],
    started: number,
    analyzed = performance.now(),
  ): CompiledProject {
    return {
      ok: false,
      diagnostics: convert(diagnostics),
      modules: {},
      entry: '',
      styles: '',
      timings: { analyzeMs: Math.round(analyzed - started), emitMs: 0 },
    };
  }

  /** angular.json's build `styles` (CSS files of the project), in order. */
  private globalStyles(): string {
    try {
      const workspace = JSON.parse(this.fs.readFile(`${ROOT}/angular.json` as AbsoluteFsPath)) as {
        projects?: Record<string, { architect?: { build?: { options?: { styles?: unknown[] } } } }>;
      };
      const project = Object.values(workspace.projects ?? {})[0];
      const styles = project?.architect?.build?.options?.styles ?? [];
      return styles
        .map((s) => (typeof s === 'string' ? s : (s as { input?: string }).input))
        .filter((s): s is string => typeof s === 'string' && s.endsWith('.css'))
        .map((s) => {
          const path = `${ROOT}/${normalizePath(s)}` as AbsoluteFsPath;
          return this.fs.exists(path) ? this.fs.readFile(path) : '';
        })
        .join('\n');
    } catch {
      return '';
    }
  }
}

const isError = (d: ts.Diagnostic) => d.category === ts.DiagnosticCategory.Error;

function entryModule(rootNames: readonly string[]): string {
  const main =
    rootNames.find((n) => /\/main\.ts$/.test(n)) ?? rootNames[0] ?? `${ROOT}/src/main.ts`;
  return main.slice(ROOT.length + 1).replace(/\.ts$/, '.js');
}

/** ES module output → CommonJS for the preview runtime's module loader, with loop guards. */
function toCommonJs(code: string, fileName: string): string {
  return ts.transpileModule(code, {
    fileName,
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      esModuleInterop: false,
      importHelpers: false,
      sourceMap: false,
      removeComments: false,
    },
    transformers: { before: [loopGuard] },
  }).outputText;
}

function convert(diagnostics: readonly ts.Diagnostic[]): CompileDiagnostic[] {
  const out: CompileDiagnostic[] = [];
  const seen = new Set<string>();
  for (const d of diagnostics) {
    if (d.category !== ts.DiagnosticCategory.Error && d.category !== ts.DiagnosticCategory.Warning)
      continue;
    const message = ts.flattenDiagnosticMessageText(d.messageText, '\n').slice(0, 1000);
    const code = diagnosticCode(d.code);
    let file: string | undefined;
    let line: number | undefined;
    let column: number | undefined;
    if (d.file) {
      const name = normalizePath(d.file.fileName);
      file = name.startsWith(`${ROOT}/`) ? name.slice(ROOT.length + 1) : undefined;
      if (d.start !== undefined) {
        const pos = d.file.getLineAndCharacterOfPosition(d.start);
        line = pos.line + 1;
        column = pos.character + 1;
      }
    }
    const key = `${file}:${line}:${column}:${message}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({
      ...(file ? { file } : {}),
      ...(line !== undefined ? { line, column } : {}),
      code,
      severity: d.category === ts.DiagnosticCategory.Error ? 'error' : 'warning',
      message,
    });
    if (out.length >= MAX_DIAGNOSTICS) break;
  }
  return out;
}

/** Angular reports its codes as negative numbers prefixed with -99 (NG8002 → -998002). */
function diagnosticCode(code: number): string {
  const s = String(code);
  return s.startsWith('-99') ? `NG${s.slice(3)}` : `TS${code}`;
}
