import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  effect,
  type ElementRef,
  inject,
  input,
  output,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { parseRegions, type WebFileAccess } from '@pracstack/content-model';
import type * as Monaco from 'monaco-editor';
import { loadMonaco, MONACO_THEME, type MonacoApi } from '../../../shared/editor/monaco-loader';
import { hasSyntaxCheck, SyntaxChecker } from '../../../shared/editor/syntax-checker';
import { registerAngularImports } from '../editor/angular-imports';
import { inAngularProject, registerAngularTemplateAssist } from '../editor/angular-templates';
import { enableAngularTypeScript } from '../editor/angular-typescript';
import { attachModel, registerProjectAssist, setFix } from '../editor/assist';
import { definitionAt } from '../editor/definitions';
import type { ExplainedDiagnostic } from '../editor/hints';
import { findJavaMemberProblems } from '../editor/members';
import { findJavaNameProblems } from '../editor/names';
import { projectSymbols } from '../editor/project-symbols';
import { guardModel } from '../editor/protected-regions';
import { monacoLanguage } from './labels';

export interface EditorFile {
  readonly path: string;
  readonly editable: boolean;
  readonly access?: WebFileAccess;
}

/** A place in the project the editor should show (a task's region, a definition, a TODO). */
export interface EditorTarget {
  readonly path: string;
  /** An editable region id (its first line is selected), or a line. */
  readonly region?: string;
  readonly line?: number;
}

const MARKER_OWNER = 'pracstack-build';
/** Markers of the checks run as you type: class names (Java) and syntax (Java, C#). */
const NAMES_OWNER = 'pracstack-names';
const SYNTAX_OWNER = 'pracstack-syntax';
const CHECK_DELAY_MS = 400;

/**
 * A Monaco editor over a whole project: one model per file, with a stable URI
 * (`file:///projects/<challenge>/<framework>/<path>`), its own undo history,
 * and its own cursor and scroll position (view state) when switching files.
 * Every file has a model from the start, opened in a tab or not, so the
 * language services see the whole project.
 *
 * Read-only and configuration files cannot be changed at all. In an editable
 * file with editable-region markers, only the regions can change: every edit
 * is checked (../editor/protected-regions.ts) and refused with a message when
 * it touches protected code; protected code is shaded, regions get a gutter bar.
 * The server enforces the same rules.
 *
 * Editor help runs in the browser (see ../editor/): suggestions with automatic
 * imports, parameter hints, hover documentation, quick fixes, go to definition
 * in the project, and checks while typing. Build errors from the server are
 * markers in their file.
 *
 * Models are created for every file up front and all disposed when the
 * component is destroyed (or the namespace changes), so nothing leaks.
 */
@Component({
  selector: 'app-project-editor',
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
      color: var(--color-text-secondary);
    }
  `,
})
export class ProjectEditor {
  /** Distinguishes projects (challenge + framework) so their models never mix. */
  readonly namespace = input.required<string>();
  readonly files = input.required<readonly EditorFile[]>();
  /** Current content per path (two-way through `changed`). */
  readonly contents = input.required<Readonly<Record<string, string>>>();
  readonly activePath = input.required<string>();
  readonly readOnly = input(false);
  readonly diagnostics = input<readonly ExplainedDiagnostic[]>([]);
  /** A line to reveal in the active file (e.g. after clicking a build error). */
  readonly revealLine = input<number | undefined>(undefined);

  readonly changed = output<{ readonly path: string; readonly content: string }>();
  readonly runRequested = output<void>();
  readonly submitRequested = output<void>();
  /** Next (1) or previous (-1) TODO region, from the cursor. */
  readonly todoRequested = output<1 | -1>();
  /** Go to definition found a place in another file of the project. */
  readonly navigate = output<EditorTarget>();
  readonly shortcutsRequested = output<void>();

  protected readonly ready = signal(false);
  protected readonly failed = signal(false);
  private readonly host = viewChild.required<ElementRef<HTMLElement>>('host');
  private monaco: MonacoApi | undefined;
  private editor: Monaco.editor.IStandaloneCodeEditor | undefined;
  private models = new Map<string, Monaco.editor.ITextModel>();
  private viewStates = new Map<string, Monaco.editor.ICodeEditorViewState | null>();
  private current: string | undefined;
  private destroyed = false;
  /** Undoes the Angular TypeScript settings (shared by every Monaco editor). */
  private restoreTypeScript: (() => void) | undefined;
  private applying = false;
  private checkTimer: ReturnType<typeof setTimeout> | undefined;
  private unguards: (() => void)[] = [];
  private decorations: Monaco.editor.IEditorDecorationsCollection | undefined;
  /** A place to show once its file is the visible model. */
  private pending: EditorTarget | undefined;
  private readonly syntax = inject(SyntaxChecker);

  constructor() {
    afterNextRender(() => void this.init());

    // (Re)create the models when the project changes.
    effect(() => {
      const ns = this.namespace();
      const files = this.files();
      if (this.ready()) untracked(() => this.syncModels(ns, files));
    });

    // Switch the visible model, keeping each file's cursor and scroll position.
    effect(() => {
      const path = this.activePath();
      this.namespace();
      if (this.ready()) untracked(() => this.show(path));
    });

    // Push external content changes (reset, draft recovery) into the models.
    effect(() => {
      const contents = this.contents();
      if (!this.ready()) return;
      untracked(() => {
        this.applying = true;
        for (const [path, model] of this.models) {
          const text = contents[path];
          if (text !== undefined && model.getValue() !== text) model.setValue(text);
        }
        this.applying = false;
      });
    });

    effect(() => {
      const readOnly = this.readOnly();
      const path = this.activePath();
      if (!this.ready()) return;
      const file = untracked(() => this.files().find((f) => f.path === path));
      this.editor?.updateOptions({
        readOnly: readOnly || !file?.editable,
        readOnlyMessage: {
          value: readOnly
            ? 'The session has ended.'
            : file?.access === 'configuration'
              ? 'This file is project configuration provided by PracStack and is read-only in this assignment.'
              : 'This file is provided by PracStack and is read-only. You can inspect it to understand the project.',
        },
      });
    });

    effect(() => {
      const diagnostics = this.diagnostics();
      if (this.ready()) untracked(() => this.showDiagnostics(diagnostics));
    });

    effect(() => {
      const line = this.revealLine();
      this.activePath();
      if (line && this.ready()) {
        untracked(() => {
          this.editor?.revealLineInCenter(line);
          this.editor?.setPosition({ lineNumber: line, column: 1 });
          this.editor?.focus();
        });
      }
    });

    inject(DestroyRef).onDestroy(() => {
      this.destroyed = true;
      this.restoreTypeScript?.();
      clearTimeout(this.checkTimer);
      this.disposeModels();
      this.editor?.dispose();
    });
  }

  protected retry(): void {
    this.failed.set(false);
    void this.init();
  }

  /**
   * Shows a place: a region (its first line selected, the whole region in view)
   * or a line. When its file is not visible yet, it is shown once it is.
   */
  reveal(target: EditorTarget): void {
    if (this.current !== target.path || !this.editor) {
      this.pending = target;
      return;
    }
    this.pending = undefined;
    const editor = this.editor;
    const model = this.models.get(target.path);
    if (!model) return;
    if (target.region) {
      const parsed = parseRegions(model.getValue());
      const region = parsed.ok ? parsed.regions.find((r) => r.id === target.region) : undefined;
      if (region) {
        editor.revealLinesInCenterIfOutsideViewport(region.startLine - 1, region.endLine + 1);
        const first = model.getLineContent(region.startLine);
        editor.setSelection({
          startLineNumber: region.startLine,
          startColumn: first.length - first.trimStart().length + 1,
          endLineNumber: region.startLine,
          endColumn: model.getLineMaxColumn(region.startLine),
        });
        editor.focus();
        return;
      }
    }
    if (target.line) {
      editor.revealLineInCenter(target.line);
      editor.setPosition({ lineNumber: target.line, column: 1 });
      editor.focus();
    }
  }

  /** The cursor: file and line (for Next/Previous TODO). */
  cursor(): { readonly path: string; readonly line: number } | undefined {
    const position = this.editor?.getPosition();
    return this.current && position ? { path: this.current, line: position.lineNumber } : undefined;
  }

  /** Opens Monaco's find-and-replace widget in the active file. */
  findReplace(): void {
    void this.editor?.getAction('editor.action.startFindReplaceAction')?.run();
  }

  private async init(): Promise<void> {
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
    registerProjectAssist(monaco);
    // Angular projects: the real framework types in the TypeScript worker, and template help.
    if (this.files().some((f) => f.path === 'angular.json')) {
      registerAngularTemplateAssist(monaco);
      registerAngularImports(monaco, (model) => inAngularProject(monaco, model));
      const restore = await enableAngularTypeScript(monaco);
      if (this.destroyed) restore();
      else this.restoreTypeScript = restore;
    }
    if (this.destroyed) return;
    this.editor = monaco.editor.create(this.host().nativeElement, {
      theme: MONACO_THEME,
      automaticLayout: true,
      minimap: { enabled: false },
      fontSize: 13,
      lineHeight: 20,
      fontFamily: "'Cascadia Code', 'SF Mono', Menlo, Consolas, 'Liberation Mono', monospace",
      overviewRulerBorder: false,
      scrollbar: { verticalScrollbarSize: 10, horizontalScrollbarSize: 10 },
      tabSize: 4,
      scrollBeyondLastLine: false,
      fixedOverflowWidgets: true,
      padding: { top: 8, bottom: 8 },
      // Room for the editable-region bar next to the line numbers.
      lineDecorationsWidth: 12,
      suggest: { showStatusBar: true, preview: true },
      parameterHints: { enabled: true, cycle: true },
      quickSuggestions: { other: true, comments: false, strings: false },
    });
    this.editor.onDidChangeModelContent(() => {
      if (!this.current) return;
      this.decorate();
      if (this.applying) return;
      const model = this.editor?.getModel();
      if (model) this.changed.emit({ path: this.current, content: model.getValue() });
      this.scheduleCheck();
    });
    this.addCommands(monaco);
    this.syncModels(this.namespace(), this.files());
    this.show(this.activePath());
    this.ready.set(true);
  }

  private addCommands(monaco: MonacoApi): void {
    const editor = this.editor;
    if (!editor) return;
    const { KeyMod, KeyCode } = monaco;
    // Select all: in a file with editable regions, the region at the cursor (the
    // whole file could not be changed anyway); elsewhere the whole file.
    editor.addCommand(KeyMod.CtrlCmd | KeyCode.KeyA, () => {
      const model = editor.getModel();
      const position = editor.getPosition();
      const file = this.files().find((f) => f.path === this.current);
      const parsed = model && file?.editable ? parseRegions(model.getValue()) : undefined;
      const offset = model && position ? model.getOffsetAt(position) : -1;
      const region = parsed?.ok
        ? parsed.regions.find((r) => r.start <= offset && offset <= r.end)
        : undefined;
      if (model && region) {
        const start = model.getPositionAt(region.start);
        const end = model.getPositionAt(region.end);
        editor.setSelection({
          startLineNumber: start.lineNumber,
          startColumn: start.column,
          endLineNumber: end.lineNumber,
          endColumn: end.column,
        });
        return;
      }
      editor.trigger('keyboard', 'editor.action.selectAll', null);
    });
    editor.addCommand(KeyMod.CtrlCmd | KeyCode.Enter, () => this.runRequested.emit());
    editor.addCommand(KeyMod.CtrlCmd | KeyMod.Shift | KeyCode.Enter, () =>
      this.submitRequested.emit(),
    );
    editor.addAction({
      id: 'pracstack.nextTodo',
      label: 'Next TODO region',
      keybindings: [KeyMod.Alt | KeyCode.BracketRight],
      contextMenuGroupId: 'navigation',
      contextMenuOrder: 2,
      run: () => this.todoRequested.emit(1),
    });
    editor.addAction({
      id: 'pracstack.previousTodo',
      label: 'Previous TODO region',
      keybindings: [KeyMod.Alt | KeyCode.BracketLeft],
      contextMenuGroupId: 'navigation',
      contextMenuOrder: 3,
      run: () => this.todoRequested.emit(-1),
    });
    editor.addAction({
      id: 'pracstack.goToDefinition',
      label: 'Go to definition (project code)',
      keybindings: [KeyCode.F12],
      contextMenuGroupId: 'navigation',
      contextMenuOrder: 1,
      run: (ed) => {
        const model = ed.getModel();
        const position = ed.getPosition();
        const path = this.current;
        if (!model || !position || !path) return;
        const files = { ...this.contents(), [path]: model.getValue() };
        const target = definitionAt(files, path, model.getOffsetAt(position));
        if (!target) {
          this.showMessage(
            'No definition in this project. Hover a framework name for its documentation.',
            position,
          );
          return;
        }
        if (target.path === path) this.reveal(target);
        else this.navigate.emit(target);
      },
    });
    editor.addAction({
      id: 'pracstack.shortcuts',
      label: 'Keyboard shortcuts',
      keybindings: [KeyMod.CtrlCmd | KeyMod.Shift | KeyCode.Slash],
      run: () => this.shortcutsRequested.emit(),
    });
  }

  private uri(ns: string, path: string): Monaco.Uri {
    return (this.monaco as MonacoApi).Uri.parse(projectUri(ns, path));
  }

  private syncModels(ns: string, files: readonly EditorFile[]): void {
    const monaco = this.monaco;
    if (!monaco) return;
    const wanted = new Set(files.map((f) => this.uri(ns, f.path).toString()));
    const stale = [...this.models.values()].some((m) => !wanted.has(m.uri.toString()));
    if (stale) {
      this.editor?.setModel(null);
      this.current = undefined;
      this.disposeModels();
    }
    const contents = this.contents();
    for (const file of files) {
      if (this.models.has(file.path)) continue;
      const uri = this.uri(ns, file.path);
      // A model left over (e.g. a previous visit) is replaced: content comes from the draft.
      monaco.editor.getModel(uri)?.dispose();
      const model = monaco.editor.createModel(
        contents[file.path] ?? '',
        monacoLanguage(file.path),
        uri,
      );
      attachModel(
        model,
        file.path,
        () => this.contents(),
        (p) => this.files().find((f) => f.path === p)?.access,
      );
      // Editable files with region markers: only the regions can change.
      if (file.editable) {
        this.unguards.push(
          guardModel(model, {
            active: () => !this.readOnly(),
            onBlocked: (reason, position) => {
              if (this.editor?.getModel() === model) this.showMessage(reason, position);
            },
          }),
        );
      }
      this.models.set(file.path, model);
    }
  }

  private show(path: string): void {
    const editor = this.editor;
    const model = this.models.get(path);
    if (!editor || !model || this.current === path) {
      if (this.pending?.path === path) this.reveal(this.pending);
      return;
    }
    if (this.current) this.viewStates.set(this.current, editor.saveViewState());
    this.current = path;
    editor.setModel(model);
    const state = this.viewStates.get(path);
    if (state) editor.restoreViewState(state);
    this.decorate();
    this.showDiagnostics(this.diagnostics());
    this.scheduleCheck();
    if (this.pending?.path === path) this.reveal(this.pending);
  }

  /** A short message at a position (like Monaco's read-only message), without moving focus. */
  private showMessage(text: string, position: Monaco.IPosition): void {
    const controller = this.editor?.getContribution('editor.contrib.messageController') as
      { showMessage(message: string, position: Monaco.IPosition): void } | null | undefined;
    controller?.showMessage(text, position);
  }

  /** Shades protected code and marks the editable regions of the visible file. */
  private decorate(): void {
    const editor = this.editor;
    const path = this.current;
    const model = path ? this.models.get(path) : undefined;
    if (!editor || !path || !model) return;
    const file = this.files().find((f) => f.path === path);
    const parsed = file?.editable ? parseRegions(model.getValue()) : undefined;
    const regions = parsed?.ok ? parsed.regions : [];
    const decorations: Monaco.editor.IModelDeltaDecoration[] = [];
    const whole = (from: number, to: number, options: Monaco.editor.IModelDecorationOptions) => {
      if (to >= from) {
        decorations.push({
          range: { startLineNumber: from, startColumn: 1, endLineNumber: to, endColumn: 1 },
          options: { isWholeLine: true, ...options },
        });
      }
    };
    let next = 1;
    for (const r of regions) {
      whole(next, r.startLine - 2, { className: 'ps-protected-line' });
      whole(r.startLine - 1, r.startLine - 1, { className: 'ps-marker-line' });
      whole(r.startLine, r.endLine, {
        className: 'ps-editable-line',
        linesDecorationsClassName: 'ps-editable-gutter',
      });
      whole(r.endLine + 1, r.endLine + 1, { className: 'ps-marker-line' });
      next = r.endLine + 2;
    }
    if (regions.length > 0) whole(next, model.getLineCount(), { className: 'ps-protected-line' });
    // One collection for the editor: it follows the visible model.
    this.decorations ??= editor.createDecorationsCollection();
    this.decorations.set(decorations);
  }

  private showDiagnostics(diagnostics: readonly ExplainedDiagnostic[]): void {
    const monaco = this.monaco;
    if (!monaco) return;
    for (const [path, model] of this.models) {
      const shown = diagnostics.filter((d) => d.file === path && d.line !== undefined);
      const markers = shown.map((d): Monaco.editor.IMarkerData => {
        const line = Math.min(Math.max(1, d.line ?? 1), model.getLineCount());
        const column = Math.min(Math.max(1, d.column ?? 1), model.getLineMaxColumn(line));
        const word = model.getWordAtPosition({ lineNumber: line, column });
        return {
          severity: monaco.MarkerSeverity.Error,
          message: d.message,
          startLineNumber: line,
          startColumn: word?.startColumn ?? 1,
          endLineNumber: line,
          endColumn: word?.endColumn ?? model.getLineMaxColumn(line),
        };
      });
      monaco.editor.setModelMarkers(model, MARKER_OWNER, markers);
      markers.forEach((marker, i) => {
        const fix = shown[i]?.fix;
        if (fix) setFix(model, marker, fix);
      });
    }
  }

  private scheduleCheck(): void {
    clearTimeout(this.checkTimer);
    this.checkTimer = setTimeout(() => void this.checkActive(), CHECK_DELAY_MS);
  }

  /** The checks while typing, on the visible file, once typing pauses. */
  private async checkActive(): Promise<void> {
    const monaco = this.monaco;
    const path = this.current;
    const model = path ? this.models.get(path) : undefined;
    if (!monaco || !path || !model) return;
    const language = model.getLanguageId();
    const code = model.getValue();
    const version = model.getVersionId();

    const files = { ...this.contents(), [path]: code };
    const problems =
      language === 'java'
        ? [
            ...findJavaNameProblems(code, projectSymbols(files).symbols),
            ...findJavaMemberProblems(files, path),
          ]
        : [];
    const markers = problems.map((p): Monaco.editor.IMarkerData => ({
      severity:
        p.severity === 'error' ? monaco.MarkerSeverity.Error : monaco.MarkerSeverity.Warning,
      message: p.message,
      source: 'PracStack',
      startLineNumber: p.line,
      startColumn: p.startColumn,
      endLineNumber: p.line,
      endColumn: p.endColumn,
    }));
    monaco.editor.setModelMarkers(model, NAMES_OWNER, markers);
    problems.forEach((p, i) => {
      if (p.fix && markers[i]) setFix(model, markers[i], p.fix);
    });

    if (!hasSyntaxCheck(language)) return;
    // Syntax errors only: the file's own declarations are not all its names here.
    const errors = await this.syntax.check(language, code, { names: false });
    // Only if nothing changed meanwhile (a newer check is on its way otherwise).
    if (this.destroyed || model.isDisposed() || model.getVersionId() !== version) return;
    monaco.editor.setModelMarkers(
      model,
      SYNTAX_OWNER,
      errors.map((d) => {
        const line = Math.min(Math.max(1, d.line), model.getLineCount());
        const column = Math.min(Math.max(1, d.column), model.getLineMaxColumn(line));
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

  private disposeModels(): void {
    for (const unguard of this.unguards) unguard();
    this.unguards = [];
    this.decorations?.clear();
    for (const model of this.models.values()) model.dispose();
    this.models = new Map();
    this.viewStates = new Map();
  }
}

/**
 * The model URI of a project file: `file:///projects/<namespace>/<path>`, the
 * namespace (`<challenge>/<framework>`) and path reduced to safe characters.
 * Stable across visits, and distinct per project, so models and symbols of
 * two projects never mix.
 */
export function projectUri(namespace: string, path: string): string {
  const safe = (p: string) =>
    p
      .split('/')
      .filter((seg) => seg !== '' && seg !== '.' && seg !== '..')
      .map((seg) => seg.replace(/[^A-Za-z0-9._-]/g, '-'))
      .join('/');
  return `file:///projects/${safe(namespace)}/${safe(path)}`;
}
