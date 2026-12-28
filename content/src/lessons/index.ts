import type { LessonSource } from '@pracstack/content-model';
import { advancedLessons } from './angular/advanced';
import { formsRxjsLessons } from './angular/forms-rxjs';
import { fundamentalsLessons } from './angular/fundamentals';
import { reactivityLessons } from './angular/reactivity';
import { servicesLessons } from './angular/services';
import { templatesLessons } from './angular/templates';
import { aspnetCoreLessons } from './aspnet-core';
import { awsLessons } from './aws';
import { awsDeveloperLessons } from './aws/dva';
import { awsArchitectureLessons } from './aws-architecture';
import { awsFoundationsLessons } from './aws-foundations';
import { azureLessons } from './azure';
import { azureFundamentalsLessons } from './azure-fundamentals';
import { csharpLessons } from './csharp';
import { cssLessons } from './css';
import { djangoLessons } from './django';
import { engineeringLessons } from './engineering-practices';
import { htmlLessons } from './html';
import { javaLessons } from './java';
import { dockerLessons } from './docker';
import { kubernetesLessons } from './kubernetes';
import { terraformLessons } from './terraform';
import { awsOperationsLessons } from './aws-operations';
import { linuxLessons } from './linux';
import { oracleSqlLessons } from './oracle-sql';
import { plsqlLessons } from './oracle-plsql';
import { postgresqlLessons } from './postgresql';
import { powerPlatformLessons } from './power-platform';
import { pythonLessons } from './python';
import { springBootLessons } from './spring-boot';
import { sqlServerLessons } from './sql-server';
import { swiftLessons } from './swift';
import { systemDesignLessons } from './system-design';
import { typescriptLessons } from './typescript';

/**
 * Every published lesson. A skill shows "Read lesson" and the reference panel
 * only when it has one here; there are no placeholders.
 */
export const LESSONS: readonly LessonSource[] = [
  ...typescriptLessons,
  ...htmlLessons,
  ...cssLessons,
  ...fundamentalsLessons,
  ...templatesLessons,
  ...reactivityLessons,
  ...servicesLessons,
  ...formsRxjsLessons,
  ...advancedLessons,
  ...postgresqlLessons,
  ...oracleSqlLessons,
  ...plsqlLessons,
  ...csharpLessons,
  ...pythonLessons,
  ...javaLessons,
  ...swiftLessons,
  ...aspnetCoreLessons,
  ...springBootLessons,
  ...djangoLessons,
  ...sqlServerLessons,
  ...awsFoundationsLessons,
  ...awsLessons,
  ...awsDeveloperLessons,
  ...awsArchitectureLessons,
  ...awsOperationsLessons,
  ...azureFundamentalsLessons,
  ...azureLessons,
  ...powerPlatformLessons,
  ...linuxLessons,
  ...dockerLessons,
  ...kubernetesLessons,
  ...terraformLessons,
  ...engineeringLessons,
  ...systemDesignLessons,
];
