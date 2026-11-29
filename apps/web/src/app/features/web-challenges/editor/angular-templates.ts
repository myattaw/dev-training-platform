import type * as Monaco from 'monaco-editor';
import type { MonacoApi } from '../../../shared/editor/monaco-loader';

/**
 * Help in Angular component templates (`.html` files of Angular projects),
 * on top of Monaco's ordinary HTML completion (tags and attributes):
 *
 * - built-in blocks after `@`: `@if`, `@else`, `@for` with `track` and
 *   `@empty`, `@switch` / `@case` / `@default`, `@defer`, `@let`;
 * - Angular binding syntax inside a tag: `(click)`, `[disabled]`,
 *   `[attr.aria-label]`, `[class.name]`, `[(ngModel)]`, `formControlName`, …;
 * - the component's members in `{{ }}` and binding values, read from the
 *   component class next to the template (`cart.html` → `cart.ts`): signals
 *   and computed values are inserted as calls (`total()`), methods with `(`.
 *
 * This is heuristic, labeled as such: it reads the class with patterns, not
 * the Angular compiler, so it never claims a binding is valid. Template type
 * errors come from the build (strict templates), shown on the line.
 */

const SOURCE = 'Angular template (suggested)';

interface Member {
  readonly name: string;
  readonly kind: 'signal' | 'method' | 'field';
  readonly detail: string;
}

const SIGNAL_FACTORIES =
  /^(?:signal|computed|input(?:\.required)?|model(?:\.required)?|linkedSignal|toSignal|viewChild(?:\.required)?|viewChildren|contentChild(?:\.required)?|contentChildren|httpResource|resource|rxResource)\b/;

/** Members a template may use: not private, not static, not the constructor. */
export function componentMembers(source: string): Member[] {
  const members = new Map<string, Member>();
  const field =
    /^[ \t]*(?:(?:protected|public|readonly|override)\s+)*(?!(?:private|static|constructor|get|set|async)\b)([A-Za-z_$][\w$]*)\s*(?::[^=;\n]+)?=\s*([^\n;]*)/gm;
  for (const m of source.matchAll(field)) {
    const [, name = '', init = ''] = m;
    if (members.has(name) || name.startsWith('#')) continue;
    const isSignal = SIGNAL_FACTORIES.test(init.trim()) || /\.asReadonly\(\)/.test(init);
    members.set(name, {
      name,
      kind: isSignal ? 'signal' : 'field',
      detail: isSignal ? 'signal (read it by calling it)' : 'field',
    });
  }
  const method =
    /^[ \t]*(?:(?:protected|public|override|async)\s+)*(?!(?:private|static|constructor|if|for|while|switch|return|catch)\b)([A-Za-z_$][\w$]*)\s*\(([^)]*)\)\s*(?::\s*[^{;]+)?\{/gm;
  for (const m of source.matchAll(method)) {
    const [, name = '', params = ''] = m;
    if (members.has(name) || /^ng[A-Z]/.test(name)) continue;
    members.set(name, { name, kind: 'method', detail: `method (${params.trim()})` });
  }
  return [...members.values()];
}

const BLOCKS: readonly { label: string; insert: string; doc: string }[] = [
  {
    label: '@if',
    insert: '@if (${1:condition}) {\n\t$0\n}',
    doc: 'Render the block when the condition is true.',
  },
  {
    label: '@if … as',
    insert: '@if (${1:value()}; as ${2:v}) {\n\t$0\n}',
    doc: 'Render when the value is truthy, naming it.',
  },
  { label: '@else', insert: '@else {\n\t$0\n}', doc: 'Alternative of the preceding @if.' },
  {
    label: '@else if',
    insert: '@else if (${1:condition}) {\n\t$0\n}',
    doc: 'Another condition after an @if.',
  },
  {
    label: '@for',
    insert: '@for (${1:item} of ${2:items()}; track ${1:item}.${3:id}) {\n\t$0\n} @empty {\n\t\n}',
    doc: 'Repeat the block for each item. `track` identifies items; `@empty` renders for an empty list.',
  },
  { label: '@empty', insert: '@empty {\n\t$0\n}', doc: 'Rendered when the @for list is empty.' },
  {
    label: '@switch',
    insert:
      "@switch (${1:value()}) {\n\t@case (${2:'a'}) {\n\t\t$0\n\t}\n\t@default {\n\t\t\n\t}\n}",
    doc: 'Render the first @case equal (===) to the value, or @default.',
  },
  { label: '@case', insert: '@case (${1:value}) {\n\t$0\n}', doc: 'One case of a @switch.' },
  { label: '@default', insert: '@default {\n\t$0\n}', doc: 'Rendered when no @case matches.' },
  {
    label: '@defer',
    insert: '@defer (on ${1:viewport}) {\n\t$0\n} @placeholder {\n\t\n}',
    doc: 'Load the block (and its dependencies) lazily, on a trigger.',
  },
  {
    label: '@let',
    insert: '@let ${1:name} = ${2:expression};',
    doc: 'A read-only template variable.',
  },
];

const BINDINGS: readonly { label: string; insert: string; doc: string }[] = [
  {
    label: '(click)',
    insert: '(click)="${1:handler()}"',
    doc: 'Event binding: run a statement on click.',
  },
  {
    label: '(input)',
    insert: '(input)="${1:handler($event)}"',
    doc: 'Event binding on every input change.',
  },
  {
    label: '(keyup.enter)',
    insert: '(keyup.enter)="${1:handler()}"',
    doc: 'Key event filter: Enter only.',
  },
  {
    label: '(submit)',
    insert: '(ngSubmit)="${1:save()}"',
    doc: 'Form submission (with FormsModule or ReactiveFormsModule).',
  },
  {
    label: '[property]',
    insert: '[${1:disabled}]="${2:expression}"',
    doc: 'Property binding (or a component input).',
  },
  {
    label: '[attr.aria-label]',
    insert: '[attr.aria-label]="${1:label}"',
    doc: 'Attribute binding, e.g. for ARIA attributes.',
  },
  {
    label: '[class.name]',
    insert: '[class.${1:active}]="${2:condition}"',
    doc: 'Toggle one CSS class.',
  },
  {
    label: '[style.prop]',
    insert: '[style.${1:width.px}]="${2:value}"',
    doc: 'Set one style property.',
  },
  {
    label: '[(ngModel)]',
    insert: 'name="${1:field}" [(ngModel)]="${2:value}"',
    doc: 'Two-way binding for template-driven forms (FormsModule); needs `name` inside a form.',
  },
  {
    label: '[formGroup]',
    insert: '[formGroup]="${1:form}"',
    doc: 'Bind a form element to a FormGroup (ReactiveFormsModule).',
  },
  {
    label: 'formControlName',
    insert: 'formControlName="${1:name}"',
    doc: 'Bind a field to a control of the parent [formGroup].',
  },
  {
    label: '[formControl]',
    insert: '[formControl]="${1:control}"',
    doc: 'Bind a field to a standalone FormControl.',
  },
  {
    label: 'routerLink',
    insert: '[routerLink]="[\'/${1:path}\', ${2:id}]"',
    doc: 'Navigate inside the app (import RouterLink).',
  },
  { label: '#ref', insert: '#${1:ref}', doc: 'Template reference variable.' },
];

let registered = false;

/** Whether a template model belongs to an Angular project (an angular.json in its namespace). */
export function inAngularProject(monaco: MonacoApi, model: Monaco.editor.ITextModel): boolean {
  const path = model.uri.path;
  const parts = path.split('/').filter(Boolean);
  // file:///projects/<challenge>/<framework>/<path…> (ui/project-editor.ts)
  if (parts[0] !== 'projects') return false;
  const ns = `/${parts.slice(0, 3).join('/')}/`;
  return monaco.editor
    .getModels()
    .some((m) => m.uri.path === `${ns}angular.json` && m.uri.scheme === model.uri.scheme);
}

function componentSource(monaco: MonacoApi, model: Monaco.editor.ITextModel): string {
  const ts = model.uri.with({ path: model.uri.path.replace(/\.html$/, '.ts') });
  return monaco.editor.getModel(ts)?.getValue() ?? '';
}

export function registerAngularTemplateAssist(monaco: MonacoApi): void {
  if (registered) return;
  registered = true;
  const kinds = monaco.languages.CompletionItemKind;
  const snippet = monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet;
  monaco.languages.registerCompletionItemProvider('html', {
    triggerCharacters: ['@', '(', '[', '{', ' '],
    provideCompletionItems(model, position) {
      if (!inAngularProject(monaco, model)) return { suggestions: [] };
      const line = model.getLineContent(position.lineNumber);
      const before = line.slice(0, position.column - 1);
      const word = model.getWordUntilPosition(position);
      const range = {
        startLineNumber: position.lineNumber,
        endLineNumber: position.lineNumber,
        startColumn: word.startColumn,
        endColumn: word.endColumn,
      };
      const suggestions: Monaco.languages.CompletionItem[] = [];
      const atBlock = /(^|\s|\})@\w*$/.exec(before);
      if (atBlock) {
        const start = position.column - (atBlock[0].length - (atBlock[1]?.length ?? 0));
        for (const b of BLOCKS) {
          suggestions.push({
            label: b.label,
            kind: kinds.Keyword,
            insertText: b.insert,
            insertTextRules: snippet,
            detail: SOURCE,
            documentation: b.doc,
            range: { ...range, startColumn: start },
          });
        }
        return { suggestions };
      }
      const text = model.getValueInRange({
        startLineNumber: 1,
        startColumn: 1,
        endLineNumber: position.lineNumber,
        endColumn: position.column,
      });
      const openTag = text.lastIndexOf('<') > text.lastIndexOf('>');
      const inMustache = text.lastIndexOf('{{') > text.lastIndexOf('}}');
      const inQuotes =
        openTag && (text.slice(text.lastIndexOf('<')).split('"').length - 1) % 2 === 1;
      if (inMustache || inQuotes || /@(?:if|for|switch|case|let|else if)\s*\([^)]*$/.test(before)) {
        for (const m of componentMembers(componentSource(monaco, model))) {
          suggestions.push({
            label: m.kind === 'signal' ? `${m.name}()` : m.name,
            kind:
              m.kind === 'method'
                ? kinds.Method
                : m.kind === 'signal'
                  ? kinds.Variable
                  : kinds.Field,
            insertText:
              m.kind === 'signal' ? `${m.name}()` : m.kind === 'method' ? `${m.name}($0)` : m.name,
            insertTextRules: snippet,
            detail: `${m.detail} · ${SOURCE}`,
            documentation: 'A member of this template’s component class.',
            sortText: `0${m.name}`,
            range,
          });
        }
        return { suggestions };
      }
      if (openTag) {
        const bindingStart = /[[(#\w.-]*$/.exec(before)?.[0].length ?? 0;
        for (const b of BINDINGS) {
          suggestions.push({
            label: b.label,
            kind: kinds.Property,
            insertText: b.insert,
            insertTextRules: snippet,
            detail: SOURCE,
            documentation: b.doc,
            range: { ...range, startColumn: position.column - bindingStart },
          });
        }
      }
      return { suggestions };
    },
  });
}
