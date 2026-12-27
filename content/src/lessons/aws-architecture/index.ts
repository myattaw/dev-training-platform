import type { LessonSource } from '@pracstack/content-model';
import { costLessons } from './cost';
import { networkLessons } from './network';
import { performanceLessons } from './performance';
import { resilienceLessons } from './resilience';
import { securityAccessLessons } from './security-access';

/** AWS Solutions Architecture: one lesson per skill. */
export const awsArchitectureLessons: readonly LessonSource[] = [
  ...securityAccessLessons,
  ...networkLessons,
  ...resilienceLessons,
  ...performanceLessons,
  ...costLessons,
];
