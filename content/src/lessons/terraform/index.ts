import type { LessonSource } from '@pracstack/content-model';
import { foundationsLessons } from './foundations';
import { workflowLessons } from './workflow';
import { configurationLessons } from './configuration';
import { modulesStateHcpLessons } from './modules-state-hcp';

/** Terraform: one lesson per skill. */
export const terraformLessons: readonly LessonSource[] = [
  ...foundationsLessons,
  ...workflowLessons,
  ...configurationLessons,
  ...modulesStateHcpLessons,
];
