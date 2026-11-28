import type { WebFileAccess } from '@pracstack/content-model';
import type * as Monaco from 'monaco-editor';
import { BASIC_WORDS, projectModels } from '../../../shared/editor/completions';
import type { MonacoApi } from '../../../shared/editor/monaco-loader';
import { docUrl, symbolDoc } from './docs';
import { importEdit, importLine, type TextEdit } from './imports';
import {
  formatMember,
  formatParams,
  type JavaLibrary,
  libraryNow,
  loadLibrary,
  type ResolvedMember,
} from './library';
import { type ClassMember, membersAt, membersInScope } from './members';
import { blankJava, type NameFix } from './names';
import { projectSymbols } from './project-symbols';
import { canEdit, modelRegions } from './protected-regions';
import {
  CSHARP_CONTROLLER_METHODS,
  JAVA_LANG,
  type ProjectLanguage,
  type SymbolEntry,
  type SymbolMember,
  SYMBOLS,
  symbolsNamed,
} from './symbols';

/*
 * Editor help for web-challenge projects (Monaco, in the browser, no server):
 *
 * - suggestions: the framework's classes and annotations and the project's
 *   own classes, each adding its import when picked (into an editable part
 *   of the file); after `expression.`, the members of the type the expression
 *   has: project classes read from the source, JDK and Spring types from the
 *   generated catalog (with return types, so chains like
 *   `ResponseEntity.created(uri).` offer the builder's methods);
 * - signature help (parameter hints) for calls and annotations;
 * - hover: the signature, a short explanation and a documentation link;
 * - quick fixes (Ctrl+.) for the problems the live check and the build report.
 *
 * This is static analysis over a catalog and the project's declarations, not a
 * compiler or language server: see docs/web-ide.md for what it can and cannot know.
 */

interface ProjectModel {
  /** The file's project-relative path. */
  readonly path: string;
  /** The whole project's current contents. */
  readonly files: () => Readonly<Record<string, string>>;
  /** Access of any project file (read-only files are "provided by PracStack"). */
  readonly accessOf?: (path: string) => WebFileAccess | undefined;
}

const attached = new WeakMap<Monaco.editor.ITextModel, ProjectModel>();
/** Quick fixes per model, by marker position and message. */
const fixes = new WeakMap<Monaco.editor.ITextModel, Map<string, NameFix>>();

const fixKey = (line: number, column: number, message: string) => `${line}:${column}:${message}`;

/** Makes a model part of a project: project suggestions instead of the basic ones. */
export function attachModel(
  model: Monaco.editor.ITextModel,
  path: string,
  files: () => Readonly<Record<string, string>>,
  accessOf?: (path: string) => WebFileAccess | undefined,
): void {
  attached.set(model, { path, files, ...(accessOf ? { accessOf } : {}) });
  projectModels.add(model);
}

/** Remembers the quick fix offered for a marker (set with the same position and message). */
export function setFix(
  model: Monaco.editor.ITextModel,
  marker: { startLineNumber: number; startColumn: number; message: string },
  fix: NameFix,
): void {
  let map = fixes.get(model);
  if (!map) {
    map = new Map();
    fixes.set(model, map);
  }
  map.set(fixKey(marker.startLineNumber, marker.startColumn, marker.message), fix);
}

const languageOf = (model: Monaco.editor.ITextModel): ProjectLanguage | undefined => {
  const id = model.getLanguageId();
  return id === 'java' || id === 'csharp' || id === 'python' ? id : undefined;
};

/** The project with this model's unsaved text in it. */
function projectOf(
  model: Monaco.editor.ITextModel,
):
  { path: string; files: Record<string, string>; accessOf?: ProjectModel['accessOf'] } | undefined {
  const p = attached.get(model);
  if (!p) return undefined;
  return {
    path: p.path,
    files: { ...p.files(), [p.path]: model.getValue() },
    ...(p.accessOf ? { accessOf: p.accessOf } : {}),
  };
}

/** Members every object has, offered after a project class's own. */
const OBJECT_METHODS: Readonly<Record<'java' | 'csharp', readonly string[]>> = {
  java: ['equals', 'hashCode', 'toString'],
  csharp: ['Equals', 'GetHashCode', 'ToString'],
};

const toRange = (e: TextEdit): Monaco.IRange => ({
  startLineNumber: e.startLine,
  startColumn: e.startColumn,
  endLineNumber: e.endLine,
  endColumn: e.endColumn,
});

/**
 * The identifier being typed, as Monaco should filter it. Java's word pattern
 * counts `@` as part of a word, so `@PostMap` would be filtered as "@PostMap"
 * against "PostMapping" and match nothing: the range starts after the `@`.
 */
export function identifierBefore(
  line: string,
  column: number,
): { start: number; word: string; annotation: boolean } {
  let start = column - 1;
  while (start > 0 && /[\w$]/.test(line[start - 1] ?? '')) start--;
  return {
    start: start + 1,
    word: line.slice(start, column - 1),
    annotation: line[start - 1] === '@',
  };
}

/** `[Name(…), Other` before the cursor: inside a C# attribute list. */
const IN_CSHARP_ATTRIBUTE = /\[\s*(?:[\w.]+(?:\([^)]*\))?\s*,\s*)*$/;

/**
 * Where an import goes: where `importEdit` puts it when that part of the file
 * is editable, otherwise at the end of the file's editable `imports` region.
 * Undefined when the file has nowhere editable for imports.
 */
function placeImport(
  model: Monaco.editor.ITextModel,
  edit: TextEdit,
  line: string,
): Monaco.languages.TextEdit | undefined {
  const range = toRange(edit);
  if (canEdit(model, range, edit.text)) return { range, text: edit.text };
  const imports = modelRegions(model)?.find((r) => r.id === 'imports');
  if (!imports) return undefined;
  const at = model.getPositionAt(imports.end);
  const empty = model.getLineContent(at.lineNumber).trim() === '';
  return {
    range: {
      startLineNumber: at.lineNumber,
      startColumn: at.column,
      endLineNumber: at.lineNumber,
      endColumn: at.column,
    },
    text: empty ? line : `\n${line}`,
  };
}

function markdownDoc(
  language: ProjectLanguage,
  key: string,
  module: string | undefined,
  type: string,
): Monaco.IMarkdownString | undefined {
  const summary = symbolDoc(language, key);
  const url = module ? docUrl(language, module, type) : undefined;
  if (!summary && !url) return undefined;
  const parts = [summary ?? '', url ? `[Documentation](${url})` : ''].filter(Boolean);
  return { value: parts.join('\n\n'), isTrusted: false };
}

const fence = (language: ProjectLanguage, code: string) => `\`\`\`${language}\n${code}\n\`\`\``;

/** The type's simple name for doc keys (`ResponseEntity.BodyBuilder` stays nested). */
const ownerKey = (m: ClassMember, fallback: string) => m.api?.owner.name ?? fallback;

let registered = false;

/** Registers the providers once per page (Monaco providers are global). */
export function registerProjectAssist(monaco: MonacoApi): void {
  if (registered) return;
  registered = true;
  monacoRef = monaco;
  // The Java catalog loads in the background as soon as the editor exists.
  void loadLibrary('java');
  void loadLibrary('csharp');
  const { CompletionItemKind: Kind, CompletionItemInsertTextRule: Rule } = monaco.languages;
  const kindOf = (s: { kind: string }): Monaco.languages.CompletionItemKind =>
    ({
      interface: Kind.Interface,
      enum: Kind.Enum,
      annotation: Kind.Reference,
      function: Kind.Function,
      module: Kind.Module,
      constant: Kind.Constant,
    })[s.kind] ?? Kind.Class;

  for (const language of ['java', 'csharp', 'python'] as const) {
    monaco.languages.registerCompletionItemProvider(language, {
      triggerCharacters: ['.', '@'],
      async provideCompletionItems(model, position) {
        if (!attached.has(model) || languageOf(model) !== language) return { suggestions: [] };
        const library = language === 'python' ? undefined : await loadLibrary(language);
        if (model.isDisposed()) return { suggestions: [] };
        const project = projectOf(model);
        if (!project) return { suggestions: [] };
        const lineText = model.getLineContent(position.lineNumber);
        const typed = identifierBefore(lineText, position.column);
        const range = {
          startLineNumber: position.lineNumber,
          endLineNumber: position.lineNumber,
          startColumn: typed.start,
          endColumn: position.column,
        };
        const before = lineText.slice(0, typed.start - 1);
        const text = model.getValue();
        const index = SYMBOLS[language];
        const { symbols, globalUsings } = projectSymbols(project.files);

        if (/\.\s*$/.test(before)) {
          return {
            suggestions: memberSuggestions(model, project, language, typed.start, range, library),
          };
        }

        const annotationOnly =
          (language === 'java' && typed.annotation) ||
          (language === 'csharp' && IN_CSHARP_ATTRIBUTE.test(before));
        const wantsAnnotation = (kind: string) =>
          language === 'python' ? !annotationOnly : (kind === 'annotation') === annotationOnly;

        const symbolItem = (
          s: Pick<SymbolEntry, 'name' | 'module' | 'kind' | 'plainImport'>,
          own: boolean,
        ): Monaco.languages.CompletionItem => {
          const edit = importEdit(language, text, s, { path: project.path, globalUsings });
          const line = importLine(language, s, project.path);
          const placed = edit ? placeImport(model, edit, line) : undefined;
          const doc = own ? undefined : markdownDoc(language, s.name, s.module, s.name);
          return {
            label: { label: s.name, description: s.module },
            kind: kindOf(s),
            insertText: s.name,
            detail: placed
              ? `${line} (added for you)`
              : edit
                ? `${line} (add it in the imports)`
                : s.module,
            ...(doc ? { documentation: doc } : {}),
            additionalTextEdits: placed ? [placed] : [],
            // Annotations rank first after `@`; the project's own classes before the library's.
            sortText: `${own ? '0' : '1'}${s.name}`,
            range,
          };
        };

        const suggestions: Monaco.languages.CompletionItem[] = [
          ...index.filter((s) => wantsAnnotation(s.kind)).map((s) => symbolItem(s, false)),
          ...symbols
            .filter((s) => !s.nested && s.path !== project.path && wantsAnnotation(s.kind))
            .map((s) => symbolItem(s, true)),
        ];
        if (annotationOnly) return { suggestions };

        if (language === 'java') {
          for (const name of JAVA_LANG) {
            const doc = markdownDoc('java', name, 'java.lang', name);
            suggestions.push({
              label: { label: name, description: 'java.lang' },
              kind: Kind.Class,
              insertText: name,
              ...(doc ? { documentation: doc } : {}),
              sortText: `2${name}`,
              range,
            });
          }
        }
        if (language !== 'python') {
          // Unqualified calls: the enclosing class's own members and those it inherits
          // (from project classes, and from a library base class such as ControllerBase).
          const offset = model.getOffsetAt(position);
          for (const m of dedupe(membersInScope(project.files, project.path, offset))) {
            if (m.kind === 'type' || (m.isStatic && m.api)) continue;
            suggestions.push(classMemberItem(m, '', range, Kind, Rule, language));
          }
        }
        if (language === 'csharp' && !library) {
          suggestions.push(
            ...CSHARP_CONTROLLER_METHODS.map((m) =>
              memberItem(m, 'ControllerBase', range, Kind, Rule),
            ),
          );
        }
        if (language !== 'python') {
          const basic = BASIC_WORDS[language];
          suggestions.push(
            ...basic.keywords.map((label) => ({
              label,
              kind: Kind.Keyword,
              insertText: label,
              sortText: `3${label}`,
              range,
            })),
            ...basic.snippets.map((s) => ({
              label: s.label,
              kind: Kind.Snippet,
              detail: s.detail,
              insertText: s.body,
              insertTextRules: Rule.InsertAsSnippet,
              range,
            })),
          );
        }
        return { suggestions };
      },
    });

    monaco.languages.registerSignatureHelpProvider(language, {
      signatureHelpTriggerCharacters: ['(', ','],
      signatureHelpRetriggerCharacters: [','],
      async provideSignatureHelp(model, position) {
        if (!attached.has(model)) return undefined;
        const library = language === 'python' ? undefined : await loadLibrary(language);
        if (model.isDisposed()) return undefined;
        const project = projectOf(model);
        if (!project) return undefined;
        const help = signatureHelpAt(project, language, model.getOffsetAt(position), library);
        if (!help) return undefined;
        return { value: help, dispose: () => undefined };
      },
    });

    monaco.languages.registerHoverProvider(language, {
      async provideHover(model, position) {
        if (!attached.has(model)) return undefined;
        if (language !== 'python') await loadLibrary(language);
        if (model.isDisposed()) return undefined;
        const project = projectOf(model);
        if (!project) return undefined;
        const lineText = model.getLineContent(position.lineNumber);
        let start = position.column - 1;
        let end = position.column - 1;
        while (start > 0 && /[\w$]/.test(lineText[start - 1] ?? '')) start--;
        while (end < lineText.length && /[\w$]/.test(lineText[end] ?? '')) end++;
        const word = lineText.slice(start, end);
        if (!word || /^\d/.test(word)) return undefined;
        const contents = hoverContents(model, project, language, word, start, position.lineNumber);
        if (!contents) return undefined;
        return {
          contents,
          range: {
            startLineNumber: position.lineNumber,
            endLineNumber: position.lineNumber,
            startColumn: start + 1,
            endColumn: end + 1,
          },
        };
      },
    });

    monaco.languages.registerCodeActionProvider(language, {
      provideCodeActions(model, _range, context) {
        const project = projectOf(model);
        const map = fixes.get(model);
        if (!project || !map) return { actions: [], dispose: () => undefined };
        const { globalUsings } = projectSymbols(project.files);
        const text = model.getValue();
        const actions: Monaco.languages.CodeAction[] = [];
        for (const marker of context.markers) {
          const fix = map.get(fixKey(marker.startLineNumber, marker.startColumn, marker.message));
          if (!fix) continue;
          const edits: Monaco.languages.IWorkspaceTextEdit[] = [];
          const add = (range: Monaco.IRange, newText: string) =>
            edits.push({
              resource: model.uri,
              textEdit: { range, text: newText },
              versionId: model.getVersionId(),
            });
          let title: string;
          const target = fix.target;
          if (fix.kind === 'replace') {
            title = `Change to ${fix.with}`;
            const range = {
              startLineNumber: marker.startLineNumber,
              startColumn: marker.startColumn,
              endLineNumber: marker.endLineNumber,
              endColumn: marker.endColumn,
            };
            // A fix never changes protected code (the edit would be refused anyway).
            if (!canEdit(model, range, fix.with)) continue;
            add(range, fix.with);
          } else {
            title = `Add ${importLine(language, fix.target, project.path).replace(/;$/, '')}`;
          }
          if (target) {
            const edit = importEdit(language, text, target, { path: project.path, globalUsings });
            const placed = edit
              ? placeImport(model, edit, importLine(language, target, project.path))
              : undefined;
            if (placed) add(placed.range, placed.text);
          }
          if (edits.length === 0) continue;
          actions.push({
            title,
            kind: 'quickfix',
            diagnostics: [marker],
            isPreferred: true,
            edit: { edits },
          });
        }
        return { actions, dispose: () => undefined };
      },
    });
  }
}

type Kinds = MonacoApi['languages']['CompletionItemKind'];
type Rules = MonacoApi['languages']['CompletionItemInsertTextRule'];

/** One entry per name (overloads are listed in signature help). */
function dedupe(members: readonly ClassMember[]): ClassMember[] {
  const seen = new Map<string, number>();
  const out: ClassMember[] = [];
  for (const m of members) {
    const key = `${m.kind === 'method' ? 'm' : 'f'}:${m.name}`;
    if (seen.has(key)) continue;
    seen.set(key, out.length);
    out.push(m);
  }
  return out;
}

function classMemberItem(
  m: ClassMember,
  owner: string,
  range: Monaco.IRange,
  Kind: Kinds,
  Rule: Rules,
  language: ProjectLanguage,
  overloads = 1,
): Monaco.languages.CompletionItem {
  const method = m.kind === 'method';
  const key = `${ownerKey(m, owner)}.${m.name}`;
  const module = m.api?.owner.package;
  const doc = m.api ? markdownDoc(language, key, module, m.api.owner.name) : undefined;
  const signature = m.api
    ? formatMember(m.api)
    : method
      ? `${m.type} ${m.name}(${m.params})`
      : m.kind === 'type'
        ? `nested type ${owner}.${m.name}`
        : `${m.type} ${m.name}`.trim();
  return {
    label: { label: m.name, description: m.api?.owner.name ?? owner },
    kind: method
      ? Kind.Method
      : m.kind === 'constant'
        ? Kind.EnumMember
        : m.kind === 'property'
          ? Kind.Property
          : m.kind === 'type'
            ? Kind.Class
            : Kind.Field,
    insertText: method ? (m.params ? `${m.name}($0)` : `${m.name}()`) : m.name,
    ...(method && m.params ? { insertTextRules: Rule.InsertAsSnippet } : {}),
    detail: overloads > 1 ? `${signature}  (+${overloads - 1} overloads)` : signature,
    ...(doc ? { documentation: doc } : {}),
    // Members of the type itself before inherited ones (Object's last).
    sortText: `${m.api && m.api.owner.name === 'Object' ? '2' : '0'}${m.name}`,
    ...(method && m.params
      ? { command: { id: 'editor.action.triggerParameterHints', title: '' } }
      : {}),
    range,
  };
}

function memberItem(
  m: SymbolMember,
  owner: string,
  range: Monaco.IRange,
  Kind: Kinds,
  Rule: Rules,
): Monaco.languages.CompletionItem {
  return {
    label: { label: m.name, description: owner },
    kind: m.method ? Kind.Method : Kind.Field,
    insertText: m.method ? `${m.name}($0)` : m.name,
    ...(m.method ? { insertTextRules: Rule.InsertAsSnippet } : {}),
    range,
  };
}

/** After `expression.`: what the expression's type has. */
function memberSuggestions(
  model: Monaco.editor.ITextModel,
  project: { path: string; files: Record<string, string> },
  language: ProjectLanguage,
  wordStart: number,
  range: Monaco.IRange,
  library: JavaLibrary | undefined,
): Monaco.languages.CompletionItem[] {
  const monaco = monacoRef;
  if (!monaco) return [];
  const { CompletionItemKind: Kind, CompletionItemInsertTextRule: Rule } = monaco.languages;
  const text = model.getValue();
  if (language !== 'python') {
    let dot = model.getOffsetAt({ lineNumber: range.startLineNumber, column: wordStart }) - 1;
    while (dot > 0 && /\s/.test(text[dot] ?? '')) dot--;
    const found = membersAt(project.files, project.path, dot);
    if (found?.info || found?.library) {
      const counts = new Map<string, number>();
      for (const m of found.members) counts.set(m.name, (counts.get(m.name) ?? 0) + 1);
      const items = dedupe(found.members).map((m) =>
        classMemberItem(m, found.type ?? '', range, Kind, Rule, language, counts.get(m.name) ?? 1),
      );
      // Project classes: the Object methods every value has (library types list them already).
      if (found.info && !found.isStatic) {
        items.push(
          ...OBJECT_METHODS[language].map((name) => ({
            label: { label: name, description: 'Object' },
            kind: Kind.Method,
            insertText: name === 'equals' || name === 'Equals' ? `${name}($0)` : `${name}()`,
            insertTextRules: Rule.InsertAsSnippet,
            sortText: `1${name}`,
            range,
          })),
        );
      }
      return items;
    }
    // A type the editor knows but has no members for (say, a library class outside the catalog).
    if (found?.type && library?.type(found.type) === undefined) {
      return basicMembers(language, range, Kind);
    }
  }
  // After `Name.`: a library class's (or module's) static members from the short list.
  const line = model.getLineContent(range.startLineNumber).slice(0, wordStart - 1);
  const owner = /([A-Za-z_$][\w$]*)\s*\.\s*$/.exec(line)?.[1];
  const entries = SYMBOLS[language].filter((s) => s.name === owner && s.members.length > 0);
  if (owner !== undefined && entries.length > 0) {
    return entries.flatMap((e) => e.members.map((m) => memberItem(m, owner, range, Kind, Rule)));
  }
  return basicMembers(language, range, Kind);
}

/** The common member names, when the expression's type is not known. */
function basicMembers(
  language: ProjectLanguage,
  range: Monaco.IRange,
  Kind: Kinds,
): Monaco.languages.CompletionItem[] {
  if (language === 'python') return [];
  return BASIC_WORDS[language].members.map((label) => ({
    label,
    kind: Kind.Method,
    insertText: label,
    detail: 'common member (type not known here)',
    range,
  }));
}

/** The Monaco namespace, for helpers that build completion items. */
let monacoRef: MonacoApi | undefined;

/** The call around `offset`: where its `(` is and which argument the cursor is in. */
export function callAt(
  code: string,
  offset: number,
): { open: number; argument: number } | undefined {
  let depth = 0;
  let argument = 0;
  for (let i = offset - 1; i >= 0; i--) {
    const c = code[i];
    if (c === ')' || c === ']' || c === '}') {
      if (c === '}' && depth === 0) return undefined;
      depth++;
    } else if (c === '(' || c === '[' || c === '{') {
      if (depth === 0) return c === '(' ? { open: i, argument } : undefined;
      depth--;
    } else if (c === ',' && depth === 0) argument++;
    else if (c === ';' && depth === 0) return undefined;
  }
  return undefined;
}

/** Parameter hints for the call (or annotation) around `offset`. */
export function signatureHelpAt(
  project: { path: string; files: Record<string, string> },
  language: ProjectLanguage,
  offset: number,
  library: JavaLibrary | undefined,
): Monaco.languages.SignatureHelp | undefined {
  if (language === 'python') return undefined;
  const source = project.files[project.path] ?? '';
  const code = blankJava(source);
  const call = callAt(code, offset);
  if (!call) return undefined;
  let end = call.open;
  while (end > 0 && /\s/.test(code[end - 1] ?? '')) end--;
  let start = end;
  while (start > 0 && /[\w$]/.test(code[start - 1] ?? '')) start--;
  const name = code.slice(start, end);
  if (!name || /^(?:if|for|while|switch|catch|synchronized|return|new)$/.test(name))
    return undefined;
  let k = start - 1;
  while (k >= 0 && /\s/.test(code[k] ?? '')) k--;

  interface Sig {
    label: string;
    params: string[];
    doc?: string;
  }
  let signatures: Sig[] = [];
  const fromApi = (
    members: readonly ResolvedMember[],
    label: (m: ResolvedMember) => string,
  ): Sig[] =>
    members.map((m) => ({
      label: label(m),
      params: (m.params ?? []).map((p) => (p.name ? `${p.type} ${p.name}` : p.type)),
      ...(symbolDoc(language, `${m.owner.name}.${m.name}`)
        ? { doc: symbolDoc(language, `${m.owner.name}.${m.name}`) }
        : {}),
    }));
  const fromProject = (members: readonly ClassMember[]): Sig[] =>
    members.map((m) =>
      m.api
        ? fromApi([m.api], formatMember)[0]!
        : {
            label: `${m.type} ${m.name}(${m.params})`,
            params: m.params ? splitParams(m.params) : [],
          },
    );

  if (code[k] === '@' && library) {
    // An annotation's attributes: `@GetMapping(` → value, path, params, …
    const type = library.type(name);
    if (type?.kind === 'annotation') {
      const attrs = type.members
        .filter((m) => m.kind === 'attribute')
        .map((m) => `${m.returns ?? ''} ${m.name}`);
      signatures = [
        {
          label: `@${name}(${attrs.join(', ')})`,
          params: attrs,
          ...(symbolDoc(language, name) ? { doc: symbolDoc(language, name) } : {}),
        },
      ];
    }
  } else if (code[k] === '.') {
    const found = membersAt(project.files, project.path, k);
    const named = found?.members.filter((m) => m.name === name && m.kind === 'method') ?? [];
    signatures = fromProject(named);
  } else if (/\bnew\s*$/.test(code.slice(Math.max(0, k - 3), k + 1)) && library) {
    signatures = fromApi(
      library.constructors(name),
      (m) => `new ${name}(${formatParams(m.params)})`,
    );
  } else {
    const named = membersInScope(project.files, project.path, offset).filter(
      (m) => m.name === name && m.kind === 'method',
    );
    signatures = fromProject(named);
  }
  if (signatures.length === 0) return undefined;
  const active = Math.max(
    0,
    signatures.findIndex((s) => s.params.length > call.argument),
  );
  return {
    activeSignature: active,
    activeParameter: call.argument,
    signatures: signatures.map((s) => ({
      label: s.label,
      parameters: s.params.map((p) => ({ label: p })),
      ...(s.doc ? { documentation: s.doc } : {}),
    })),
  };
}

/** `String name, Map<K, V> m` → its parameters (commas inside <> kept). */
function splitParams(params: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < params.length; i++) {
    const c = params[i];
    if (c === '<' || c === '(') depth++;
    else if (c === '>' || c === ')') depth--;
    else if (c === ',' && depth === 0) {
      out.push(params.slice(start, i).trim());
      start = i + 1;
    }
  }
  out.push(params.slice(start).trim());
  return out.filter(Boolean);
}

/** What hovering over `word` shows: signature, explanation, where it comes from, a link. */
function hoverContents(
  model: Monaco.editor.ITextModel,
  project: { path: string; files: Record<string, string>; accessOf?: ProjectModel['accessOf'] },
  language: ProjectLanguage,
  word: string,
  start: number,
  lineNumber: number,
): Monaco.IMarkdownString[] | undefined {
  const lineText = model.getLineContent(lineNumber);
  let k = start - 1;
  while (k >= 0 && /\s/.test(lineText[k] ?? '')) k--;
  const library = libraryNow(language);

  if (lineText[k] === '.' && language !== 'python') {
    const dot = model.getOffsetAt({ lineNumber, column: k + 1 });
    const found = membersAt(project.files, project.path, dot);
    const named = found?.members.filter((m) => m.name === word) ?? [];
    if (named.length === 0) return undefined;
    const first = named[0]!;
    const owner = first.api?.owner.name ?? found?.type ?? '';
    const lines = named
      .slice(0, 6)
      .map((m) =>
        m.api
          ? formatMember(m.api)
          : m.kind === 'method'
            ? `${m.type} ${m.name}(${m.params})`
            : `${m.type} ${m.name}`,
      );
    const out: Monaco.IMarkdownString[] = [{ value: fence(language, lines.join('\n')) }];
    const doc = markdownDoc(language, `${owner}.${word}`, first.api?.owner.package, owner);
    if (doc) out.push(doc);
    if (found?.info) out.push({ value: provided(project, found.info.path, found.info.name) });
    else if (owner)
      out.push({
        value: `Member of \`${owner}\`${first.api ? ` (${first.api.owner.package})` : ''}`,
      });
    return out;
  }

  // A type or annotation: the project's own first, then the framework's.
  const own = projectSymbols(project.files).symbols.find((s) => s.name === word && !s.nested);
  if (own) {
    return [
      { value: fence(language, `${own.kind} ${own.name}`) },
      { value: provided(project, own.path, own.name) },
    ];
  }
  const entry = symbolsNamed(language, word)[0];
  const api = library?.type(word);
  if (!entry && !api) return undefined;
  const module = entry?.module ?? api?.package ?? '';
  const kind = api?.kind ?? entry?.kind ?? 'class';
  const out: Monaco.IMarkdownString[] = [
    { value: fence(language, `${kind === 'annotation' ? '@interface' : kind} ${module}.${word}`) },
  ];
  const doc = markdownDoc(language, word, module, api?.name ?? word);
  if (doc) out.push(doc);
  return out;
}

function provided(
  project: { accessOf?: ProjectModel['accessOf'] },
  path: string,
  name: string,
): string {
  const access = project.accessOf?.(path);
  const where = `\`${name}\` is declared in ${path}`;
  return access && access !== 'editable'
    ? `${where}: provided by PracStack for this assignment (read-only).`
    : `${where} (an assignment file).`;
}
