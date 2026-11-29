/**
 * Worker thread of the Angular runner (web-angular.ts): compiles one project
 * with the pinned Angular compiler and posts the result. A thread, so the
 * runner can stop a compile that runs past its time limit.
 */
import { readFileSync } from 'node:fs';
import { parentPort, workerData } from 'node:worker_threads';
import {
  type AngularCompilerEnvironment,
  AngularProjectCompiler,
} from '@pracstack/frontend-runtime/angular';

const path =
  process.env['PRACSTACK_ANGULAR_ENVIRONMENT'] ?? '/opt/pracstack/angular/environment.json';
const environment = JSON.parse(readFileSync(path, 'utf8')) as AngularCompilerEnvironment;
const { files } = workerData as { files: Record<string, string> };
parentPort?.postMessage(new AngularProjectCompiler(environment).compile(files));
