import { parseRegions } from '@pracstack/content-model';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { callAt, identifierBefore, signatureHelpAt } from './assist';
import catalog from './catalog/java-api.json';
import {
  type ApiCatalog,
  JavaLibrary,
  setJavaLibraryForTests,
  splitType,
  substitute,
} from './library';
import { findJavaMemberProblems, membersAt } from './members';
import { checkChanges, MARKER_MESSAGE, PROTECTED_MESSAGE } from './protected-regions';
import { SYMBOLS } from './symbols';

const library = new JavaLibrary(catalog as unknown as ApiCatalog);
beforeAll(() => setJavaLibraryForTests(library));
afterAll(() => setJavaLibraryForTests(undefined));

const PATH = 'src/main/java/a/web/BookController.java';
const project = (body: string): Record<string, string> => ({
  [PATH]: `package a.web;

import a.model.Book;
import java.net.URI;
import java.util.Optional;
import org.springframework.http.ResponseEntity;

public class BookController {
    private final BookService books;

    public BookController(BookService books) {
        this.books = books;
    }

    public Object handle(String raw, Optional<Book> found) {
        ${body}
    }
}
`,
  'src/main/java/a/model/Book.java':
    'package a.model;\n\npublic record Book(long id, String title) {}\n',
  'src/main/java/a/web/BookService.java':
    'package a.web;\n\nimport a.model.Book;\nimport java.util.Optional;\n\npublic class BookService {\n    public Optional<Book> find(long id) { return Optional.empty(); }\n}\n',
});

/** Members offered after the last `.` of `expression` written in the method body. */
function membersAfter(expression: string): string[] {
  const files = project(`${expression};`);
  const text = files[PATH]!;
  const dot = text.indexOf(`${expression};`) + expression.length - 1;
  const found = membersAt(files, PATH, dot);
  return [...new Set(found?.members.map((m) => m.name) ?? [])];
}

describe('the generated Java catalog', () => {
  it('is the runner image API', () => {
    expect(library.catalog.versions['springBoot']).toBe('4.1.3');
    expect(library.catalog.versions['java']).toMatch(/^21\./);
  });

  it('lists every hand-written Java symbol under its real package and kind', () => {
    for (const s of SYMBOLS.java) {
      const t = library.type(s.name);
      expect(t, s.name).toBeDefined();
      expect(t?.package, s.name).toBe(s.module);
      const kind = s.kind === 'annotation' ? 'annotation' : t?.kind;
      expect(t?.kind, s.name).toBe(kind);
      for (const m of s.members) {
        const statics = library.members(t!.name, true).map((x) => x.name);
        expect(statics, `${s.name}.${m.name}`).toContain(m.name);
      }
    }
  });

  it('splits and substitutes generic types', () => {
    expect(splitType('Map<String, List<T>>')).toEqual({ raw: 'Map', args: ['String', 'List<T>'] });
    expect(substitute('ResponseEntity<T>', new Map([['T', 'Book']]))).toBe('ResponseEntity<Book>');
  });
});

describe('members after a dot (library types)', () => {
  it('offers the BodyBuilder methods after ResponseEntity.created(…)', () => {
    const names = membersAfter('return ResponseEntity.created(URI.create("/x")).');
    expect(names).toEqual(
      expect.arrayContaining(['body', 'build', 'header', 'location', 'contentType']),
    );
    // Only the builder's members: none of ResponseEntity's static factories.
    expect(names).not.toContain('created');
    expect(names).not.toContain('ok');
  });

  it('offers the static factories after ResponseEntity.', () => {
    const names = membersAfter('return ResponseEntity.');
    expect(names).toEqual(
      expect.arrayContaining(['ok', 'created', 'badRequest', 'notFound', 'status', 'of']),
    );
    expect(names).not.toContain('body');
  });

  it('resolves inherited builder methods to the right builder type', () => {
    // header(…) comes from HeadersBuilder<B> with B = BodyBuilder, so body(…) is still there.
    expect(membersAfter('return ResponseEntity.badRequest().header("a", "b").')).toContain('body');
    // notFound() is a HeadersBuilder: build(), but no body(…).
    const notFound = membersAfter('return ResponseEntity.notFound().');
    expect(notFound).toContain('build');
    expect(notFound).not.toContain('body');
  });

  it('applies type arguments: Optional<Book> gives a Book, then its record components', () => {
    expect(membersAfter('return found.')).toEqual(
      expect.arrayContaining(['isPresent', 'orElseThrow', 'map']),
    );
    expect(membersAfter('return found.orElseThrow().')).toEqual(
      expect.arrayContaining(['id', 'title']),
    );
    expect(membersAfter('return books.find(1).orElseThrow().')).toContain('title');
  });

  it('knows String members of parameters and of String-returning chains', () => {
    expect(membersAfter('return raw.')).toEqual(
      expect.arrayContaining(['trim', 'toLowerCase', 'isBlank']),
    );
    expect(membersAfter('return raw.trim().')).toContain('toLowerCase');
  });

  it('offers enum constants after HttpStatus.', () => {
    expect(
      membersAfter(
        'return org.springframework.http.HttpStatus.'.replace('org.springframework.http.', ''),
      ),
    ).toEqual(expect.arrayContaining(['CONFLICT', 'CREATED', 'NOT_FOUND']));
  });
});

describe('unknown members of library types', () => {
  it('warns with a fix for a misspelled builder method', () => {
    const files = project('return ResponseEntity.created(URI.create("/x")).bodyy(null);');
    const problems = findJavaMemberProblems(files, PATH);
    expect(problems).toHaveLength(1);
    expect(problems[0]).toMatchObject({
      severity: 'warning',
      fix: { kind: 'replace', with: 'body' },
    });
    expect(problems[0]?.message).toContain('ResponseEntity.BodyBuilder has no method bodyy');
  });

  it('accepts correct chains', () => {
    const files = project(
      'return ResponseEntity.created(URI.create("/x")).header("a", "b").body(found.orElseThrow().title().trim());',
    );
    expect(findJavaMemberProblems(files, PATH)).toEqual([]);
  });
});

describe('typing helpers', () => {
  it('starts the suggestion range after @ (Java counts @ as part of a word)', () => {
    expect(identifierBefore('    @PostMap', 13)).toEqual({
      start: 6,
      word: 'PostMap',
      annotation: true,
    });
    expect(identifierBefore('    return Resp', 16)).toEqual({
      start: 12,
      word: 'Resp',
      annotation: false,
    });
    expect(identifierBefore('    @', 6)).toEqual({ start: 6, word: '', annotation: true });
  });

  it('finds the call and argument around the cursor', () => {
    const code = 'x(ResponseEntity.created(URI.create("a"), ';
    expect(callAt(code, code.length)).toEqual({ open: code.indexOf('created(') + 7, argument: 1 });
    expect(callAt('a; b', 4)).toBeUndefined();
  });

  it('gives parameter hints with names from the catalog', () => {
    const files = project('return ResponseEntity.created(');
    const offset = files[PATH]!.indexOf('created(') + 'created('.length;
    const help = signatureHelpAt({ path: PATH, files }, 'java', offset, library);
    expect(help?.signatures[0]?.label).toContain('created(URI location)');
    expect(help?.activeParameter).toBe(0);
  });

  it('gives annotation attributes', () => {
    const text = 'class A {\n    @GetMapping(\n}';
    const help = signatureHelpAt(
      { path: 'A.java', files: { 'A.java': text } },
      'java',
      text.indexOf('(') + 1,
      library,
    );
    expect(help?.signatures[0]?.label).toMatch(/^@GetMapping\(.*\bvalue\b/);
  });
});

describe('the protected-region edit guard', () => {
  const text = 'a\n// BEGIN EDITABLE: r\nxx\nyy\n// END EDITABLE: r\nz\n';
  const parsed = parseRegions(text);
  const regions = parsed.ok ? parsed.regions : [];
  const at = (s: string) => text.indexOf(s);

  it('allows edits inside the region, including at its edges', () => {
    expect(checkChanges(regions, [{ start: at('xx'), end: at('xx') + 2, text: 'hello' }]).ok).toBe(
      true,
    );
    expect(
      checkChanges(regions, [{ start: at('yy') + 2, end: at('yy') + 2, text: '\nnew line' }]).ok,
    ).toBe(true);
    expect(checkChanges(regions, [{ start: at('xx'), end: at('yy') + 2, text: '' }]).ok).toBe(true);
  });

  it('refuses edits that touch protected code, a marker, or the newline before END', () => {
    expect(checkChanges(regions, [{ start: 0, end: 1, text: 'b' }])).toEqual({
      ok: false,
      reason: PROTECTED_MESSAGE,
    });
    // Backspace at the start of the region would join it with the BEGIN marker.
    expect(checkChanges(regions, [{ start: at('xx') - 1, end: at('xx'), text: '' }]).ok).toBe(
      false,
    );
    // Delete at the end of the region would join it with the END marker.
    expect(checkChanges(regions, [{ start: at('yy') + 2, end: at('yy') + 3, text: '' }]).ok).toBe(
      false,
    );
    // A selection that spans into protected code.
    expect(checkChanges(regions, [{ start: at('xx'), end: at('z'), text: '' }]).ok).toBe(false);
  });

  it('refuses a whole multi-cursor batch when one cursor is outside', () => {
    expect(
      checkChanges(regions, [
        { start: at('xx'), end: at('xx'), text: 'a' },
        { start: at('z'), end: at('z'), text: 'a' },
      ]).ok,
    ).toBe(false);
  });

  it('refuses pasted marker lines', () => {
    expect(
      checkChanges(regions, [{ start: at('xx'), end: at('xx'), text: '// END EDITABLE: r\n' }]),
    ).toEqual({
      ok: false,
      reason: MARKER_MESSAGE,
    });
  });
});
