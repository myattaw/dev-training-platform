import { describe, expect, it } from 'vitest';
import {
  EMPTY_RESULT_OPTIONS,
  type QuestionSource,
  validateTracks,
  visibleText,
} from '@pracstack/content-model';
import { TRACKS } from './skill-mastery';

/**
 * Audit of every generated question in the real catalog, as a learner sees
 * it. Families expand into all of their variants here (each variant's options
 * are shuffled with its own seed), so this covers every published variant, not
 * only the first example of each family.
 */
const ALL: readonly { readonly track: string; readonly q: QuestionSource }[] = TRACKS.flatMap((t) =>
  t.topics.flatMap((topic) =>
    topic.skills.flatMap((s) => s.questions.map((q) => ({ track: t.id, q }))),
  ),
);
const choices = ALL.flatMap(({ q }) => (q.format === 'multiple-choice' ? [q] : []));

describe('question audit (every variant of every track)', () => {
  it('has no structural errors', () => {
    expect(validateTracks(TRACKS).filter((i) => i.severity === 'error')).toEqual([]);
  });

  it('shows no blank, whitespace-only or invisible option', () => {
    const blank = choices.flatMap((q) =>
      q.options.filter((o) => visibleText(o.text) === '').map((o) => `${q.id}/${o.id}`),
    );
    expect(blank).toEqual([]);
  });

  it('never shows two options that look the same', () => {
    const same = choices.filter(
      (q) => new Set(q.options.map((o) => visibleText(o.text))).size !== q.options.length,
    );
    expect(same.map((q) => q.id)).toEqual([]);
  });

  it('never leaves predict-output or fill-in-blank answers empty', () => {
    const empty = ALL.filter(
      ({ q }) =>
        (q.format === 'predict-output' && q.answer.output.trim() === '') ||
        (q.format === 'fill-in-blank' &&
          Object.values(q.answer.blanks).some((b) => b.accepted.some((a) => a.trim() === ''))),
    );
    expect(empty.map(({ q }) => q.id)).toEqual([]);
  });

  it('gives every question an explanation that says more than the answer', () => {
    const thin = ALL.filter(({ q }) => {
      const words = q.explanation
        .map((b) =>
          'text' in b
            ? b.text
            : 'items' in b
              ? b.items.join(' ')
              : 'code' in b
                ? b.code
                : b.caption,
        )
        .join(' ')
        .split(/\s+/)
        .filter(Boolean).length;
      return words < 8;
    });
    expect(thin.map(({ q }) => q.id)).toEqual([]);
  });
});

describe('regressions', () => {
  // Reported: the fourth option of this Angular question rendered blank.
  it('ng-app-structure-root-providers-value labels its empty-result option explicitly', () => {
    const q = choices.find((x) => x.id === 'ng-app-structure-root-providers-value');
    expect(q?.options.map((o) => o.text)).toEqual([
      '`SHOP_NAME`',
      '`Corner Books`',
      '`InjectionToken SHOP_NAME`',
      EMPTY_RESULT_OPTIONS.renders,
    ]);
    expect(q?.answer.correct).toEqual(['b']);
  });

  it('labels every empty-result distractor (26 Angular, 2 Django) instead of leaving it blank', () => {
    const labelled = choices.filter((q) => q.options.some((o) => o.text.startsWith('Nothing')));
    const ids = labelled.map((q) => q.id);
    expect(ids).toEqual(
      expect.arrayContaining([
        'ng-app-structure-root-providers-value',
        'ng-reactive-forms-raw-value-all-disabled',
        'dj-view-shared-state-mutable-class-attribute',
        'dj-view-shared-state-instance-attribute',
      ]),
    );
    expect(ids.length).toBeGreaterThanOrEqual(28);
  });
});
