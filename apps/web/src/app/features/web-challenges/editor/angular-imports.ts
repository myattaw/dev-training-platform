import type * as Monaco from 'monaco-editor';
import type { MonacoApi } from '../../../shared/editor/monaco-loader';

/**
 * Automatic imports for Angular projects: completions for the public exports
 * of the Angular, RxJS and router packages (read from the same type
 * definitions the TypeScript worker uses) that the file has not imported yet.
 * Accepting one adds it to the file's import from that module, or a new import
 * line, inside the file's `imports` editable region (protected code is never
 * changed; without a region the import goes after the last import line, and
 * the editor refuses it if that is protected).
 *
 * Monaco's TypeScript worker completes what is already in scope (and members,
 * signatures and hovers); this adds what needs an import.
 */

/** Modules, in the order a name is looked up when several export it. */
export const IMPORT_MODULES = [
  '@angular/core',
  '@angular/common',
  '@angular/common/http',
  '@angular/forms',
  '@angular/router',
  '@angular/core/rxjs-interop',
  '@angular/forms/signals',
  '@angular/platform-browser',
  'rxjs',
] as const;

/** Exported names of each module, from the type definitions (path → text). */
export function exportIndex(files: Readonly<Record<string, string>>): Map<string, string> {
  const byName = new Map<string, string>();
  const read = (path: string, seen: Set<string>, out: Set<string>) => {
    const text = files[path];
    if (text === undefined || seen.has(path)) return;
    seen.add(path);
    const dir = path.slice(0, path.lastIndexOf('/'));
    for (const m of text.matchAll(
      /export\s+(?:type\s+)?\{([^}]*)\}(?:\s*from\s*['"]([^'"]+)['"])?/g,
    )) {
      for (const part of (m[1] ?? '').split(',')) {
        const name =
          part
            .trim()
            .split(/\s+as\s+/)
            .pop()
            ?.trim() ?? '';
        if (/^[A-Za-z_$][\w$]*$/.test(name) && !name.startsWith('ɵ')) out.add(name);
      }
    }
    for (const m of text.matchAll(
      /export\s+declare\s+(?:abstract\s+)?(?:class|function|const|let|interface|type|enum)\s+([A-Za-z_$][\w$]*)/g,
    )) {
      if (m[1] && !m[1].startsWith('ɵ')) out.add(m[1]);
    }
    for (const m of text.matchAll(/export\s+\*\s+from\s+['"]([^'"]+)['"]/g)) {
      const spec = (m[1] ?? '').replace(/\.js$/, '');
      const target = normalize(`${dir}/${spec}`);
      read(`${target}.d.ts`, seen, out);
      read(`${target}/index.d.ts`, seen, out);
    }
  };
  for (const module of IMPORT_MODULES) {
    const names = new Set<string>();
    read(`node_modules/${module}/index.d.ts`, new Set(), names);
    for (const name of names) if (!byName.has(name)) byName.set(name, module);
  }
  return byName;
}

function normalize(path: string): string {
  const out: string[] = [];
  for (const part of path.split('/')) {
    if (part === '..') out.pop();
    else if (part !== '.' && part !== '') out.push(part);
  }
  return out.join('/');
}

/** Names the file imports or declares (so they are not offered again). */
export function namesInScope(source: string): Set<string> {
  const names = new Set<string>();
  for (const m of source.matchAll(/import\s+(?:type\s+)?\{([^}]*)\}/g)) {
    for (const part of (m[1] ?? '').split(',')) {
      const name = part
        .trim()
        .replace(/^type\s+/, '')
        .split(/\s+as\s+/)
        .pop()
        ?.trim();
      if (name) names.add(name);
    }
  }
  for (const m of source.matchAll(
    /\b(?:class|function|const|let|var|interface|type|enum)\s+([A-Za-z_$][\w$]*)/g,
  )) {
    if (m[1]) names.add(m[1]);
  }
  return names;
}

/** The edit that imports `name` from `module` (merging into an existing import of it). */
export function importEdit(
  source: string,
  name: string,
  module: string,
): { line: number; column: number; text: string } | { replaceLine: number; text: string } {
  const lines = source.split('\n');
  const quoted = module.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');
  const existing = new RegExp(`^(import\\s*\\{)([^}]*)(\\}\\s*from\\s*['"]${quoted}['"];?\\s*)$`);
  for (const [i, line] of lines.entries()) {
    const m = existing.exec(line);
    if (m && !/^import\s+type\b/.test(line)) {
      const names = (m[2] ?? '')
        .split(',')
        .map((n) => n.trim())
        .filter(Boolean);
      names.push(name);
      names.sort((a, b) => a.replace(/^type\s+/, '').localeCompare(b.replace(/^type\s+/, '')));
      return { replaceLine: i + 1, text: `${m[1]} ${names.join(', ')} ${m[3]}` };
    }
  }
  const statement = `import { ${name} } from '${module}';\n`;
  const end = lines.findIndex((l) => /^\s*\/\/\s*END EDITABLE:\s*imports\s*$/.test(l));
  if (end >= 0) return { line: end + 1, column: 1, text: statement };
  let last = -1;
  lines.forEach((l, i) => {
    if (/^import\s/.test(l)) last = i;
  });
  return { line: last + 2, column: 1, text: statement };
}

let index: Promise<Map<string, string>> | undefined;
let registered = false;

/** Registers the provider; `inAngularProject` says which models it serves. */
export function registerAngularImports(
  monaco: MonacoApi,
  inAngularProject: (model: Monaco.editor.ITextModel) => boolean,
): void {
  if (registered) return;
  registered = true;
  monaco.languages.registerCompletionItemProvider('typescript', {
    async provideCompletionItems(model, position) {
      if (!inAngularProject(model)) return { suggestions: [] };
      const word = model.getWordUntilPosition(position);
      if (word.word.length < 2) return { suggestions: [] };
      const before = model.getLineContent(position.lineNumber).slice(0, word.startColumn - 1);
      // Not after a dot (members come from TypeScript), not inside an import line.
      if (/\.\s*$/.test(before) || /^\s*import\b/.test(before)) return { suggestions: [] };
      index ??= fetch('/editor/angular-types.json')
        .then((r) => r.json() as Promise<{ files: Record<string, string> }>)
        .then((t) => exportIndex(t.files));
      let names: Map<string, string>;
      try {
        names = await index;
      } catch {
        index = undefined;
        return { suggestions: [] };
      }
      const source = model.getValue();
      const inScope = namesInScope(source);
      const prefix = word.word;
      const range = {
        startLineNumber: position.lineNumber,
        endLineNumber: position.lineNumber,
        startColumn: word.startColumn,
        endColumn: word.endColumn,
      };
      const suggestions: Monaco.languages.CompletionItem[] = [];
      for (const [name, module] of names) {
        if (suggestions.length >= 60) break;
        if (!name.startsWith(prefix) || inScope.has(name)) continue;
        const edit = importEdit(source, name, module);
        const additionalTextEdits =
          'replaceLine' in edit
            ? [
                {
                  range: {
                    startLineNumber: edit.replaceLine,
                    startColumn: 1,
                    endLineNumber: edit.replaceLine,
                    endColumn: model.getLineMaxColumn(edit.replaceLine),
                  },
                  text: edit.text.replace(/\n$/, ''),
                },
              ]
            : [
                {
                  range: {
                    startLineNumber: edit.line,
                    startColumn: 1,
                    endLineNumber: edit.line,
                    endColumn: 1,
                  },
                  text: edit.text,
                },
              ];
        suggestions.push({
          label: { label: name, description: module },
          kind: /^[A-Z]/.test(name)
            ? monaco.languages.CompletionItemKind.Class
            : monaco.languages.CompletionItemKind.Function,
          insertText: name,
          detail: `Add import from '${module}'`,
          sortText: `~${name}`,
          range,
          additionalTextEdits,
        });
      }
      return { suggestions };
    },
  });
}
