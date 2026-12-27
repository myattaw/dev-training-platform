import type { LessonSource } from '@pracstack/content-model';
import { architectureServicesLessons } from './architecture-services';
import { cloudConceptsLessons } from './cloud-concepts';
import { identityGovernanceLessons } from './identity-governance';
import { managementMonitoringLessons } from './management-monitoring';

/** Azure Fundamentals: one lesson per skill. */
export const azureFundamentalsLessons: readonly LessonSource[] = [
  ...cloudConceptsLessons,
  ...architectureServicesLessons,
  ...identityGovernanceLessons,
  ...managementMonitoringLessons,
];
