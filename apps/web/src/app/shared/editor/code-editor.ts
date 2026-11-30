import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  effect,
  type ElementRef,
  inject,
  input,
  model,
  output,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import type * as Monaco from 'monaco-editor';
import type { CompileDiagnostic } from './compile.models';
import { loadMonaco, MONACO_THEME, type MonacoApi } from './monaco-loader';
import { hasSyntaxCheck, SyntaxChecker } from './syntax-checker';

export type EditorLanguage = 'typescript' | 'java' | 'csharp' | 'python' | 'swift' | 'sql';

const LANGUAGES: Readonly<Record<EditorLanguage, { file: string; monacoId: string }>> = {
  typescript: { file: 'solution.ts', monacoId: 'typescript' },
  java: { file: 'Solution.java', monacoId: 'java' },
  csharp: { file: 'Solution.cs', monacoId: 'csharp' },
  python: { file: 'solution.py', monacoId: 'python' },
  swift: { file: 'Solution.swift', monacoId: 'swift' },
  sql: { file: 'query.sql', monacoId: 'pgsql' },
};

export type CompileResult =
  | { readonly ok: true; readonly js: string }
  | { readonly ok: false; readonly diagnostics: readonly CompileDiagnostic[] };

const ERROR_CATEGORY = 1;
/** Marker owner for diagnostics passed in (Monaco's TypeScript checker has its own). */
const DIAGNOSTICS_OWNER = 'pracstack';
/** Marker owner for the live syntax check (C#, Java). */
const SYNTAX_OWNER = 'pracstack-syntax';
const SYNTAX_CHECK_DELAY_MS = 300;

/**
 * A Monaco-powered TypeScript editor.
 *
 * - `fileName` identifies the virtual file. Changing it swaps the Monaco model,
 *   so one editor instance can be reused when navigating between challenges.
 * - `code` is a two-way binding: `[(code)]="mySignal"`.
 * - `compile()` type-checks and transpiles the current code via Monaco's TS worker.
 */
@Component({
  selector: 'app-code-editor',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <!--
      monaco-component: Monaco puts its context menu (in a shadow root) in this element,
      next to the editor, not inside it. Its theme colors are CSS variables set on
      .monaco-editor and .monaco-component only, so without the class the menu has no
      background, border or shadow (shared/editor/monaco-loader.ts).
    -->
    <div #host class="host monaco-component"></div>
    @if (failed()) {
      <div class="overlay" role="alert">
        <p>The editor could not be loaded. Check your connection and try again.</p>
        <button type="button" class="btn btn--sm" (click)="retry()">Try again</button>
      </div>
    } @else if (!ready()) {
      <div class="overlay" role="status">Loading editor…</div>
    }
  `,
  styles: `
    :host {
      display: block;
      position: relative;
      min-height: 0;
    }
    .host {
      position: absolute;
      inset: 0;
    }
    .overlay {
      position: absolute;
      inset: 0;
      display: flex;
      flex-direction: column;
      gap: var(--space-3);
      align-items: center;
      justify-content: center;
      padding: var(--space-4);
      color: var(--color-text-secondary);
      text-align: center;
    }
  `,
})
export class CodeEditor {
  readonly fileName = input.required<string>();
  /** `typescript` gets type checking and `compile()`; `sql` uses PostgreSQL highlighting. */
  readonly language = input<EditorLanguage>('typescript');
  readonly code = model.required<string>();
  /** Emitted on Ctrl/Cmd + Enter. */
  readonly runRequested = output<void>();
  /** Read-only, e.g. when a timed session has ended. */
  readonly readOnly = input(false);
  /**
   * Errors to underline in the code, e.g. a server compiler's (C#, Java), which
   * Monaco cannot check itself. A marker goes away when its line is edited, and
   * all of them when new diagnostics arrive. (TypeScript is checked live by Monaco.)
   */
  readonly diagnostics = input<readonly CompileDiagnostic[]>([]);

  /**
   * Every error underlined in the current file, by line: TypeScript's (Monaco's
   * checker, as you type), the C# and Java syntax check (as you type), and
   * compile errors from the server (after a run).
   */
  readonly errors = signal<readonly CompileDiagnostic[]>([]);
  private markersListener: Monaco.IDisposable | undefined;

  protected readonly ready = signal(false);
  protected readonly failed = signal(false);
  private readonly syntax = inject(SyntaxChecker);

  private readonly host = viewChild.required<ElementRef<HTMLElement>>('host');
  private monaco: MonacoApi | undefined;
  private editor: Monaco.editor.IStandaloneCodeEditor | undefined;
  private destroyed = false;

  constructor() {
    // Monaco needs a real DOM element, so we wait until the view is rendered.
    afterNextRender(() => void this.initEditor());

    // Swap the model whenever the file changes (e.g. navigating to another challenge).
    effect(() => {
      const fileName = this.fileName();
      if (this.ready()) untracked(() => this.useModel(fileName));
    });

    effect(() => {
      const readOnly = this.readOnly();
      if (this.ready()) this.editor?.updateOptions({ readOnly });
    });

    // Underline reported errors in the current file (after the model is in place).
    effect(() => {
      const diagnostics = this.diagnostics();
      this.fileName();
      if (this.ready()) untracked(() => this.showDiagnostics(diagnostics));
    });

    // Check C# and Java syntax shortly after typing stops.
    effect((onCleanup) => {
      const code = this.code();
      const language = this.language();
      const fileName = this.fileName();
      if (!this.ready()) return;
      if (!hasSyntaxCheck(language)) {
        untracked(() => this.showSyntaxErrors([]));
        return;
      }
      const timer = setTimeout(() => {
        void this.syntax.check(language, code).then((errors) => {
          // Only if nothing changed meanwhile (a newer check is on its way otherwise).
          if (this.code() === code && this.fileName() === fileName) this.showSyntaxErrors(errors);
        });
      }, SYNTAX_CHECK_DELAY_MS);
      onCleanup(() => clearTimeout(timer));
    });

    // Push external code changes (e.g. "Reset") into the editor.
    effect(() => {
      const code = this.code();
      const model = this.ready() ? this.editor?.getModel() : null;
      if (model && model.getValue() !== code) model.setValue(code);
    });

    inject(DestroyRef).onDestroy(() => {
      this.destroyed = true;
      this.editor?.getModel()?.dispose();
      this.markersListener?.dispose();
      this.editor?.dispose();
    });
  }

  async compile(): Promise<CompileResult> {
    const monaco = this.monaco;
    const model = this.editor?.getModel();
    if (!monaco || !model) {
      return {
        ok: false,
        diagnostics: [{ line: 1, column: 1, message: 'The editor is still loading.' }],
      };
    }

    const getWorker = await typeScriptWorker(monaco);
    const worker = await getWorker(model.uri);
    const file = model.uri.toString();

    const [syntactic, semantic] = await Promise.all([
      worker.getSyntacticDiagnostics(file),
      worker.getSemanticDiagnostics(file),
    ]);
    const errors = [...syntactic, ...semantic].filter((d) => d.category === ERROR_CATEGORY);
    if (errors.length > 0) {
      return {
        ok: false,
        diagnostics: errors.map((d) => {
          const pos = model.getPositionAt(d.start ?? 0);
          return {
            line: pos.lineNumber,
            column: pos.column,
            message: flattenMessage(d.messageText),
          };
        }),
      };
    }

    const output = await worker.getEmitOutput(file);
    const js = output.outputFiles.find((f) => f.name.endsWith('.js'))?.text;
    return js === undefined
      ? {
          ok: false,
          diagnostics: [{ line: 1, column: 1, message: 'TypeScript produced no output.' }],
        }
      : { ok: true, js };
  }

  protected retry(): void {
    this.failed.set(false);
    void this.initEditor();
  }

  private async initEditor(): Promise<void> {
    let monaco: MonacoApi;
    try {
      monaco = await loadMonaco();
    } catch (err) {
      console.error(err);
      if (!this.destroyed) this.failed.set(true);
      return;
    }
    if (this.destroyed) return;

    this.monaco = monaco;
    this.editor = monaco.editor.create(this.host().nativeElement, {
      theme: MONACO_THEME,
      automaticLayout: true,
      minimap: { enabled: false },
      fontSize: 13,
      lineHeight: 20,
      fontFamily: "'Cascadia Code', 'SF Mono', Menlo, Consolas, 'Liberation Mono', monospace",
      renderLineHighlight: 'line',
      overviewRulerBorder: false,
      scrollbar: { verticalScrollbarSize: 10, horizontalScrollbarSize: 10 },
      tabSize: 2,
      scrollBeyondLastLine: false,
      fixedOverflowWidgets: true,
      padding: { top: 8, bottom: 8 },
    });
    this.editor.onDidChangeModelContent((event) => {
      const value = this.editor?.getValue() ?? '';
      if (value !== this.code()) this.code.set(value);
      this.clearEditedDiagnostics(event.changes);
    });
    this.editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter, () =>
      this.runRequested.emit(),
    );

    this.markersListener = monaco.editor.onDidChangeMarkers((uris) => {
      const current = this.editor?.getModel()?.uri.toString();
      if (current && uris.some((u) => u.toString() === current)) this.refreshErrors();
    });

    this.useModel(this.fileName());
    this.ready.set(true);
  }

  private refreshErrors(): void {
    const monaco = this.monaco;
    const model = this.editor?.getModel();
    if (!monaco || !model) {
      this.errors.set([]);
      return;
    }
    this.errors.set(
      monaco.editor
        .getModelMarkers({ resource: model.uri })
        .filter((m) => m.severity === monaco.MarkerSeverity.Error)
        .sort((a, b) => a.startLineNumber - b.startLineNumber || a.startColumn - b.startColumn)
        .map((m) => ({ line: m.startLineNumber, column: m.startColumn, message: m.message })),
    );
  }

  private useModel(fileName: string): void {
    const monaco = this.monaco;
    const editor = this.editor;
    if (!monaco || !editor) return;

    const lang = this.language();
    const uri = monaco.Uri.parse(`file:///${fileName}/${LANGUAGES[lang].file}`);
    const previous = editor.getModel();
    if (previous?.uri.toString() === uri.toString()) return;

    const model =
      monaco.editor.getModel(uri) ??
      monaco.editor.createModel(this.code(), LANGUAGES[lang].monacoId, uri);
    editor.setModel(model);
    // Keep only the active file in the TypeScript program, so challenges can't clash.
    previous?.dispose();
    this.refreshErrors();
  }

  private showDiagnostics(diagnostics: readonly CompileDiagnostic[]): void {
    const monaco = this.monaco;
    const model = this.editor?.getModel();
    if (!monaco || !model) return;
    const lines = model.getLineCount();
    const markers = diagnostics.map((d): Monaco.editor.IMarkerData => {
      const line = Math.min(Math.max(1, d.line), lines);
      const column = Math.min(Math.max(1, d.column), model.getLineMaxColumn(line));
      // Underline the word at the reported position (the whole line if there is none).
      const word = model.getWordAtPosition({ lineNumber: line, column });
      return {
        severity: monaco.MarkerSeverity.Error,
        message: d.message,
        startLineNumber: line,
        startColumn: word?.startColumn ?? column,
        endLineNumber: line,
        endColumn: word?.endColumn ?? model.getLineMaxColumn(line),
      };
    });
    monaco.editor.setModelMarkers(model, DIAGNOSTICS_OWNER, markers);
  }

  private showSyntaxErrors(errors: readonly CompileDiagnostic[]): void {
    const monaco = this.monaco;
    const model = this.editor?.getModel();
    if (!monaco || !model) return;
    monaco.editor.setModelMarkers(
      model,
      SYNTAX_OWNER,
      errors.map((d) => {
        const line = Math.min(Math.max(1, d.line), model.getLineCount());
        const column = Math.min(Math.max(1, d.column), model.getLineMaxColumn(line));
        // The word that starts there (an unknown name); otherwise one character, so the
        // error is visible at the end of a line too.
        const word = model.getWordAtPosition({ lineNumber: line, column });
        const end = Math.min(column + 1, model.getLineMaxColumn(line));
        return {
          severity: monaco.MarkerSeverity.Error,
          message: d.message,
          source: 'syntax',
          startLineNumber: line,
          startColumn: word?.startColumn ?? (end > column ? column : Math.max(1, column - 1)),
          endLineNumber: line,
          endColumn: word?.endColumn ?? (end > column ? end : column),
        };
      }),
    );
  }

  /** Edited lines lose their markers: the reported error may be fixed there. */
  private clearEditedDiagnostics(changes: readonly Monaco.editor.IModelContentChange[]): void {
    const monaco = this.monaco;
    const model = this.editor?.getModel();
    if (!monaco || !model) return;
    const current = monaco.editor.getModelMarkers({
      owner: DIAGNOSTICS_OWNER,
      resource: model.uri,
    });
    if (current.length === 0) return;
    const edited = (m: Monaco.editor.IMarker) =>
      changes.some((c) => {
        const first = c.range.startLineNumber;
        const last = first + c.text.split('\n').length - 1;
        return (
          m.startLineNumber >= first && m.startLineNumber <= Math.max(last, c.range.endLineNumber)
        );
      });
    const kept = current.filter((m) => !edited(m));
    if (kept.length !== current.length)
      monaco.editor.setModelMarkers(model, DIAGNOSTICS_OWNER, kept);
  }
}

function flattenMessage(message: string | Monaco.typescript.Diagnostic['messageText']): string {
  if (typeof message === 'string') return message;
  const nested = (message.next ?? []).map((m) => flattenMessage(m));
  return [message.messageText, ...nested].join(' ');
}

/**
 * Monaco registers its TypeScript support asynchronously, after the editor is
 * already visible; until then `getTypeScriptWorker()` throws "TypeScript not
 * registered!". Waits for it (a click on "Run tests" right after the editor
 * appears used to do nothing at all). Exported for tests.
 */
export async function typeScriptWorker(
  monaco: Pick<typeof Monaco, 'typescript'>,
  timeoutMs = 15_000,
  pollMs = 100,
): Promise<Awaited<ReturnType<typeof Monaco.typescript.getTypeScriptWorker>>> {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    try {
      return await monaco.typescript.getTypeScriptWorker();
    } catch (err) {
      if (Date.now() >= deadline) throw err;
      await new Promise((resolve) => setTimeout(resolve, pollMs));
    }
  }
}
