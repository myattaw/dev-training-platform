import { readJson, writeJson } from '../../../core/browser/browser-storage';

/**
 * Which skills' lessons were opened in this browser. Only used to suggest
 * reading a lesson before a first practice: losing it (another device,
 * cleared storage) means at most one extra suggestion.
 */
export const LESSONS_OPENED_KEY = 'lessons-opened';
const MAX_REMEMBERED = 1000;

function isIdList(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((v) => typeof v === 'string');
}

export function lessonOpened(skillId: string): boolean {
  return (readJson(LESSONS_OPENED_KEY, isIdList) ?? []).includes(skillId);
}

export function markLessonOpened(skillId: string): void {
  const ids = readJson(LESSONS_OPENED_KEY, isIdList) ?? [];
  if (ids.includes(skillId)) return;
  writeJson(LESSONS_OPENED_KEY, [...ids, skillId].slice(-MAX_REMEMBERED));
}
