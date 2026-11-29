import { fillRegions, type WebTask } from '@pracstack/content-model';
import { describe, expect, it } from 'vitest';
import {
  EMPTY_RESULTS,
  progressLabel,
  recordRun,
  snapshotOf,
  type TaskResults,
  taskProgress,
  taskViews,
} from './task-status';

const CONTROLLER = 'Web.java';
const SERVICE = 'Service.java';
const template = (ids: string[]) =>
  ids
    .map((id) => `// BEGIN EDITABLE: ${id}\n// TODO\n// END EDITABLE: ${id}`)
    .join('\nclass X {}\n') + '\n';
const starter = {
  [CONTROLLER]: template(['get-by-id', 'create']),
  [SERVICE]: template(['validate']),
};
const editable = [CONTROLLER, SERVICE];

const task = (
  over: Partial<WebTask> & Pick<WebTask, 'id' | 'file' | 'region' | 'verifiedBy'>,
): WebTask => ({
  title: over.id,
  description: '',
  acceptance: ['x'],
  concepts: [],
  hints: ['a', 'b', 'c'],
  references: [],
  ...over,
});
const readOne = task({
  id: 'read-one',
  title: 'Read one employee',
  file: CONTROLLER,
  region: 'get-by-id',
  verifiedBy: ['gets-one', 'unknown-404', 'hidden:not-found'],
});
const validate = task({
  id: 'validate',
  title: 'Validate the fields',
  file: SERVICE,
  region: 'validate',
  verifiedBy: ['task-validate', 'hidden:validation'],
});
const post = task({
  id: 'answer-post',
  title: 'Answer POST',
  file: CONTROLLER,
  region: 'create',
  verifiedBy: ['creates', 'hidden:validation'],
  requires: ['validate'],
});
const tasks = [readOne, validate, post];

const edit = (files: Record<string, string>, path: string, region: string, code: string) => ({
  ...files,
  [path]: fillRegions(files[path] ?? '', new Map([[region, code]])),
});

/** A run: its number, the code it used, and its results. */
function run(
  results: TaskResults,
  files: Record<string, string>,
  r: Parameters<typeof recordRun>[3],
) {
  const seq = results.nextSeq;
  return recordRun({ ...results, nextSeq: seq + 1 }, seq, snapshotOf(files, editable), r);
}

describe('task states', () => {
  it('starts not tested; missing results are not failures', () => {
    const views = taskViews(tasks, EMPTY_RESULTS, snapshotOf(starter, editable));
    expect([...views.values()].map((v) => v.state)).toEqual([
      'not-tested',
      'not-tested',
      'not-tested',
    ]);
    expect(progressLabel(taskProgress(views))).toBe('0 of 3 tasks passing');
  });

  it('shows a task as passing when its visible tests pass, with hidden tests pending (the reported bug)', () => {
    const files = edit(starter, CONTROLLER, 'get-by-id', 'getById();');
    const results = run(EMPTY_RESULTS, files, {
      visible: [
        { id: 'gets-one', passed: true },
        { id: 'unknown-404', passed: true },
        { id: 'creates', passed: false },
        { id: 'task-validate', passed: false },
      ],
      hidden: [],
    });
    const views = taskViews(tasks, results, snapshotOf(files, editable));
    expect(views.get('read-one')).toMatchObject({
      state: 'passing',
      explanation: '2/2 visible tests passed. Final verification on submission.',
    });
    // The unfinished POST task does not hold back the GET task.
    expect(progressLabel(taskProgress(views))).toBe('1 of 3 tasks passing');
  });

  it('fails a task when one of its visible tests fails, and recovers when fixed', () => {
    let files = edit(starter, CONTROLLER, 'get-by-id', 'return null;');
    let results = run(EMPTY_RESULTS, files, {
      visible: [
        { id: 'gets-one', passed: true },
        { id: 'unknown-404', passed: false },
      ],
      hidden: [],
    });
    expect(taskViews(tasks, results, snapshotOf(files, editable)).get('read-one')).toMatchObject({
      state: 'failed',
      explanation: '1/2 visible tests passed.',
    });
    files = edit(files, CONTROLLER, 'get-by-id', 'return notFound();');
    results = run(results, files, {
      visible: [
        { id: 'gets-one', passed: true },
        { id: 'unknown-404', passed: true },
      ],
      hidden: [],
    });
    expect(taskViews(tasks, results, snapshotOf(files, editable)).get('read-one')?.state).toBe(
      'passing',
    );
  });

  it('verifies a task only when its hidden categories passed on submission too', () => {
    const files = edit(starter, CONTROLLER, 'get-by-id', 'ok');
    let results = run(EMPTY_RESULTS, files, {
      visible: [
        { id: 'gets-one', passed: true },
        { id: 'unknown-404', passed: true },
      ],
      hidden: [],
    });
    results = run(results, files, {
      visible: [
        { id: 'gets-one', passed: true },
        { id: 'unknown-404', passed: true },
      ],
      hidden: [
        { category: 'not-found', passed: true },
        { category: 'not-found', passed: true },
      ],
    });
    const views = taskViews(tasks, results, snapshotOf(files, editable));
    expect(views.get('read-one')?.state).toBe('verified');
    expect(progressLabel(taskProgress(views))).toBe('1 of 3 tasks verified');
  });

  it('fails a task whose hidden category failed on submission, saying so', () => {
    const files = edit(starter, CONTROLLER, 'get-by-id', 'ok');
    const results = run(EMPTY_RESULTS, files, {
      visible: [
        { id: 'gets-one', passed: true },
        { id: 'unknown-404', passed: true },
      ],
      hidden: [
        { category: 'not-found', passed: true },
        { category: 'not-found', passed: false },
      ],
    });
    const view = taskViews(tasks, results, snapshotOf(files, editable)).get('read-one');
    expect(view?.state).toBe('failed');
    expect(view?.explanation).toContain('hidden tests for this task failed');
  });

  it('shows a task as blocked (not failed) while a task its tests go through is not passing', () => {
    const results = run(EMPTY_RESULTS, starter, {
      visible: [
        { id: 'creates', passed: false },
        { id: 'task-validate', passed: false },
      ],
      hidden: [],
    });
    const views = taskViews(tasks, results, snapshotOf(starter, editable));
    expect(views.get('validate')?.state).toBe('failed');
    expect(views.get('answer-post')).toMatchObject({ state: 'blocked' });
    expect(views.get('answer-post')?.explanation).toContain('“Validate the fields”');
  });

  it('fails the dependent task once its prerequisite passes', () => {
    const files = edit(starter, SERVICE, 'validate', 'ok');
    const results = run(EMPTY_RESULTS, files, {
      visible: [
        { id: 'creates', passed: false },
        { id: 'task-validate', passed: true },
      ],
      hidden: [],
    });
    expect(taskViews(tasks, results, snapshotOf(files, editable)).get('answer-post')?.state).toBe(
      'failed',
    );
  });

  it('blocks every task after a build or startup failure, without discarding earlier results as failures', () => {
    const files = edit(starter, CONTROLLER, 'get-by-id', 'ok');
    let results = run(EMPTY_RESULTS, files, {
      visible: [
        { id: 'gets-one', passed: true },
        { id: 'unknown-404', passed: true },
      ],
      hidden: [],
    });
    results = run(results, files, { visible: [], hidden: [], problem: 'compilation' });
    const view = taskViews(tasks, results, snapshotOf(files, editable)).get('read-one');
    expect(view?.state).toBe('blocked');
    expect(view?.explanation).toContain('did not compile');
    results = run(results, files, {
      visible: [
        { id: 'gets-one', passed: true },
        { id: 'unknown-404', passed: true },
      ],
      hidden: [],
    });
    expect(taskViews(tasks, results, snapshotOf(files, editable)).get('read-one')?.state).toBe(
      'passing',
    );
  });

  it('marks only the affected tasks stale when code changes after a run', () => {
    let files = edit(starter, CONTROLLER, 'get-by-id', 'ok');
    files = edit(files, SERVICE, 'validate', 'ok');
    const results = run(EMPTY_RESULTS, files, {
      visible: [
        { id: 'gets-one', passed: true },
        { id: 'unknown-404', passed: true },
        { id: 'task-validate', passed: true },
      ],
      hidden: [],
    });
    const changed = edit(files, CONTROLLER, 'get-by-id', 'changed');
    const views = taskViews(tasks, results, snapshotOf(changed, editable));
    expect(views.get('read-one')?.state).toBe('stale');
    expect(views.get('validate')?.state).toBe('passing');
    // A change in a prerequisite's code makes the dependent task stale too.
    const service = edit(files, SERVICE, 'validate', 'changed');
    const ran = run(results, files, { visible: [{ id: 'creates', passed: true }], hidden: [] });
    expect(taskViews(tasks, ran, snapshotOf(service, editable)).get('answer-post')?.state).toBe(
      'stale',
    );
  });

  it('never lets an older run that finishes late replace a newer run’s results', () => {
    const files = edit(starter, CONTROLLER, 'get-by-id', 'ok');
    const snapshot = snapshotOf(files, editable);
    const older = 1;
    const newer = 2;
    let results: TaskResults = { ...EMPTY_RESULTS, nextSeq: 3 };
    results = recordRun(results, newer, snapshot, {
      visible: [
        { id: 'gets-one', passed: true },
        { id: 'unknown-404', passed: true },
      ],
      hidden: [],
    });
    results = recordRun(results, older, snapshot, {
      visible: [
        { id: 'gets-one', passed: false },
        { id: 'unknown-404', passed: false },
      ],
      hidden: [],
    });
    expect(taskViews(tasks, results, snapshot).get('read-one')?.state).toBe('passing');
    // A late build failure does not block results from a newer run either.
    results = recordRun(results, older, snapshot, {
      visible: [],
      hidden: [],
      problem: 'compilation',
    });
    expect(taskViews(tasks, results, snapshot).get('read-one')?.state).toBe('passing');
  });

  it('keeps partial results (a task-only run) from counting tests that did not run', () => {
    const files = edit(starter, CONTROLLER, 'get-by-id', 'ok');
    const results = run(EMPTY_RESULTS, files, {
      visible: [{ id: 'gets-one', passed: true }],
      hidden: [],
    });
    expect(taskViews(tasks, results, snapshotOf(files, editable)).get('read-one')).toMatchObject({
      state: 'not-tested',
      explanation: '1/2 visible tests passed; 1 not run yet: run all tests.',
    });
  });

  it('never verifies a task from browser results: practice until a graded submission', () => {
    const files = edit(starter, CONTROLLER, 'get-by-id', 'ok');
    const all = [
      { id: 'gets-one', passed: true },
      { id: 'unknown-404', passed: true },
    ];
    let results = run(EMPTY_RESULTS, files, { visible: all, hidden: [], source: 'browser' });
    expect(taskViews(tasks, results, snapshotOf(files, editable)).get('read-one')).toMatchObject({
      state: 'passing',
      explanation:
        '2/2 visible tests passed in your browser (practice). Submit for final verification on the server.',
    });
    // Even a task without hidden tests is only verified by a submission.
    const simple = task({
      id: 'simple',
      file: CONTROLLER,
      region: 'get-by-id',
      verifiedBy: ['gets-one'],
    });
    expect(taskViews([simple], results, snapshotOf(files, editable)).get('simple')?.state).toBe(
      'passing',
    );
    results = run(results, files, {
      visible: all,
      hidden: [{ category: 'not-found', passed: true }],
      source: 'submission',
    });
    expect(taskViews(tasks, results, snapshotOf(files, editable)).get('read-one')?.state).toBe(
      'verified',
    );
    // Later browser runs on the same code keep the verification.
    results = run(results, files, { visible: all, hidden: [], source: 'browser' });
    expect(taskViews(tasks, results, snapshotOf(files, editable)).get('read-one')?.state).toBe(
      'verified',
    );
    // A change in the task's code ends it: the submission was about other code.
    const changed = edit(files, CONTROLLER, 'get-by-id', 'changed');
    results = run(results, changed, { visible: all, hidden: [], source: 'browser' });
    expect(taskViews(tasks, results, snapshotOf(changed, editable)).get('read-one')?.state).toBe(
      'passing',
    );
  });

  it('tells untouched tasks (not started) from edited, untested ones', () => {
    const files = edit(starter, CONTROLLER, 'get-by-id', 'begun');
    const views = taskViews(
      tasks,
      EMPTY_RESULTS,
      snapshotOf(files, editable),
      snapshotOf(starter, editable),
    );
    expect(views.get('read-one')?.state).toBe('not-tested');
    expect(views.get('validate')).toMatchObject({
      state: 'not-started',
      explanation: 'Not started: its code is still the starter code.',
    });
  });

  it('does not fail a passing task for a hidden category it shares with an unfinished task', () => {
    let files = edit(starter, SERVICE, 'validate', 'ok');
    files = edit(files, CONTROLLER, 'create', 'unfinished');
    const results = run(EMPTY_RESULTS, files, {
      visible: [
        { id: 'task-validate', passed: true },
        { id: 'creates', passed: false },
      ],
      // "validation" covers both "Validate the fields" and "Answer POST".
      hidden: [{ category: 'validation', passed: false }],
      source: 'submission',
    });
    const views = taskViews(tasks, results, snapshotOf(files, editable));
    expect(views.get('validate')).toMatchObject({ state: 'passing' });
    expect(views.get('validate')?.explanation).toContain('cover this task and others failed');
    expect(views.get('answer-post')?.state).toBe('failed');
  });

  it('counts verified and passing tasks without double counting', () => {
    expect(progressLabel({ verified: 2, passing: 3, total: 6 })).toBe(
      '2 verified and 3 passing of 6 tasks',
    );
  });
});
