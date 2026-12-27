import type { LessonSource } from '@pracstack/content-model';
import { billingSupportLessons } from './billing-support';
import { cloudConceptsLessons } from './cloud-concepts';
import { securityComplianceLessons } from './security-compliance';
import { technologyCoreLessons } from './technology-core';
import { technologyServicesLessons } from './technology-services';

/** AWS Cloud Foundations: one lesson per skill, in track order. */
export const awsFoundationsLessons: readonly LessonSource[] = [
  ...cloudConceptsLessons,
  ...securityComplianceLessons,
  ...technologyCoreLessons,
  ...technologyServicesLessons,
  ...billingSupportLessons,
];
