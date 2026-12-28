import type { LessonSource } from '@pracstack/content-model';
import { monitoringLessons } from './monitoring';
import { reliabilityLessons } from './reliability';
import { deploymentLessons } from './deployment';
import { securityLessons } from './security';
import { networkingLessons } from './networking';

/** AWS Cloud Operations: one lesson per skill. */
export const awsOperationsLessons: readonly LessonSource[] = [
  ...monitoringLessons,
  ...reliabilityLessons,
  ...deploymentLessons,
  ...securityLessons,
  ...networkingLessons,
];
