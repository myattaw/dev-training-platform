import { membersAt } from './members';
import { blankJava } from './names';
import { projectSymbols } from './project-symbols';

/*
 * Go to definition (F12) inside the project: a project class, interface,
 * record or enum, or a member of one reached through `expression.member`.
 * Found from the declarations in the source (no compiler); framework and
 * library symbols have no source here and are explained on hover instead.
 */

export interface DefinitionTarget {
  readonly path: string;
  readonly line: number;
}

const escape = (s: string) => s.replace(/[$]/g, '\\$');

/** The 1-based line of a type declaration `class Name` (or record, interface, enum, struct). */
function typeLine(text: string, name: string): number | undefined {
  const re = new RegExp(`\\b(?:class|interface|record|enum|struct)\\s+${escape(name)}\\b`);
  const lines = text.split('\n');
  const index = lines.findIndex((l) => re.test(l));
  if (index >= 0) return index + 1;
  // Python: `class Name(` or `def name(`.
  const py = lines.findIndex((l) => new RegExp(`^\\s*(?:class|def)\\s+${escape(name)}\\b`).test(l));
  return py >= 0 ? py + 1 : undefined;
}

/** The 1-based line declaring member `name` in a file (a method, field, property or record component). */
function memberLine(text: string, name: string): number | undefined {
  const code = blankJava(text).split('\n');
  const n = escape(name);
  const declaration = [
    // A method: a type (or modifiers) right before the name and a parameter list after it.
    new RegExp(`^\\s*(?:@\\w+(?:\\([^)]*\\))?\\s+)*(?:[\\w<>\\[\\],.?]+\\s+)+${n}\\s*\\(`),
    // A field or property: `Type name;`, `Type name =`, `Type Name { get; }`.
    new RegExp(`^\\s*(?:[\\w<>\\[\\],.?]+\\s+)+${n}\\s*(?:[;={]|=>)`),
    // A record component: `record Name(Type name, …)`.
    new RegExp(`\\brecord\\s+\\w+\\s*\\([^)]*\\b${n}\\b`),
  ];
  for (const re of declaration) {
    const index = code.findIndex((l) => re.test(l) && !/^\s*return\b/.test(l));
    if (index >= 0) return index + 1;
  }
  return undefined;
}

/** Where the name at `offset` in `path` is declared, if it is project code. */
export function definitionAt(
  files: Readonly<Record<string, string>>,
  path: string,
  offset: number,
): DefinitionTarget | undefined {
  const text = files[path];
  if (text === undefined) return undefined;
  let start = offset;
  let end = offset;
  while (start > 0 && /[\w$]/.test(text[start - 1] ?? '')) start--;
  while (end < text.length && /[\w$]/.test(text[end] ?? '')) end++;
  const word = text.slice(start, end);
  if (!word) return undefined;
  let k = start - 1;
  while (k >= 0 && /\s/.test(text[k] ?? '')) k--;

  if (text[k] === '.' && !path.endsWith('.py')) {
    const found = membersAt(files, path, k);
    if (!found?.info) return undefined;
    // The member may be inherited: look in the class first, then wherever it is declared.
    const owners = [found.info.path, ...Object.keys(files)];
    for (const file of owners) {
      const content = files[file];
      if (content === undefined) continue;
      const line = memberLine(content, word);
      if (line) return { path: file, line };
    }
    const line = typeLine(files[found.info.path] ?? '', found.info.name);
    return line ? { path: found.info.path, line } : undefined;
  }

  const symbol = projectSymbols(files).symbols.find((s) => s.name === word);
  if (symbol) {
    const line = typeLine(files[symbol.path] ?? '', word);
    return line ? { path: symbol.path, line } : undefined;
  }
  return undefined;
}
