import type * as Monaco from 'monaco-editor';
import type { MonacoApi } from '../../../shared/editor/monaco-loader';

/**
 * TypeScript in Angular projects: Monaco's TypeScript worker with the real
 * Angular 22.3, RxJS and tslib type definitions (the versions the runner
 * builds with; scripts/build-angular-types.mjs) and the project's compiler
 * settings. Completions, auto-imports offered by the worker, signature help,
 * hover documentation and type errors for `.ts` files then come from the
 * TypeScript language service itself, across the project's files.
 *
 * Every model of the project is synced to the worker eagerly (not only the
 * files opened so far), so imports of files the learner has not opened
 * resolve: without it the worker sees only the models it was asked about and
 * reports "Cannot find module '../catalog/product'" (TS2307) for correct code.
 *
 * What it does not do: check templates against components (that needs the
 * Angular compiler: the in-browser build reports template errors, with file
 * and line). Template help is separate (angular-templates.ts).
 *
 * The TypeScript settings are global to Monaco (one worker), and the coding
 * challenges use different ones (no DOM, CommonJS): enable returns a function
 * that restores them, called when the Angular workspace closes.
 */

interface TypesFile {
  readonly version: string;
  readonly files: Readonly<Record<string, string>>;
}

let types: Promise<TypesFile> | undefined;
let users = 0;
let saved:
  | {
      readonly options: Monaco.typescript.CompilerOptions;
      readonly libs: { content: string; filePath?: string }[];
      readonly eager: boolean;
    }
  | undefined;

function loadTypes(): Promise<TypesFile> {
  types ??= fetch('/editor/angular-types.json').then(async (res) => {
    if (!res.ok) throw new Error(`Angular types: HTTP ${res.status}`);
    return (await res.json()) as TypesFile;
  });
  types.catch(() => (types = undefined));
  return types;
}

/** Switches the TypeScript worker to Angular projects; call the result to switch back. */
export async function enableAngularTypeScript(monaco: MonacoApi): Promise<() => void> {
  const ts = monaco.typescript;
  users++;
  let released = false;
  const release = () => {
    if (released) return;
    released = true;
    users--;
    if (users === 0 && saved) {
      ts.typescriptDefaults.setCompilerOptions(saved.options);
      ts.typescriptDefaults.setExtraLibs(saved.libs);
      ts.typescriptDefaults.setEagerModelSync(saved.eager);
      saved = undefined;
    }
  };
  if (users > 1) return release;
  saved = {
    options: ts.typescriptDefaults.getCompilerOptions(),
    libs: Object.entries(ts.typescriptDefaults.getExtraLibs()).map(([filePath, lib]) => ({
      content: lib.content,
      filePath,
    })),
    eager: ts.typescriptDefaults.getEagerModelSync(),
  };
  // Every file of the project, opened or not, is part of the program.
  ts.typescriptDefaults.setEagerModelSync(true);
  // As in the project's tsconfig.json (strict, decorators, ES2022 with the DOM).
  ts.typescriptDefaults.setCompilerOptions({
    target: ts.ScriptTarget.ESNext,
    module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.NodeJs,
    lib: ['es2022', 'dom', 'dom.iterable'],
    strict: true,
    noImplicitOverride: true,
    noImplicitReturns: true,
    noFallthroughCasesInSwitch: true,
    noPropertyAccessFromIndexSignature: true,
    experimentalDecorators: true,
    skipLibCheck: true,
    allowNonTsExtensions: true,
  });
  try {
    const file = await loadTypes();
    if (released) return release;
    // The coding challenges' minimal `console` declaration is left out: the DOM declares it.
    ts.typescriptDefaults.setExtraLibs(
      Object.entries(file.files).map(([path, content]) => ({
        content,
        filePath: `file:///${path}`,
      })),
    );
  } catch (err) {
    // Without the types the editor still works; imports from Angular show as unresolved.
    console.error(err);
  }
  return release;
}
