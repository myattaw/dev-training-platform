import { beforeAll, describe, expect, it } from 'vitest';
import { buildContent, type ContentBuild } from './build';
import { SqlCheckPool } from './checks/sql-check-pool';
import { findLeaks, sensitiveStrings } from './leak-check';

describe('leak check', { timeout: 300_000 }, () => {
  let build: ContentBuild;
  let sensitive: string[];
  beforeAll(async () => {
    const sqlEngine = new SqlCheckPool();
    try {
      build = await buildContent({ sqlEngine });
    } finally {
      await sqlEngine.close();
    }
    sensitive = sensitiveStrings(build.privateFiles, build.publicFiles);
  }, 300_000); // a full build, alongside content.spec.ts on CI

  it('treats hidden tests, hints, explanations and question prompts as sensitive', () => {
    expect(sensitive).toContain('pangram with non-ASCII letters mixed in');
    expect(sensitive).toContain('Which values are falsy in JavaScript?');
    expect(sensitive.length).toBeGreaterThan(50);
  });

  it('exempts only public API names, never web-challenge test values', () => {
    // Named in guided-assignment references and known to the editor's public catalog.
    expect(sensitive).not.toContain('HttpStatus.CONFLICT');
    expect(sensitive).not.toContain('@RestController');
    // Hidden-test inputs stay private.
    expect(sensitive).toContain('katherine.johnson@example.com');
  });

  it('does not treat schema vocabulary such as question format names as content', () => {
    expect(sensitive).not.toContain('multiple-choice');
    expect(sensitive).not.toContain('fill-in-blank');
  });

  it('treats company data (reported questions, editorial reasons) as sensitive, but not its vocabulary', () => {
    expect(sensitive).toContain('lc-companywise:2296');
    expect(sensitive).toContain('https://leetcode.com/problems/design-a-text-editor');
    expect(sensitive).toContain('Practices an efficient text buffer for large documents.');
    for (const vocabulary of ['more-than-six-months', 'dynamic-programming', 'timed-session']) {
      expect(sensitive).not.toContain(vocabulary);
    }
  });

  it('does not flag text that is also public', () => {
    expect(sensitive).not.toContain(
      'Check whether a sentence contains every letter of the alphabet.',
    );
  });

  it('finds nothing in the public content itself', () => {
    const bundle = new Map([...build.publicFiles].map(([path, v]) => [path, JSON.stringify(v)]));
    expect(findLeaks(sensitive, bundle)).toEqual([]);
  });

  it('detects a private string in a bundle file, raw or JSON-escaped', () => {
    const secret = 'Which values are falsy in JavaScript?';
    const bundle = new Map([
      ['main.js', `const x = ${JSON.stringify({ hint: secret })};`],
      ['clean.js', 'console.log("nothing to see");'],
    ]);
    expect(findLeaks(sensitive, bundle)).toEqual([{ file: 'main.js', value: secret }]);
  });

  it('detects single-quoted and template literals too', () => {
    const secret = 'Which values are falsy in JavaScript?';
    expect(findLeaks(sensitive, new Map([['a.js', `x='${secret}'`]]))).toHaveLength(1);
    expect(findLeaks(sensitive, new Map([['b.js', `x=\`${secret}\``]]))).toHaveLength(1);
  });

  it('ignores a private phrase that only appears inside a longer third-party string', () => {
    // Real case: TypeScript's compiler messages contain "a single character",
    // which is also the description of a hidden test.
    expect(sensitive).toContain('a single character');
    const bundle = new Map([
      ['worker.js', '"Anything that would possibly match more than a single character is invalid"'],
    ]);
    expect(findLeaks(sensitive, bundle)).toEqual([]);
  });

  it('detects private files copied into the bundle', () => {
    const bundle = new Map([['content/challenges/pangram@1.grading.json', '{}']]);
    expect(findLeaks(sensitive, bundle)).toHaveLength(1);
  });
});

describe('findLeaks', () => {
  const leaksIn = (text: string, ...values: string[]) =>
    findLeaks(values, new Map([['a.js', text]])).map((l) => l.value);

  it('finds values that contain quotes, raw or JSON-escaped', () => {
    const value = 'print("hello")\nprint(\'bye\')';
    expect(leaksIn(JSON.stringify([value]), value)).toEqual([value]);
    expect(leaksIn(`\`${value}\``, value)).toEqual([value]);
  });

  it('finds every value when some start the same or are nested', () => {
    const values = [
      'a shared beginning',
      'a shared beginning, then more',
      "say 'a nested value' now",
    ];
    const text = JSON.stringify([...values].reverse());
    expect(leaksIn(text, ...values, 'a nested value')).toEqual([...values, 'a nested value']);
  });

  it('needs the same quote on both sides', () => {
    expect(leaksIn(`"some private text'`, 'some private text')).toEqual([]);
    expect(leaksIn('"some private text', 'some private text')).toEqual([]);
  });

  it('agrees with a plain search for each quoted value', () => {
    // Every value and text over a tiny alphabet of quotes and escapes, pseudo-randomly.
    let seed = 1;
    const random = (n: number) => (seed = (seed * 48271) % 2147483647) % n;
    const word = (length: number) =>
      Array.from({ length }, () => 'ab"\'`\\\n'.charAt(random(7))).join('');
    let hits = 0;
    for (let i = 0; i < 2000; i++) {
      const values = [...new Set(Array.from({ length: 8 }, () => word(1 + random(4))))];
      const text = word(40);
      const expected = values.filter((v) =>
        [v, JSON.stringify(v).slice(1, -1)].some((form) =>
          ['"', "'", '`'].some((q) => text.includes(q + form + q)),
        ),
      );
      hits += expected.length;
      expect(leaksIn(text, ...values)).toEqual(expected);
    }
    expect(hits).toBeGreaterThan(1000);
  });
});
