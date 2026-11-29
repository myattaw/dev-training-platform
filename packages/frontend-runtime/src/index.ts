/*
 * Browser execution of frontend web challenges. This entry point is light
 * (no compiler): the preview runtime and the visible-test harness for the
 * sandboxed preview frame, and the compiler worker's message types for the
 * workspace. The compiler itself is `@pracstack/frontend-runtime/angular`,
 * bundled only into the worker (scripts/build.mjs).
 */
export {
  applicationScript,
  installModuleRunner,
  type CompiledApplication,
} from './preview/modules';
export { runScenario, type HarnessContext } from './harness/runner';
export { accessibleName, findAll, findOne, roleOf } from './harness/locators';
export type { CompilerRequest, CompilerResponse, CompilerStage } from './angular/protocol';
export type { CompileDiagnostic } from './angular/compiler';
