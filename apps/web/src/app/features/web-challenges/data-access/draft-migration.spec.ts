import { fillRegions } from '@pracstack/content-model';
import { describe, expect, it } from 'vitest';
import { restoreDraft } from './draft-migration';

const v2 = [
  'class A {',
  '    // BEGIN EDITABLE: body',
  '    // TODO',
  '    // END EDITABLE: body',
  '}',
  '',
].join('\n');
const starter = { 'A.java': v2, 'B.java': 'class B {}\n' };
const editable = ['A.java'];

describe('restoreDraft', () => {
  it('restores a draft of the current version', () => {
    const mine = fillRegions(v2, new Map([['body', '    int x = 1;']]));
    expect(
      restoreDraft({ challengeVersion: 2, files: { 'A.java': mine } }, starter, editable, 2),
    ).toEqual({
      kind: 'current',
      files: { 'A.java': mine },
    });
  });

  it('never restores protected code, even from a draft of the current version', () => {
    const tampered = fillRegions(v2, new Map([['body', '    int x = 1;']])).replace(
      'class A',
      'class Z',
    );
    const r = restoreDraft(
      { challengeVersion: 2, files: { 'A.java': tampered } },
      starter,
      editable,
      2,
    );
    // The regions are carried into the real template; the changed class line is not.
    expect(r.kind).toBe('current');
    if (r.kind === 'current') {
      expect(r.files['A.java']).toContain('class A {');
      expect(r.files['A.java']).toContain('int x = 1;');
    }
  });

  it('carries region contents into a newer template by region id', () => {
    const v1 =
      'class A {\n    // BEGIN EDITABLE: body\n    return 7;\n    // END EDITABLE: body\n    // BEGIN EDITABLE: old\n    x();\n    // END EDITABLE: old\n}\n';
    const r = restoreDraft({ challengeVersion: 1, files: { 'A.java': v1 } }, starter, editable, 2);
    expect(r).toMatchObject({
      kind: 'migrated',
      fromVersion: 1,
      dropped: [{ path: 'A.java', region: 'old' }],
    });
    if (r.kind === 'migrated')
      expect(r.files['A.java']).toBe(v2.replace('    // TODO', '    return 7;'));
  });

  it('offers an old whole-file draft for copying instead of applying it', () => {
    const r = restoreDraft(
      { challengeVersion: 1, files: { 'A.java': 'class A { int legacy() { return 1; } }' } },
      starter,
      editable,
      2,
    );
    expect(r).toMatchObject({ kind: 'incompatible', fromVersion: 1 });
  });

  it('ignores files that are not editable, and unchanged files', () => {
    expect(
      restoreDraft(
        { challengeVersion: 2, files: { 'B.java': 'hacked', 'A.java': v2 } },
        starter,
        editable,
        2,
      ),
    ).toEqual({ kind: 'current', files: {} });
  });
});
