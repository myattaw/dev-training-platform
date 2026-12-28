import type { TrackSource } from '@pracstack/content-model';
import { angularTrack } from './angular/track';
import { aspnetCoreTrack } from './aspnetcore/track';
import { awsTrack } from './aws/track';
import { awsArchitectureTrack } from './aws-architecture/track';
import { awsFoundationsTrack } from './aws-foundations/track';
import { azureTrack } from './azure/track';
import { azureFundamentalsTrack } from './azure-fundamentals/track';
import { cssTrack } from './css/track';
import { csharpTrack } from './csharp/track';
import { djangoTrack } from './django/track';
import { engineeringTrack } from './engineering/track';
import { htmlTrack } from './html/track';
import { javaTrack } from './java/track';
import { dockerTrack } from './docker/track';
import { kubernetesTrack } from './kubernetes/track';
import { terraformTrack } from './terraform/track';
import { awsOperationsTrack } from './aws-operations/track';
import { linuxTrack } from './linux/track';
import { oracleTrack } from './oracle/track';
import { plsqlTrack } from './plsql/track';
import { postgresqlTrack } from './postgresql/track';
import { pythonTrack } from './python/track';
import { powerPlatformTrack } from './powerplatform/track';
import { springBootTrack } from './spring-boot/track';
import { sqlServerTrack } from './sqlserver/track';
import { swiftTrack } from './swift/track';
import { systemDesignTrack } from './system-design/track';
import { typescriptTrack } from './typescript/track';

/** All Skill Mastery tracks, in catalog order. */
export const TRACKS: readonly TrackSource[] = [
  typescriptTrack,
  htmlTrack,
  cssTrack,
  angularTrack,
  postgresqlTrack,
  oracleTrack,
  plsqlTrack,
  csharpTrack,
  pythonTrack,
  javaTrack,
  swiftTrack,
  aspnetCoreTrack,
  springBootTrack,
  djangoTrack,
  sqlServerTrack,
  awsFoundationsTrack,
  awsTrack,
  awsArchitectureTrack,
  awsOperationsTrack,
  azureFundamentalsTrack,
  azureTrack,
  powerPlatformTrack,
  linuxTrack,
  dockerTrack,
  kubernetesTrack,
  terraformTrack,
  engineeringTrack,
  systemDesignTrack,
];
