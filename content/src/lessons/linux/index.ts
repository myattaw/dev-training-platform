import type { LessonSource } from '@pracstack/content-model';
import { linuxAdministrationLessons } from './administration';
import { linuxFundamentalsLessons } from './fundamentals';

export const linuxLessons: readonly LessonSource[] = [
  ...linuxFundamentalsLessons,
  ...linuxAdministrationLessons,
];
