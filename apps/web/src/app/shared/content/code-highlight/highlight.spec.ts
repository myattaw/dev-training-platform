import type { CodeLanguage } from '@pracstack/content-model';
import { describe, expect, it } from 'vitest';
import { highlight, type TokenKind } from './highlight';

/** The kind each listed text was given (the first run with exactly that text). */
function kindOf(source: string, language: CodeLanguage, text: string): TokenKind | undefined {
  const token = highlight(source, language).find((t) => t.text === text);
  if (!token) throw new Error(`no run ${JSON.stringify(text)}`);
  return token.kind;
}

const SAMPLES: Record<CodeLanguage, string> = {
  typescript: `import { Component, inject } from '@angular/core';
@Injectable()
export class Counter {
  value = 0; // starts at zero
  /* note */ label = \`n=\${this.value}\`;
}`,
  java: `@Override public String toString() { return "a\\"b" + 42L; } // done`,
  csharp: `var path = @"C:\\temp\\"; var s = $"{x}"; int n = 0x1F;`,
  python: `@dataclass
class Point:
    def norm(self) -> float:  # length
        return f"{self.x}" if None else '''doc'''`,
  swift: `struct Page { @State var count = 0; func show() { print("\\(count)") } }`,
  sql: `SELECT name, COUNT(*) FROM orders o WHERE note = 'it''s' -- comment
/* block */ group by name;`,
  html: `<!-- c --><button type="button" (click)="save()" [disabled]='busy'>Save</button>
@if (user) { <span>{{ user.name }}</span> }`,
  css: `@media (width > 600px) { .card:hover, #main a { color: #1769aa; margin: 0 4px !important; width: calc(100% - 2rem); } }`,
  yaml: `name: build # ci
on: [push]
jobs:
  test: { runs-on: "ubuntu-latest", count: 3 }`,
  json: `{ "name": "app", "private": true, "count": 2, "tags": ["a"], "x": null }`,
  text: 'plain <b>text</b> // not a comment',
};

describe('highlight', () => {
  it('gives back the exact source for every language', () => {
    for (const [language, source] of Object.entries(SAMPLES)) {
      const tokens = highlight(source, language as CodeLanguage);
      expect(tokens.map((t) => t.text).join(''), language).toBe(source);
      expect(
        tokens.every((t) => t.text !== ''),
        language,
      ).toBe(true);
    }
  });

  it('colors TypeScript and Angular code', () => {
    const s = SAMPLES.typescript;
    expect(kindOf(s, 'typescript', 'import')).toBe('keyword');
    expect(kindOf(s, 'typescript', "'@angular/core'")).toBe('string');
    expect(kindOf(s, 'typescript', '@Injectable')).toBe('decorator');
    expect(kindOf(s, 'typescript', 'Counter')).toBe('type');
    expect(kindOf(s, 'typescript', '0')).toBe('number');
    expect(kindOf(s, 'typescript', '// starts at zero')).toBe('comment');
    expect(kindOf(s, 'typescript', '/* note */')).toBe('comment');
    expect(kindOf(s, 'typescript', '`n=${this.value}`')).toBe('string');
    expect(highlight('inject(Counter)', 'typescript')[0]).toEqual({
      text: 'inject',
      kind: 'function',
    });
  });

  it('handles escapes, verbatim and prefixed strings', () => {
    expect(kindOf(SAMPLES.java, 'java', '"a\\"b"')).toBe('string');
    expect(kindOf(SAMPLES.java, 'java', '42L')).toBe('number');
    expect(kindOf(SAMPLES.csharp, 'csharp', '@"C:\\temp\\"')).toBe('string');
    expect(kindOf(SAMPLES.csharp, 'csharp', '$"{x}"')).toBe('string');
    expect(kindOf(SAMPLES.python, 'python', 'f"{self.x}"')).toBe('string');
    expect(kindOf(SAMPLES.python, 'python', "'''doc'''")).toBe('string');
    expect(kindOf(SAMPLES.python, 'python', '# length')).toBe('comment');
    expect(kindOf(SAMPLES.python, 'python', '@dataclass')).toBe('decorator');
    expect(kindOf(SAMPLES.swift, 'swift', '@State')).toBe('decorator');
  });

  it('colors SQL keywords in any case', () => {
    const s = SAMPLES.sql;
    expect(kindOf(s, 'sql', 'SELECT')).toBe('keyword');
    expect(kindOf(s, 'sql', 'group')).toBe('keyword');
    expect(kindOf(s, 'sql', "'it''s'")).toBe('string');
    expect(kindOf(s, 'sql', '-- comment')).toBe('comment');
    expect(kindOf(s, 'sql', 'COUNT')).toBe('function');
  });

  it('colors HTML and Angular templates', () => {
    const s = SAMPLES.html;
    expect(kindOf(s, 'html', '<!-- c -->')).toBe('comment');
    expect(kindOf(s, 'html', 'button')).toBe('tag');
    expect(kindOf(s, 'html', '(click)')).toBe('attr');
    expect(kindOf(s, 'html', '"save()"')).toBe('string');
    expect(kindOf(s, 'html', "'busy'")).toBe('string');
    expect(kindOf(s, 'html', '@if')).toBe('keyword');
  });

  it('colors CSS selectors, properties and values', () => {
    const s = SAMPLES.css;
    expect(kindOf(s, 'css', '@media')).toBe('keyword');
    expect(kindOf(s, 'css', '.card')).toBe('tag');
    expect(kindOf(s, 'css', 'hover')).toBe('tag');
    expect(kindOf(s, 'css', 'color')).toBe('property');
    expect(kindOf(s, 'css', '#1769aa')).toBe('number');
    expect(kindOf(s, 'css', '4px')).toBe('number');
    expect(kindOf(s, 'css', '!important')).toBe('keyword');
    expect(kindOf(s, 'css', 'calc')).toBe('function');
  });

  it('colors keys in JSON and YAML', () => {
    expect(kindOf(SAMPLES.json, 'json', '"name"')).toBe('property');
    expect(kindOf(SAMPLES.json, 'json', '"app"')).toBe('string');
    expect(kindOf(SAMPLES.json, 'json', 'true')).toBe('literal');
    expect(kindOf(SAMPLES.yaml, 'yaml', 'runs-on')).toBe('property');
    expect(kindOf(SAMPLES.yaml, 'yaml', '"ubuntu-latest"')).toBe('string');
    expect(kindOf(SAMPLES.yaml, 'yaml', '# ci')).toBe('comment');
  });

  it('leaves plain text alone', () => {
    expect(highlight(SAMPLES.text, 'text')).toEqual([{ text: SAMPLES.text }]);
  });
});
