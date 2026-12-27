import type { LessonSource } from '@pracstack/content-model';
import { developmentPatternsLessons } from './development-patterns';
import { identityEncryptionLessons } from './identity-encryption';
import { lambdaDataLessons } from './lambda-data';
import { aiDevelopmentSecurityLessons } from './ai-development-security';
import { testingDeploymentLessons } from './testing-deployment';
import { troubleshootingOptimizationLessons } from './troubleshooting-optimization';

/** AWS developer (DVA-C03) skills: one lesson per skill, in track order. */
export const awsDeveloperLessons: readonly LessonSource[] = [
  ...developmentPatternsLessons,
  ...lambdaDataLessons,
  ...identityEncryptionLessons,
  ...aiDevelopmentSecurityLessons,
  ...testingDeploymentLessons,
  ...troubleshootingOptimizationLessons,
];
