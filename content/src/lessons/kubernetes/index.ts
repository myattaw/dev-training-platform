import type { LessonSource } from '@pracstack/content-model';
import { administrationLessons } from './administration';
import { configLessons } from './config';
import { coreLessons } from './core';
import { networkingLessons } from './networking';
import { storageSecurityLessons } from './storage-security';

/** Kubernetes: one lesson per skill. */
export const kubernetesLessons: readonly LessonSource[] = [
  ...coreLessons,
  ...configLessons,
  ...networkingLessons,
  ...storageSecurityLessons,
  ...administrationLessons,
];
