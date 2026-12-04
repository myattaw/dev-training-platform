import { afterEach, describe, expect, it } from 'vitest';
import { STORAGE_PREFIX } from '../../../core/browser/browser-storage';
import { LESSONS_OPENED_KEY, lessonOpened, markLessonOpened } from './lessons-opened';

describe('lessons opened', () => {
  afterEach(() => localStorage.clear());

  it('remembers each skill whose lesson was opened', () => {
    expect(lessonOpened('ts-unions')).toBe(false);
    markLessonOpened('ts-unions');
    markLessonOpened('ts-unions');
    expect(lessonOpened('ts-unions')).toBe(true);
    expect(lessonOpened('ts-generics')).toBe(false);
    expect(JSON.parse(localStorage.getItem(STORAGE_PREFIX + LESSONS_OPENED_KEY)!)).toEqual([
      'ts-unions',
    ]);
  });

  it('ignores a malformed stored value', () => {
    localStorage.setItem(STORAGE_PREFIX + LESSONS_OPENED_KEY, '{"not":"a list"}');
    expect(lessonOpened('ts-unions')).toBe(false);
    markLessonOpened('ts-unions');
    expect(lessonOpened('ts-unions')).toBe(true);
  });
});
