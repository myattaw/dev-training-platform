import type { ValidationIssue } from './validate';
import { validateInstructionBlocks } from './validate';
import type { WebChallengeSource, WebImplementationSource, WebTest } from './web-challenge';
import { checkRegions, parseRegions, unbalancedRegion } from './web-regions';
import { isUiTest, WEB_CATEGORY_LABELS, WEB_FRAMEWORKS } from './web-challenge';
import { validateMockApi, validateUiTest } from './web-ui';

const ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const SAFE_PATH = /^(?!\/)(?!.*\/\/)(?!.*(?:^|\/)\.\.?(?:\/|$))[A-Za-z0-9_\-./]{1,200}$/;
const CAPTURE = /^[a-zA-Z][a-zA-Z0-9_]{0,31}$/;
const METHODS = new Set(['GET', 'POST', 'PUT', 'PATCH', 'DELETE']);
/** Frameworks that have an application runner. */
const RUNNABLE = new Set(['aspnetcore', 'spring-boot', 'django', 'angular']);
/** Frameworks whose applications run in the browser (UI tests, a preview, a mock API). */
const FRONTEND = new Set(['angular']);
const MAX_PROJECT_BYTES = 400_000;

/**
 * Structural checks for Web Development Challenges. Behavior (starter fails,
 * reference passes every test, mutants fail) is checked against the real
 * runners in content/src/checks/web-references.spec.ts.
 */
export function validateWebChallenges(sources: readonly WebChallengeSource[]): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const error = (path: string, message: string) =>
    issues.push({ severity: 'error', path, message });
  const ids = new Set<string>();

  for (const source of sources) {
    const c = source.challenge;
    const path = `web-challenge:${c.id}`;
    if (!ID.test(c.id)) error(path, 'id must be kebab-case');
    if (ids.has(c.id)) error(path, 'duplicate web challenge id');
    ids.add(c.id);
    if (!Number.isInteger(c.version) || c.version < 1)
      error(path, 'version must be a positive integer');
    if (!c.title.trim()) error(path, 'title is required');
    if (!c.summary.trim()) error(path, 'summary is required');
    if (!(c.category in WEB_CATEGORY_LABELS)) error(path, `unknown category "${c.category}"`);
    if (
      !Number.isInteger(c.estimatedMinutes) ||
      c.estimatedMinutes < 5 ||
      c.estimatedMinutes > 240
    ) {
      error(path, 'estimatedMinutes must be 5–240');
    }
    if (c.objectives.length < 2) error(path, 'at least two learning objectives are required');
    if (c.hints.length < 1) error(path, 'at least one hint is required');
    for (const t of c.competencies)
      if (!ID.test(t)) error(path, `competency "${t}" must be a kebab-case term id`);
    for (const s of c.prerequisiteSkills) {
      if (!/^[a-z0-9-]+\/[a-z0-9-]+$/.test(s))
        error(path, `prerequisite skill "${s}" must be technology/skill`);
    }
    issues.push(
      ...validateInstructionBlocks(`${path}/instructions`, c.instructions, 'instructions'),
    );
    for (const e of c.endpoints) {
      if (!METHODS.has(e.method) || !e.path.startsWith('/'))
        error(path, `invalid endpoint ${e.method} ${e.path}`);
      if (e.exampleBody !== undefined) {
        try {
          JSON.parse(e.exampleBody);
        } catch {
          error(path, `endpoint ${e.method} ${e.path}: exampleBody is not JSON`);
        }
      }
    }

    const frontendImpls = source.implementations.filter((i) => FRONTEND.has(i.framework));
    const stack = c.stack ?? 'backend';
    if (frontendImpls.length > 0 && stack === 'backend') {
      error(path, 'a challenge with a frontend framework needs stack frontend or full-stack');
    }
    if (stack === 'frontend' && frontendImpls.length !== source.implementations.length) {
      error(path, 'a frontend challenge has frontend framework implementations only');
    }
    if (stack === 'frontend' && !c.frontend)
      error(path, 'frontend challenges need a mock API setup');
    if (c.frontend) validateMockApi(`${path}/mock-api`, c.frontend.mockApi, error);
    const tests = [...c.visibleTests, ...source.hiddenTests];
    for (const t of tests) {
      if (stack === 'frontend' && !isUiTest(t))
        error(`${path}/test:${t.id}`, 'frontend challenges use UI tests');
      if (stack === 'backend' && isUiTest(t))
        error(`${path}/test:${t.id}`, 'backend challenges use HTTP tests');
    }
    if (c.visibleTests.length < 1) error(path, 'at least one visible test is required');
    if (source.hiddenTests.length < 2) error(path, 'at least two hidden tests are required');
    const testIds = new Set<string>();
    for (const test of tests) {
      if (testIds.has(test.id)) error(path, `duplicate test id "${test.id}"`);
      testIds.add(test.id);
      validateTest(`${path}/test:${test.id}`, test, error);
    }

    const frameworks = new Set<string>();
    let available = 0;
    for (const impl of source.implementations) {
      const ipath = `${path}/${impl.framework}`;
      if (!WEB_FRAMEWORKS.includes(impl.framework)) error(ipath, 'unknown framework');
      if (frameworks.has(impl.framework)) error(ipath, 'duplicate framework');
      frameworks.add(impl.framework);
      if (impl.status === 'available') {
        available++;
        if (!RUNNABLE.has(impl.framework))
          error(ipath, 'this framework has no runner: it can only be coming-soon');
      }
      const starter = Object.keys(impl.starter);
      let bytes = 0;
      for (const file of starter) {
        if (!SAFE_PATH.test(file)) error(ipath, `unsafe file path "${file}"`);
        bytes += (impl.starter[file] ?? '').length;
      }
      if (bytes > MAX_PROJECT_BYTES) error(ipath, 'the starter project is too large');
      if (impl.status === 'available') {
        if (impl.editable.length === 0) error(ipath, 'at least one file must be editable');
        if (!impl.starter[impl.entryFile])
          error(ipath, `entryFile "${impl.entryFile}" is not a starter file`);
        if (Object.keys(impl.reference).length === 0)
          error(ipath, 'a reference solution is required');
      }
      for (const file of impl.editable) {
        if (!(file in impl.starter))
          error(ipath, `editable file "${file}" is not in the starter project`);
      }
      for (const file of Object.keys(impl.reference)) {
        if (!impl.editable.includes(file)) error(ipath, `reference file "${file}" is not editable`);
      }
      if (impl.framework === 'spring-boot' && impl.status === 'available' && !impl.spring) {
        error(ipath, 'Spring Boot implementations need spring.mainClass and spring.librarySet');
      }
      validateAssignment(ipath, impl, source, error);
    }
    if (available === 0) error(path, 'at least one framework implementation must be available');
    if (source.implementations.some((i) => i.guide) && !c.learning) {
      error(path, 'guided assignments need a learning design (primary, supporting, provided)');
    }
    if (c.learning && (c.learning.primary.length === 0 || c.learning.provided.length === 0)) {
      error(path, 'the learning design needs primary objectives and provided infrastructure');
    }
  }
  return issues;
}

const HTTPS = /^https:\/\/[a-z0-9.-]+\.[a-z]{2,}(?:\/\S*)?$/i;
/** Regions not tied to a task: the import section, edited as part of other tasks. */
const SUPPORT_REGIONS = new Set(['imports']);

/**
 * Assignment rules: file access lists, editable regions, and the guide (tasks,
 * hints, references). The reference solution must stay inside the same
 * regions as learners, or the assignment (or its permissions) is wrong.
 */
function validateAssignment(
  ipath: string,
  impl: WebImplementationSource,
  source: WebChallengeSource,
  error: (path: string, message: string) => void,
): void {
  for (const file of impl.configuration ?? []) {
    if (!(file in impl.starter))
      error(ipath, `configuration file "${file}" is not in the starter project`);
    if (impl.editable.includes(file))
      error(ipath, `"${file}" cannot be both editable and configuration`);
  }
  const regions = new Map<string, Set<string>>();
  for (const file of impl.editable) {
    const text = impl.starter[file];
    if (text === undefined) continue;
    const parsed = parseRegions(text);
    if (!parsed.ok) {
      error(ipath, `${file}: ${parsed.message} (line ${parsed.line})`);
      continue;
    }
    regions.set(file, new Set(parsed.regions.map((r) => r.id)));
    // Stylesheets may be editable as a whole: styling is the learner's, and never graded.
    if (impl.guide && parsed.regions.length === 0 && !/\.(?:css|scss)$/.test(file)) {
      error(ipath, `${file}: a guided assignment's editable file needs editable regions`);
    }
    const reference = impl.reference[file];
    if (reference !== undefined && parsed.regions.length > 0) {
      const check = checkRegions(text, reference, file);
      if (!check.ok) error(ipath, `reference solution breaks the editing rules: ${check.message}`);
      else {
        const language = file.endsWith('.java')
          ? 'java'
          : file.endsWith('.cs')
            ? 'csharp'
            : undefined;
        for (const [id, code] of check.contents) {
          const problem = language ? unbalancedRegion(code, language) : undefined;
          if (problem) error(ipath, `reference ${file}, region "${id}": ${problem}`);
        }
      }
    }
  }
  for (const [file, text] of Object.entries(impl.starter)) {
    if (impl.editable.includes(file)) continue;
    const parsed = parseRegions(text);
    if (!parsed.ok || parsed.regions.length > 0) {
      error(ipath, `${file} is not editable but has editable-region markers`);
    }
  }

  const guide = impl.guide;
  if (!guide) {
    if (impl.status === 'available')
      error(ipath, 'available implementations need a guide (tasks, hints, references)');
    return;
  }
  if (guide.modes.length === 0) error(ipath, 'guide.modes must list at least one guidance mode');
  const topics = new Set<string>();
  for (const t of guide.references) {
    const tpath = `${ipath}/reference:${t.id}`;
    if (!ID.test(t.id)) error(tpath, 'reference id must be kebab-case');
    if (topics.has(t.id)) error(tpath, 'duplicate reference id');
    topics.add(t.id);
    if (!t.title.trim() || !t.summary.trim() || !t.section.trim()) {
      error(tpath, 'title, section and summary are required');
    }
    if (t.docUrl !== undefined && !HTTPS.test(t.docUrl))
      error(tpath, 'docUrl must be an https URL');
  }
  const visible = new Set(source.challenge.visibleTests.map((t) => t.id));
  const allIds = new Set([...visible, ...source.hiddenTests.map((t) => t.id)]);
  for (const test of impl.taskTests ?? []) {
    if (allIds.has(test.id)) error(ipath, `task test id "${test.id}" is already a test id`);
    allIds.add(test.id);
    visible.add(test.id);
    validateTest(`${ipath}/task-test:${test.id}`, test, error);
  }
  for (const file of Object.keys(impl.probes ?? {})) {
    if (!SAFE_PATH.test(file)) error(ipath, `unsafe probe path "${file}"`);
    if (impl.editable.includes(file))
      error(ipath, `probe "${file}" would replace an editable file`);
  }
  const hidden = new Set(source.hiddenTests.map((t) => t.category));
  const taskIds = new Set<string>();
  const covered = new Map<string, Set<string>>();
  for (const task of guide.tasks) {
    const tpath = `${ipath}/task:${task.id}`;
    if (!ID.test(task.id)) error(tpath, 'task id must be kebab-case');
    if (taskIds.has(task.id)) error(tpath, 'duplicate task id');
    taskIds.add(task.id);
    if (!task.title.trim() || !task.description.trim())
      error(tpath, 'title and description are required');
    if (!impl.editable.includes(task.file))
      error(tpath, `task file "${task.file}" is not editable`);
    else if (!regions.get(task.file)?.has(task.region)) {
      error(tpath, `region "${task.region}" is not in ${task.file}`);
    }
    let byFile = covered.get(task.file);
    if (!byFile) covered.set(task.file, (byFile = new Set()));
    byFile.add(task.region);
    if (task.acceptance.length === 0) error(tpath, 'at least one acceptance criterion is required');
    if (task.hints.length !== 3 || task.hints.some((h) => !h.trim()))
      error(tpath, 'three hints are required');
    for (const r of task.references) if (!topics.has(r)) error(tpath, `unknown reference "${r}"`);
    if (task.verifiedBy.length === 0)
      error(tpath, 'verifiedBy must name the tests that verify the task');
    for (const v of task.verifiedBy) {
      const ok = v.startsWith('hidden:') ? hidden.has(v.slice(7)) : visible.has(v);
      if (!ok) error(tpath, `verifiedBy "${v}" is not a visible test id or hidden:<category>`);
    }
    if (!task.verifiedBy.some((v) => !v.startsWith('hidden:'))) {
      error(
        tpath,
        'at least one visible test must verify the task (it can show progress before submission)',
      );
    }
  }
  // Prerequisites: known tasks, no cycles.
  const byId = new Map(guide.tasks.map((task) => [task.id, task]));
  for (const task of guide.tasks) {
    for (const r of task.requires ?? []) {
      if (!byId.has(r)) error(`${ipath}/task:${task.id}`, `requires unknown task "${r}"`);
      if (r === task.id) error(`${ipath}/task:${task.id}`, 'a task cannot require itself');
    }
  }
  const visiting = new Set<string>();
  const done = new Set<string>();
  const cyclic = (id: string): boolean => {
    if (done.has(id)) return false;
    if (visiting.has(id)) return true;
    visiting.add(id);
    const found = (byId.get(id)?.requires ?? []).some(cyclic);
    visiting.delete(id);
    done.add(id);
    return found;
  };
  for (const task of guide.tasks) {
    if (cyclic(task.id)) error(`${ipath}/task:${task.id}`, 'task prerequisites form a cycle');
  }
  for (const [file, ids] of regions) {
    for (const id of ids) {
      if (!SUPPORT_REGIONS.has(id) && !covered.get(file)?.has(id)) {
        error(ipath, `${file}: region "${id}" has no task`);
      }
    }
  }
}

function validateTest(
  path: string,
  test: WebTest,
  error: (path: string, message: string) => void,
): void {
  if (!ID.test(test.id)) error(path, 'test id must be kebab-case');
  if (!test.description.trim()) error(path, 'description is required');
  if (!ID.test(test.category)) error(path, 'category must be kebab-case');
  if (isUiTest(test)) {
    validateUiTest(path, test, error);
    return;
  }
  if (test.steps.length === 0) error(path, 'at least one step is required');
  const captured = new Set<string>();
  for (const [i, step] of test.steps.entries()) {
    const spath = `${path}/step ${i + 1}`;
    if (!METHODS.has(step.request.method)) error(spath, 'invalid method');
    if (!step.request.path.startsWith('/') || step.request.path.startsWith('//')) {
      error(spath, 'path must be relative to the application, starting with one "/"');
    }
    for (const m of step.request.path.matchAll(/\{\{(\w+)\}\}/g)) {
      if (!captured.has(m[1] ?? '')) error(spath, `{{${m[1]}}} is used before it is captured`);
    }
    const statuses = Array.isArray(step.expect.status) ? step.expect.status : [step.expect.status];
    for (const s of statuses)
      if (!Number.isInteger(s) || s < 100 || s > 599) error(spath, `invalid status ${s}`);
    for (const h of step.expect.headers ?? []) {
      if (h.matches !== undefined) {
        try {
          new RegExp(h.matches);
        } catch {
          error(spath, `header ${h.name}: invalid regular expression`);
        }
      }
    }
    for (const name of Object.keys(step.capture ?? {})) {
      if (!CAPTURE.test(name)) error(spath, `invalid capture name "${name}"`);
      captured.add(name);
    }
  }
}
