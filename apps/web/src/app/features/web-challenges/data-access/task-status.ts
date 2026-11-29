import { parseRegions, type WebTask } from '@pracstack/content-model';

/*
 * What the tests say about each task of a guided assignment, computed in the
 * browser from the results of the runs this learner made. Provisional
 * feedback only: progress, XP and "solved" come from graded submissions on
 * the server, never from here.
 *
 * - not-started: no results, and the task's code is still the starter's.
 * - not-tested: none of the task's visible tests has a result for the code yet.
 * - failed: a visible test of the task failed (or, on a submission, a hidden
 *   category only this task covers), and its prerequisites are passing.
 * - blocked: the task cannot be judged yet: one of its tests failed while a
 *   task it goes through (`requires`) is not passing, or the last run did not
 *   build or start the application.
 * - passing: all of its visible tests passed (in the browser or on the server):
 *   practice feedback, final verification on submission.
 * - verified: a graded submission (server) passed its visible tests and its
 *   hidden categories for the current code. Never from browser results.
 * - stale: the task's code changed since the results above.
 *
 * A missing result is never a failure and a test that did not run never
 * passes. Each result remembers the code it ran against (a hash per editable
 * region), so edits make exactly the affected tasks stale, and the order of
 * runs, so an older run finishing late never replaces a newer one's results.
 */

export type TaskState =
  'not-started' | 'not-tested' | 'failed' | 'blocked' | 'passing' | 'verified' | 'stale';

/**
 * Where a result came from: the learner's browser (practice, never
 * authoritative), a server test run, or a graded server submission.
 */
export type ResultSource = 'browser' | 'server' | 'submission';

/** A hash per editable region (`path#region`) of the code a run used. */
export type CodeSnapshot = Readonly<Record<string, string>>;

export interface TestOutcome {
  readonly passed: boolean;
  /** Order of the run that produced it (runs are numbered as they start). */
  readonly seq: number;
  readonly snapshot: CodeSnapshot;
  /** Missing in results saved before sources existed: a server run. */
  readonly source?: ResultSource;
}

/** A run that produced no test results: the build or the start failed, or the runner did. */
export interface RunProblem {
  readonly kind: 'compilation' | 'startup' | 'limit' | 'infrastructure';
  readonly seq: number;
}

export interface TaskResults {
  /** By visible test id, and `hidden:<category>` for hidden categories. */
  readonly outcomes: Readonly<Record<string, TestOutcome>>;
  /** The latest run, when it produced no test results. */
  readonly problem?: RunProblem;
  /** The latest graded submission's outcomes (visible tests and hidden categories). */
  readonly submitted?: Readonly<Record<string, TestOutcome>>;
  /** The next run number. */
  readonly nextSeq: number;
}

export const EMPTY_RESULTS: TaskResults = { outcomes: {}, nextSeq: 1 };

export interface TaskView {
  readonly state: TaskState;
  /** One line for the panel and the tooltip. */
  readonly explanation: string;
  readonly visiblePassed: number;
  readonly visibleTotal: number;
}

/** FNV-1a: short and stable; only compares versions of the same code. */
function hash(text: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(36);
}

/** The editable regions' code (whole files without regions) as hashes. */
export function snapshotOf(
  files: Readonly<Record<string, string>>,
  editable: readonly string[],
): CodeSnapshot {
  const out: Record<string, string> = {};
  for (const path of editable) {
    const text = (files[path] ?? '').replace(/\r\n?/g, '\n');
    const parsed = parseRegions(text);
    if (!parsed.ok || parsed.regions.length === 0) {
      out[`${path}#*`] = hash(text);
      continue;
    }
    for (const r of parsed.regions) out[`${path}#${r.id}`] = hash(text.slice(r.start, r.end));
  }
  return out;
}

/** The region keys whose code a task's tests depend on: its own, and its prerequisites' (transitively). */
function codeKeys(task: WebTask, byId: ReadonlyMap<string, WebTask>): string[] {
  const keys = new Set<string>();
  const seen = new Set<string>();
  const visit = (t: WebTask | undefined) => {
    if (!t || seen.has(t.id)) return;
    seen.add(t.id);
    keys.add(`${t.file}#${t.region}`);
    for (const r of t.requires ?? []) visit(byId.get(r));
  };
  visit(task);
  return [...keys];
}

/** Whether an outcome ran against the current code of these regions. */
function fresh(outcome: TestOutcome, keys: readonly string[], current: CodeSnapshot): boolean {
  return keys.every((k) => {
    // A file edited as a whole uses the `#*` key.
    const file = k.slice(0, k.indexOf('#'));
    const key = current[k] !== undefined ? k : `${file}#*`;
    return outcome.snapshot[key] === current[key];
  });
}

const PROBLEM_TEXT: Readonly<Record<RunProblem['kind'], string>> = {
  compilation: 'The last run did not compile: fix the build errors, then run the tests again.',
  startup:
    'The application did not start in the last run: see the Output tab, then run the tests again.',
  limit: 'The last run hit a time or resource limit before the tests finished.',
  infrastructure: 'The last run could not finish (not caused by your code). Run the tests again.',
};

/**
 * The state of every task, prerequisites first. `starter` (the starter
 * code's snapshot) tells untouched tasks apart from edited but untested ones.
 */
export function taskViews(
  tasks: readonly WebTask[],
  results: TaskResults,
  current: CodeSnapshot,
  starter?: CodeSnapshot,
): ReadonlyMap<string, TaskView> {
  const byId = new Map(tasks.map((t) => [t.id, t]));
  // A hidden category can cover several tasks: its failure is one task's only if it covers only that one.
  const coverage = new Map<string, number>();
  for (const t of tasks)
    for (const v of t.verifiedBy)
      if (v.startsWith('hidden:')) coverage.set(v, (coverage.get(v) ?? 0) + 1);
  const ctx: ViewContext = { results, current, byId, coverage, ...(starter ? { starter } : {}) };
  const views = new Map<string, TaskView>();
  const visit = (task: WebTask, stack: Set<string>): TaskView => {
    const known = views.get(task.id);
    if (known) return known;
    stack.add(task.id);
    const prereqs = (task.requires ?? [])
      .map((id) => byId.get(id))
      .filter((t): t is WebTask => t !== undefined && !stack.has(t.id))
      .map((t) => ({ task: t, view: visit(t, stack) }));
    stack.delete(task.id);
    const view = viewOf(task, prereqs, ctx);
    views.set(task.id, view);
    return view;
  };
  for (const task of tasks) visit(task, new Set());
  return views;
}

interface ViewContext {
  readonly results: TaskResults;
  readonly current: CodeSnapshot;
  readonly starter?: CodeSnapshot;
  readonly byId: ReadonlyMap<string, WebTask>;
  readonly coverage: ReadonlyMap<string, number>;
}

function viewOf(
  task: WebTask,
  prereqs: readonly { task: WebTask; view: TaskView }[],
  { results, current, starter, byId, coverage }: ViewContext,
): TaskView {
  const visibleIds = task.verifiedBy.filter((v) => !v.startsWith('hidden:'));
  const hiddenIds = task.verifiedBy.filter((v) => v.startsWith('hidden:'));
  const keys = codeKeys(task, byId);
  const visible = visibleIds.map((id) => results.outcomes[id]);
  const ran = visible.filter((o): o is TestOutcome => o !== undefined);
  const passed = ran.filter((o) => o.passed).length;
  const base = { visiblePassed: passed, visibleTotal: visibleIds.length };
  const count = `${passed}/${visibleIds.length} visible ${visibleIds.length === 1 ? 'test' : 'tests'} passed`;

  // The last run built nothing to test: no result can be trusted to be current.
  const latestSeq = Math.max(0, ...Object.values(results.outcomes).map((o) => o.seq));
  if (results.problem && results.problem.seq > latestSeq) {
    return { ...base, state: 'blocked', explanation: PROBLEM_TEXT[results.problem.kind] };
  }
  if (ran.length === 0) {
    const own = `${task.file}#${task.region}`;
    const ownKey = current[own] !== undefined ? own : `${task.file}#*`;
    if (starter && starter[ownKey] === current[ownKey]) {
      return {
        ...base,
        state: 'not-started',
        explanation: 'Not started: its code is still the starter code.',
      };
    }
    return { ...base, state: 'not-tested', explanation: 'Not tested yet: run the tests.' };
  }
  if (ran.some((o) => !fresh(o, keys, current))) {
    return {
      ...base,
      state: 'stale',
      explanation: `Code changed since the last run (${count} then): run the tests again.`,
    };
  }
  const notPassing = prereqs.filter(
    (p) => p.view.state !== 'passing' && p.view.state !== 'verified',
  );
  if (ran.some((o) => !o.passed)) {
    if (notPassing.length > 0) {
      const names = notPassing.map((p) => `“${p.task.title}”`).join(' and ');
      return {
        ...base,
        state: 'blocked',
        explanation: `Its tests go through ${names}: complete ${notPassing.length === 1 ? 'that task' : 'those tasks'} before this one can be verified.`,
      };
    }
    return { ...base, state: 'failed', explanation: `${count}.` };
  }
  if (ran.length < visible.length) {
    return {
      ...base,
      state: 'not-tested',
      explanation: `${count}; ${visible.length - ran.length} not run yet: run all tests.`,
    };
  }
  // All visible tests passed. Verification comes only from a graded submission.
  const inBrowser = ran.some((o) => o.source === 'browser');
  const where = inBrowser ? ' in your browser' : '';
  const submitted = results.submitted ?? {};
  const fromSubmission = (id: string) => {
    const o = submitted[id];
    return o !== undefined && fresh(o, keys, current) ? o : undefined;
  };
  const hiddenFailed = hiddenIds.filter((id) => fromSubmission(id)?.passed === false);
  if (hiddenFailed.some((id) => (coverage.get(id) ?? 1) === 1)) {
    return {
      ...base,
      state: 'failed',
      explanation: `${count}${where}, but hidden tests for this task failed on submission: check the edge cases in the contract.`,
    };
  }
  const verified =
    visibleIds.every((id) => fromSubmission(id)?.passed === true) &&
    hiddenIds.every((id) => fromSubmission(id)?.passed === true);
  if (verified) {
    return {
      ...base,
      state: 'verified',
      explanation:
        hiddenIds.length > 0
          ? `${count}, and its hidden tests passed: verified on submission.`
          : `${count}: verified on submission.`,
    };
  }
  if (hiddenFailed.length > 0) {
    return {
      ...base,
      state: 'passing',
      explanation: `${count}${where}. On the last submission, hidden tests that cover this task and others failed: check those tasks too.`,
    };
  }
  return {
    ...base,
    state: 'passing',
    explanation: inBrowser
      ? `${count} in your browser (practice). Submit for final verification on the server.`
      : `${count}. Final verification on submission.`,
  };
}

/** Records a run's test results (older runs never replace newer results). */
export function recordRun(
  results: TaskResults,
  seq: number,
  snapshot: CodeSnapshot,
  run: {
    readonly visible: readonly { readonly id: string; readonly passed: boolean }[];
    readonly hidden: readonly { readonly category: string; readonly passed: boolean }[];
    readonly problem?: RunProblem['kind'];
    /** Default: a submission when it has hidden results, otherwise a server run. */
    readonly source?: ResultSource;
  },
): TaskResults {
  if (run.problem) {
    const newer = results.problem && results.problem.seq > seq;
    return newer ? results : { ...results, problem: { kind: run.problem, seq } };
  }
  const source: ResultSource = run.source ?? (run.hidden.length > 0 ? 'submission' : 'server');
  const byCategory = new Map<string, boolean>();
  for (const h of run.hidden)
    byCategory.set(h.category, (byCategory.get(h.category) ?? true) && h.passed);
  const write = (from: Readonly<Record<string, TestOutcome>>): Record<string, TestOutcome> => {
    const into: Record<string, TestOutcome> = { ...from };
    const put = (id: string, passed: boolean) => {
      const existing = into[id];
      if (existing && existing.seq > seq) return;
      into[id] = { passed, seq, snapshot, source };
    };
    for (const v of run.visible) put(v.id, v.passed);
    for (const [category, passed] of byCategory) put(`hidden:${category}`, passed);
    return into;
  };
  const outcomes = write(results.outcomes);
  const submitted = source === 'submission' ? write(results.submitted ?? {}) : results.submitted;
  const problem = results.problem && results.problem.seq > seq ? results.problem : undefined;
  return {
    outcomes,
    nextSeq: results.nextSeq,
    ...(submitted ? { submitted } : {}),
    ...(problem ? { problem } : {}),
  };
}

/** Counts for the progress line: verified and passing are disjoint. */
export function taskProgress(views: ReadonlyMap<string, TaskView>): {
  readonly verified: number;
  readonly passing: number;
  readonly total: number;
} {
  let verified = 0;
  let passing = 0;
  for (const v of views.values()) {
    if (v.state === 'verified') verified++;
    else if (v.state === 'passing') passing++;
  }
  return { verified, passing, total: views.size };
}

/** "1 of 6 tasks passing", "6 of 6 tasks verified", "2 verified and 3 passing of 6 tasks". */
export function progressLabel(p: ReturnType<typeof taskProgress>): string {
  if (p.verified === 0) return `${p.passing} of ${p.total} tasks passing`;
  if (p.passing === 0) return `${p.verified} of ${p.total} tasks verified`;
  return `${p.verified} verified and ${p.passing} passing of ${p.total} tasks`;
}
