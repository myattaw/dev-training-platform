import type { LessonSource } from '@pracstack/content-model';
import { fundamentalsLessons } from './fundamentals';
import { imagesLessons } from './images';
import { multiContainerLessons } from './multi-container';
import { productionLessons } from './production';

/** Docker and containers: one lesson per skill. */
export const dockerLessons: readonly LessonSource[] = [
  ...fundamentalsLessons,
  ...imagesLessons,
  ...multiContainerLessons,
  ...productionLessons,
];
