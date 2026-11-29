import { describe, expect, it } from 'vitest';
import {
  checkRegions,
  fillRegions,
  isMarkerLike,
  migrateRegions,
  parseRegions,
  regionMarkers,
  unbalancedRegion,
} from './web-regions';

const template = [
  'package a;',
  '',
  '// BEGIN EDITABLE: imports',
  'import java.util.List;',
  '// END EDITABLE: imports',
  '',
  'class A {',
  '    int f() {',
  '        // BEGIN EDITABLE: f-body',
  '        // TODO',
  '        return 0;',
  '        // END EDITABLE: f-body',
  '    }',
  '}',
  '',
].join('\n');

describe('parseRegions', () => {
  it('finds regions with their content lines and offsets', () => {
    const r = parseRegions(template);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.regions.map((x) => [x.id, x.startLine, x.endLine])).toEqual([
      ['imports', 4, 4],
      ['f-body', 10, 11],
    ]);
    const body = r.regions[1]!;
    expect(template.slice(body.start, body.end)).toBe('        // TODO\n        return 0;');
  });

  it('accepts Python markers and CRLF line endings', () => {
    const r = parseRegions('x = 1\r\n# BEGIN EDITABLE: a\r\npass\r\n# END EDITABLE: a\r\n');
    expect(r.ok && r.regions.map((x) => x.id)).toEqual(['a']);
  });

  it.each([
    ['// BEGIN EDITABLE: a\nx\n', 'never closed'],
    ['// BEGIN EDITABLE: a\n// END EDITABLE: a\n', 'no line to edit'],
    ['// BEGIN EDITABLE: a\n// BEGIN EDITABLE: b\nx\n// END EDITABLE: b\n', 'not closed before'],
    ['// END EDITABLE: a\n', 'no matching BEGIN'],
    [
      '// BEGIN EDITABLE: a\nx\n// END EDITABLE: a\n// BEGIN EDITABLE: a\ny\n// END EDITABLE: a\n',
      'duplicate',
    ],
    ['// BEGIN EDITABLE a\n', 'malformed'],
  ])('rejects %j', (text, message) => {
    const r = parseRegions(text);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.message).toContain(message);
  });
});

describe('checkRegions', () => {
  const edited = template.replace(
    '        // TODO\n        return 0;',
    '        return 42;\n        // done',
  );

  it('accepts changes inside regions and returns their contents', () => {
    const r = checkRegions(template, edited, 'A.java');
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.contents.get('f-body')).toBe('        return 42;\n        // done');
    expect(fillRegions(template, r.ok ? r.contents : new Map())).toBe(edited);
  });

  it('treats CRLF submissions like LF', () => {
    expect(checkRegions(template, edited.replace(/\n/g, '\r\n'), 'A.java').ok).toBe(true);
  });

  it.each([
    ['a protected line', edited.replace('int f()', 'int g()')],
    ['the package', edited.replace('package a;', 'package b;')],
    ['a protected method signature', edited.replace('    int f() {', '    public int f() {')],
    ['the closing brace', edited.replace(/}\n$/, '')],
    ['a marker', edited.replace('// END EDITABLE: imports', '// END EDITABLE: other')],
    ['a removed marker', edited.replace('// BEGIN EDITABLE: imports\n', '')],
    [
      'a forged marker pair inside a region',
      edited.replace(
        '        return 42;',
        '        return 42;\n        // END EDITABLE: f-body\n    }\n    // BEGIN EDITABLE: f-body',
      ),
    ],
  ])('rejects a change to %s', (_what, submitted) => {
    const r = checkRegions(template, submitted, 'A.java');
    expect(r.ok).toBe(false);
  });

  it('says which line outside the regions changed', () => {
    const r = checkRegions(template, edited.replace('class A {', 'class B {'), 'A.java');
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.line).toBe(7);
      expect(r.message).toContain('read-only');
    }
  });

  it('allows a region to grow and shrink without shifting the check', () => {
    const grown = template
      .replace(
        'import java.util.List;',
        'import java.util.List;\nimport java.util.Map;\nimport java.net.URI;',
      )
      .replace('        // TODO\n        return 0;', '        return 1;');
    expect(checkRegions(template, grown, 'A.java').ok).toBe(true);
  });
});

describe('migrateRegions', () => {
  it('carries region contents by id into a newer template', () => {
    const draft = template.replace('        // TODO\n        return 0;', '        return 7;');
    const newer = template
      .replace('class A {', '/** Docs. */\nclass A {')
      .replace(
        '// BEGIN EDITABLE: imports\nimport java.util.List;\n// END EDITABLE: imports\n',
        '// BEGIN EDITABLE: imports\nimport java.util.List;\n// END EDITABLE: imports\n\n// BEGIN EDITABLE: extra\n// more\n// END EDITABLE: extra\n',
      );
    const m = migrateRegions(newer, draft);
    expect(m?.migrated).toEqual(['imports', 'f-body']);
    expect(m?.dropped).toEqual([]);
    expect(m?.text).toContain('/** Docs. */');
    expect(m?.text).toContain('        return 7;');
    expect(m?.text).toContain('// more');
  });

  it('reports draft regions the template no longer has, and refuses drafts without markers', () => {
    const draft = template.replace('f-body', 'old-body').replace('f-body', 'old-body');
    expect(migrateRegions(template, draft)?.dropped).toEqual(['old-body']);
    expect(migrateRegions(template, 'class A {}')).toBeUndefined();
  });
});

describe('unbalancedRegion', () => {
  it.each([
    'return x;',
    'if (a) { b(); } else { c("}"); }',
    "char c = '{';",
    '// } stray in a comment\nreturn 1;',
    '/* { */ return 2;',
    'String s = """\n  }\n""";',
  ])('accepts balanced Java: %j', (code) => {
    expect(unbalancedRegion(code, 'java')).toBeUndefined();
  });

  it('accepts C# verbatim and interpolated strings', () => {
    expect(unbalancedRegion('var s = @"a""}"; var t = $"{x}";', 'csharp')).toBeUndefined();
  });

  it.each([
    ['return x; }\n    public void hack() {', 'without its opening'],
    ['if (a) {', 'not closed'],
    ['String s = "abc;', 'not closed'],
  ])('rejects %j', (code, message) => {
    expect(unbalancedRegion(code, 'java')).toContain(message);
  });
});

describe('HTML and CSS region markers', () => {
  it('finds regions in templates and stylesheets', () => {
    const html =
      '<h1>Cart</h1>\n<!-- BEGIN EDITABLE: items -->\n<p>todo</p>\n<!-- END EDITABLE: items -->\n';
    const parsed = parseRegions(html);
    expect(parsed.ok && parsed.regions.map((r) => [r.id, html.slice(r.start, r.end)])).toEqual([
      ['items', '<p>todo</p>'],
    ]);
    const css = '.a {}\n/* BEGIN EDITABLE: theme */\n.b {}\n/* END EDITABLE: theme */\n';
    const parsedCss = parseRegions(css);
    expect(parsedCss.ok && parsedCss.regions.map((r) => r.id)).toEqual(['theme']);
    expect(regionMarkers('src/app/cart.html', 'x')).toEqual({
      begin: '<!-- BEGIN EDITABLE: x -->',
      end: '<!-- END EDITABLE: x -->',
    });
    expect(isMarkerLike('<!-- END EDITABLE: x')).toBe(true);
  });
});
