import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  inject,
  input,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import type {
  WebDiagnostic,
  WebExecutionCapabilities,
  WebHttpRequest,
  WebPreviewBundle,
  WebRun,
  WebRunResult,
  WebTimedSession,
  WebVerdict,
} from '@pracstack/api-contracts';
import { WEB_VERDICT_LABELS } from '@pracstack/api-contracts';
import {
  isUiTest,
  parseRegions,
  WEB_FRAMEWORK_LABELS,
  type WebChallenge,
  type WebFramework,
  type WebImplementation,
  type WebTask,
} from '@pracstack/content-model';
import { errorMessage } from '../../../shared/async/async-state';
import { InstructionBlocks } from '../../../shared/content/instruction-blocks/instruction-blocks';
import { Alert } from '../../../shared/ui/alert/alert';
import { ConfirmDialog } from '../../../shared/ui/confirm-dialog/confirm-dialog';
import { Icon } from '../../../shared/ui/icon/icon';
import { LoadingState } from '../../../shared/ui/loading-state/loading-state';
import { SplitPane } from '../../../shared/ui/split-pane/split-pane';
import { type TabItem, Tabs } from '../../../shared/ui/tabs/tabs';
import { DifficultyBadge } from '../../challenges/ui/difficulty-badge';
import {
  readLocalDraft,
  readLocalRequests,
  readTaskResults,
  removeLocalDraft,
  removeTaskResults,
  WebChallengesService,
  writeLocalDraft,
  writeLocalRequests,
  writeTaskResults,
} from '../data-access/web-challenges.service';
import { restoreDraft } from '../data-access/draft-migration';
import {
  EMPTY_RESULTS,
  recordRun,
  type RunProblem,
  snapshotOf,
  type CodeSnapshot,
  type TaskResults,
  taskViews,
} from '../data-access/task-status';
import { explainDiagnostic } from '../editor/hints';
import {
  BrowserBuildService,
  type BrowserBuildResult,
  browserBuildUnsupported,
} from '../execution/browser-build';
import { runBrowserTests } from '../execution/browser-tests';
import { projectSymbols } from '../editor/project-symbols';
import { FileTree, type TreeFilter } from '../ui/file-tree';
import { AppPreview, type PreviewConsoleLine, type PreviewStatus } from '../ui/app-preview';
import { HttpClient } from '../ui/http-client';
import { type EditorTarget, ProjectEditor } from '../ui/project-editor';
import { ReferencePanel } from '../ui/reference-panel';
import { RunResults } from '../ui/run-results';
import { TaskPanel } from '../ui/task-panel';

type SaveStatus = 'saved' | 'unsaved' | 'saving' | 'saved-locally';
type BottomTab = 'tests' | 'http' | 'console' | 'output' | 'reference';
type SideTab = 'files' | 'tasks' | 'instructions';

/** One editable region to complete (Next/Previous TODO goes through these in order). */
interface TodoTarget {
  readonly path: string;
  readonly region: string;
  readonly startLine: number;
  readonly endLine: number;
}

interface Loaded {
  readonly challenge: WebChallenge;
  readonly project: WebImplementation;
  /** Whether this server can run this framework's projects. */
  readonly executionAvailable: boolean;
  /** What can run where (from the server; see WebExecutionCapabilities). */
  readonly capabilities: WebExecutionCapabilities;
  readonly starter: Readonly<Record<string, string>>;
  /** A frontend challenge: the application preview replaces the HTTP client. */
  readonly frontend: boolean;
}

/** How the workspace runs things, from the server's capabilities and this browser's support. */
export interface WorkspaceExecution {
  /** Builds and visible tests run in this browser (no server compute, never recorded). */
  readonly inBrowser: boolean;
  readonly canBuild: boolean;
  readonly canTest: boolean;
  readonly canSubmit: boolean;
  readonly httpClient: boolean;
  /** Why this browser cannot build, when the server would allow it. */
  readonly unsupported?: string;
}

/** Lines of the preview's console kept (the newest). */
const MAX_CONSOLE_LINES = 500;

/**
 * The multi-file workspace for a Web Development Challenge: edit the project,
 * send the application HTTP requests, run the visible tests, and submit for
 * grading. Each of these is one run on the server (build, start a fresh
 * application, send requests, stop it); nothing keeps running in between. Drafts are kept per challenge and framework (in this
 * browser, and in the account when signed in). Saving or building never
 * means solved: only an accepted submission does.
 */
@Component({
  selector: 'app-web-workspace',
  imports: [
    RouterLink,
    LoadingState,
    Alert,
    Icon,
    SplitPane,
    Tabs,
    DifficultyBadge,
    InstructionBlocks,
    FileTree,
    ProjectEditor,
    HttpClient,
    RunResults,
    ConfirmDialog,
    TaskPanel,
    ReferencePanel,
    AppPreview,
  ],
  // One compiler worker per workspace: it ends when the learner leaves.
  providers: [BrowserBuildService],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './web-workspace.html',
  styleUrl: './web-workspace.css',
})
export class WebWorkspace {
  readonly id = input.required<string>();
  readonly framework = input.required<string>();
  /** Timed session id (query parameter). */
  readonly timed = input<string>();

  private readonly service = inject(WebChallengesService);
  protected readonly browser = inject(BrowserBuildService);
  private readonly router = inject(Router);
  private readonly resetDialog = viewChild<ConfirmDialog>('resetDialog');
  private readonly editor = viewChild(ProjectEditor);
  private readonly taskPanel = viewChild(TaskPanel);
  private readonly shortcutsDialog = viewChild<{ nativeElement: HTMLDialogElement }>('shortcuts');
  private readonly previousDraftDialog = viewChild<{ nativeElement: HTMLDialogElement }>(
    'previousDraft',
  );

  protected readonly labels = WEB_FRAMEWORK_LABELS;

  protected readonly loading = signal(true);
  protected readonly loadError = signal<string | null>(null);
  protected readonly loaded = signal<Loaded | null>(null);
  protected readonly contents = signal<Readonly<Record<string, string>>>({});
  protected readonly openTabs = signal<readonly string[]>([]);
  protected readonly active = signal('');
  protected readonly revealLine = signal<number | undefined>(undefined);
  protected readonly saveStatus = signal<SaveStatus>('saved');
  protected readonly recovery = signal<{
    version: number;
    files: Readonly<Record<string, string>>;
    reason: string;
  } | null>(null);
  /** The draft was carried over from an older version of the assignment. */
  protected readonly migrated = signal<{
    from: number;
    dropped: readonly { path: string; region: string }[];
    files: Readonly<Record<string, string>>;
  } | null>(null);
  protected readonly treeFilter = signal<TreeFilter>('all');
  protected readonly referenceFocus = signal<string | undefined>(undefined);
  /** What the tests said, with the code each result ran against (task checklist). */
  protected readonly taskResults = signal<TaskResults>(EMPTY_RESULTS);
  /** Runs started here: their number and the code they used, until they finish. */
  private readonly pendingRuns = new Map<string, { seq: number; snapshot: CodeSnapshot }>();
  protected readonly sideTab = signal<SideTab>('files');
  protected readonly bottomTab = signal<BottomTab>('tests');
  protected readonly run = signal<WebRun | undefined>(undefined);
  protected readonly runError = signal<string | null>(null);
  /** The latest HTTP-client run (requests sent to a fresh application). */
  protected readonly requestRun = signal<WebRun | undefined>(undefined);
  protected readonly requestError = signal<string | null>(null);
  /** The HTTP client's requests as kept in this browser. */
  protected readonly savedRequests = signal<readonly WebHttpRequest[] | undefined>(undefined);
  /** Which run finished last: its output and diagnostics are shown. */
  private readonly latest = signal<'tests' | 'requests'>('tests');
  protected readonly timedSession = signal<WebTimedSession | undefined>(undefined);
  private readonly clockOffset = signal(0);
  protected readonly now = signal(Date.now());
  protected readonly announcement = signal('');

  private saveTimer: ReturnType<typeof setTimeout> | undefined;
  private accountTimer: ReturnType<typeof setTimeout> | undefined;
  private readonly pollTimers: Partial<
    Record<'tests' | 'requests', ReturnType<typeof setTimeout>>
  > = {};
  private destroyed = false;

  /* ---------- Frontend preview ---------- */

  /** The application as last built by a run (visible tests or a preview build). */
  protected readonly previewBundle = signal<WebPreviewBundle | undefined>(undefined);
  protected readonly previewCollapsed = signal(false);
  protected readonly previewConsole = signal<readonly PreviewConsoleLine[]>([]);
  /** The latest build failed (cleared by the next successful build). */
  private readonly previewFailed = signal(false);
  /** The code the preview was built from (to say when it is out of date). */
  private readonly previewSource = signal<string | undefined>(undefined);
  /** A build or test run in this browser is in progress. */
  private readonly browserBusy = signal<'building' | 'testing' | undefined>(undefined);
  protected readonly previewStatus = computed<PreviewStatus>(() => {
    const stage = this.browser.stage();
    if (this.browserBusy() && (stage === 'loading' || stage === 'preparing')) return 'preparing';
    const building =
      this.browserBusy() === 'building' ||
      [this.run(), this.requestRun()].some(
        (r) => r !== undefined && r.status !== 'completed' && r.mode !== 'submit',
      );
    if (building) return 'building';
    return this.previewFailed() ? 'failed' : 'idle';
  });
  /** The preview shows older code than the editor. */
  protected readonly previewStale = computed(() => {
    const source = this.previewSource();
    return (
      source !== undefined &&
      this.previewBundle() !== undefined &&
      source !== JSON.stringify(snapshotOf(this.contents(), this.editableFiles()))
    );
  });

  /** What runs where: in this browser (frontend), on the server, or not here. */
  protected readonly execution = computed<WorkspaceExecution | undefined>(() => {
    const l = this.loaded();
    if (!l) return undefined;
    const c = l.capabilities;
    const unsupported = c.browserBuild ? browserBuildUnsupported() : undefined;
    const inBrowser = c.browserBuild && !unsupported;
    return {
      inBrowser,
      canBuild: inBrowser || (l.frontend && c.serverRuns),
      canTest: (inBrowser && c.browserTests) || c.serverRuns,
      canSubmit: c.submissions,
      httpClient: c.httpClient && !l.frontend,
      ...(unsupported ? { unsupported } : {}),
    };
  });

  protected readonly guide = computed(() => this.loaded()?.project.guide);

  protected readonly sideTabs = computed<readonly TabItem[]>(() => [
    ...(this.guide() ? [{ id: 'tasks', label: 'Tasks' }] : []),
    { id: 'files', label: 'Files' },
    { id: 'instructions', label: 'Instructions' },
  ]);

  protected readonly bottomTabs = computed<readonly TabItem[]>(() => [
    { id: 'tests', label: 'Tests' },
    this.loaded()?.frontend
      ? { id: 'console', label: 'Console' }
      : { id: 'http', label: 'HTTP client' },
    { id: 'output', label: 'Output' },
    ...(this.guide() ? [{ id: 'reference', label: 'Reference' }] : []),
  ]);

  /** Every editable region to complete, in task order (the import sections are not TODOs). */
  protected readonly todos = computed<readonly TodoTarget[]>(() => {
    const loaded = this.loaded();
    if (!loaded) return [];
    const contents = this.contents();
    const order = [
      ...new Set([
        ...(loaded.project.guide?.tasks ?? []).map((t) => t.file),
        ...this.editableFiles(),
      ]),
    ];
    const out: TodoTarget[] = [];
    for (const path of order) {
      const parsed = parseRegions(contents[path] ?? '');
      if (!parsed.ok) continue;
      for (const r of parsed.regions) {
        if (r.id !== 'imports') {
          out.push({ path, region: r.id, startLine: r.startLine, endLine: r.endLine });
        }
      }
    }
    return out;
  });

  protected readonly todoCounts = computed(() => {
    const counts = new Map<string, number>();
    for (const t of this.todos()) counts.set(t.path, (counts.get(t.path) ?? 0) + 1);
    return counts;
  });

  protected readonly errorFiles = computed(
    () => new Set(this.diagnostics().flatMap((d) => (d.file ? [d.file] : []))),
  );

  /** The state of each task, from the results and the code as it is now. */
  protected readonly taskViews = computed(() =>
    taskViews(
      this.guide()?.tasks ?? [],
      this.taskResults(),
      snapshotOf(this.contents(), this.editableFiles()),
      snapshotOf(this.loaded()?.starter ?? {}, this.editableFiles()),
    ),
  );

  /** The tests the Tests tab lists: the challenge's visible tests and this framework's task tests. */
  protected readonly visibleTests = computed(() => {
    const l = this.loaded();
    return l ? [...l.challenge.visibleTests, ...(l.project.taskTests ?? [])] : [];
  });

  protected readonly referenceTitle = computed(() => {
    const titles = new Map((this.guide()?.references ?? []).map((r) => [r.id, r.title]));
    return (id: string) => titles.get(id) ?? id;
  });

  /** The timed session started on another version of the assignment (it was updated since). */
  protected readonly timedVersionChanged = computed(() => {
    const t = this.timedSession();
    const v = this.loaded()?.challenge.version;
    return t?.challengeVersion !== undefined && v !== undefined && t.challengeVersion !== v;
  });

  protected readonly editableFiles = computed(() =>
    (this.loaded()?.project.files ?? []).filter((f) => f.editable).map((f) => f.path),
  );

  protected readonly modified = computed(() => {
    const starter = this.loaded()?.starter ?? {};
    const contents = this.contents();
    return new Set(this.editableFiles().filter((p) => contents[p] !== starter[p]));
  });

  /** Only editable files are ever sent to the server. */
  private readonly submittedFiles = computed(() => {
    const contents = this.contents();
    return Object.fromEntries(this.editableFiles().map((p) => [p, contents[p] ?? '']));
  });

  protected readonly namespace = computed(() => `${this.id()}/${this.framework()}`);

  /** A run of this user is in progress (the server allows one at a time; so does this browser). */
  protected readonly running = computed(
    () =>
      this.browserBusy() !== undefined ||
      [this.run(), this.requestRun()].some((r) => r !== undefined && r.status !== 'completed'),
  );

  /** The run whose output and diagnostics are shown: the one that finished last. */
  protected readonly outputRun = computed(() =>
    this.latest() === 'requests' ? this.requestRun() : this.run(),
  );

  protected readonly remainingMs = computed(() => {
    const t = this.timedSession();
    if (!t) return undefined;
    return Math.max(0, Date.parse(t.deadline) - (this.now() + this.clockOffset()));
  });

  protected readonly timedOver = computed(() => {
    const t = this.timedSession();
    return t !== undefined && (t.status !== 'active' || this.remainingMs() === 0);
  });

  protected readonly remainingLabel = computed(() => {
    const ms = this.remainingMs();
    if (ms === undefined) return '';
    const total = Math.ceil(ms / 1000);
    const h = Math.floor(total / 3600);
    const m = Math.floor((total % 3600) / 60);
    const s = total % 60;
    return `${h > 0 ? `${h}:` : ''}${String(m).padStart(h > 0 ? 2 : 1, '0')}:${String(s).padStart(2, '0')}`;
  });

  /**
   * The runs as shown, with a hint added to build errors about unknown names
   * (the import that is missing, or "did you mean …"), from the project as it is now.
   */
  protected readonly runShown = computed(() => this.withHints(this.run()));
  protected readonly requestRunShown = computed(() => this.withHints(this.requestRun()));

  protected readonly diagnostics = computed<readonly WebDiagnostic[]>(
    () =>
      (this.latest() === 'requests' ? this.requestRunShown() : this.runShown())?.result
        ?.diagnostics ?? [],
  );

  constructor() {
    effect(() => {
      const id = this.id();
      const framework = this.framework();
      const timed = this.timed();
      untracked(() => void this.load(id, framework, timed));
    });

    const clock = setInterval(() => this.now.set(Date.now()), 1000);

    const beforeUnload = (event: BeforeUnloadEvent): void => {
      if (this.timedSession()?.status === 'active' && !this.timedOver()) event.preventDefault();
      this.flushLocal();
    };
    window.addEventListener('beforeunload', beforeUnload);

    inject(DestroyRef).onDestroy(() => {
      this.destroyed = true;
      clearInterval(clock);
      window.removeEventListener('beforeunload', beforeUnload);
      this.flushLocal();
      clearTimeout(this.pollTimers.tests);
      clearTimeout(this.pollTimers.requests);
      clearTimeout(this.accountTimer);
    });
  }

  private withHints(run: WebRun | undefined): WebRun | undefined {
    const diagnostics = run?.result?.diagnostics;
    if (!run?.result || !diagnostics || diagnostics.length === 0) return run;
    const files = this.contents();
    const { symbols } = projectSymbols(files);
    return {
      ...run,
      result: {
        ...run.result,
        diagnostics: diagnostics.map((d) => explainDiagnostic(d, files, symbols)),
      },
    };
  }

  private async load(id: string, framework: string, timedId: string | undefined): Promise<void> {
    this.loading.set(true);
    this.loadError.set(null);
    this.run.set(undefined);
    this.requestRun.set(undefined);
    this.latest.set('tests');
    this.recovery.set(null);
    try {
      const fw = framework as WebFramework;
      const [detail, projectRes] = await Promise.all([
        this.service.detail(id),
        this.service.project(id, fw),
      ]);
      const project = projectRes.project;
      const starter = Object.fromEntries(project.files.map((f) => [f.path, f.content]));
      const version = projectRes.challengeVersion;

      // Drafts: this browser's and the account's; the newer wins.
      const local = readLocalDraft(id, fw);
      const account = await this.service.accountDraft(id, fw).then(
        (r) => r.draft,
        () => null,
      );
      const candidates = [local, account].filter((d): d is NonNullable<typeof d> => !!d);
      const newest = candidates.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0];
      let contents: Record<string, string> = { ...starter };
      this.migrated.set(null);
      if (newest) {
        const editable = project.files.filter((f) => f.editable).map((f) => f.path);
        const restored = restoreDraft(newest, starter, editable, version);
        if (restored.kind === 'incompatible') {
          // Never applied silently, never discarded silently: the learner can view and copy it.
          this.recovery.set({
            version: newest.challengeVersion,
            files: pickEditable(newest.files, project),
            reason: restored.reason,
          });
        } else {
          contents = { ...starter, ...restored.files };
          if (restored.kind === 'migrated') {
            this.migrated.set({
              from: restored.fromVersion,
              dropped: restored.dropped,
              files: pickEditable(newest.files, project),
            });
          }
        }
      }

      if (timedId) {
        const timedRes = await this.service.getTimed(timedId);
        this.timedSession.set(timedRes.session);
        this.clockOffset.set(Date.parse(timedRes.serverTime) - Date.now());
      } else {
        this.timedSession.set(undefined);
      }

      const executionAvailable =
        detail.executionAvailable &&
        (detail.executionFrameworks ?? [fw]).includes(fw as WebFramework);
      const frontend = detail.challenge.stack === 'frontend';
      // An older API without capabilities: server runs only.
      const capabilities = detail.execution?.find((c) => c.framework === fw) ?? {
        framework: fw,
        browserBuild: false,
        browserTests: false,
        serverRuns: executionAvailable,
        submissions: executionAvailable,
        httpClient: executionAvailable && !frontend,
      };
      this.loaded.set({
        challenge: detail.challenge,
        project,
        executionAvailable,
        capabilities,
        starter,
        frontend,
      });
      this.previewBundle.set(undefined);
      this.previewSource.set(undefined);
      this.previewFailed.set(false);
      // Start downloading the compiler while the learner reads the assignment.
      if (this.execution()?.inBrowser) void this.browser.prepare().catch(() => undefined);
      this.contents.set(contents);
      this.savedRequests.set(readLocalRequests(id, fw));
      this.openTabs.set([project.entryFile]);
      this.active.set(project.entryFile);
      this.sideTab.set(project.guide ? 'tasks' : 'files');
      this.pendingRuns.clear();
      this.taskResults.set(readTaskResults(id, fw, version) ?? EMPTY_RESULTS);
      this.saveStatus.set(this.migrated() ? 'unsaved' : 'saved');
      if (this.migrated()) setTimeout(() => this.flushLocal());
    } catch (err) {
      this.loadError.set(errorMessage(err));
    } finally {
      this.loading.set(false);
    }
  }

  /* ---------- Files and tabs ---------- */

  protected openFile(path: string): void {
    if (!this.openTabs().includes(path)) this.openTabs.update((tabs) => [...tabs, path]);
    this.active.set(path);
    this.revealLine.set(undefined);
  }

  protected closeTab(path: string, event?: Event): void {
    event?.stopPropagation();
    const tabs = this.openTabs();
    if (tabs.length <= 1) return;
    const index = tabs.indexOf(path);
    const next = tabs.filter((t) => t !== path);
    this.openTabs.set(next);
    if (this.active() === path) this.active.set(next[Math.max(0, index - 1)] ?? next[0] ?? '');
  }

  protected fileName(path: string): string {
    return path.slice(path.lastIndexOf('/') + 1);
  }

  protected isEditable(path: string): boolean {
    return this.editableFiles().includes(path);
  }

  protected accessOf(path: string): string | undefined {
    return this.loaded()?.project.files.find((f) => f.path === path)?.access;
  }

  protected onChange(change: { path: string; content: string }): void {
    if (!this.isEditable(change.path)) return;
    this.contents.update((c) => ({ ...c, [change.path]: change.content }));
    this.saveStatus.set('unsaved');
    clearTimeout(this.saveTimer);
    this.saveTimer = setTimeout(() => this.flushLocal(), 600);
    clearTimeout(this.accountTimer);
    this.accountTimer = setTimeout(() => void this.saveToAccount(), 3000);
  }

  /* ---------- Tasks, TODO navigation and reference ---------- */

  protected openTask(task: WebTask): void {
    this.goTo({ path: task.file, region: task.region });
  }

  protected goTo(target: EditorTarget): void {
    this.openFile(target.path);
    // The editor shows the place as soon as the file is its visible model.
    this.editor()?.reveal(target);
  }

  protected openReference(id: string): void {
    this.bottomTab.set('reference');
    this.referenceFocus.set(undefined);
    queueMicrotask(() => this.referenceFocus.set(id));
  }

  /** The next (or previous) TODO region after the cursor, across files, wrapping around. */
  protected nextTodo(direction: 1 | -1): void {
    const todos = this.todos();
    if (todos.length === 0) return;
    const cursor = this.editor()?.cursor();
    let index: number;
    const here = cursor
      ? todos.findIndex((t) => t.path === cursor.path && cursor.line <= t.endLine + 1)
      : -1;
    if (here < 0) index = direction === 1 ? 0 : todos.length - 1;
    else {
      const t = todos[here]!;
      const inside = cursor && cursor.line >= t.startLine - 1 && cursor.line <= t.endLine + 1;
      index = direction === 1 ? (inside ? here + 1 : here) : here - 1;
    }
    const target = todos[(index + todos.length) % todos.length]!;
    this.goTo({ path: target.path, region: target.region });
    const task = this.guide()?.tasks.find(
      (x) => x.file === target.path && x.region === target.region,
    );
    if (task) this.taskPanel()?.expand(task.id);
    this.announce(
      `TODO ${((index + todos.length) % todos.length) + 1} of ${todos.length}: ${this.fileName(target.path)}, ${target.region}`,
    );
  }

  protected openShortcuts(): void {
    this.shortcutsDialog()?.nativeElement.showModal();
  }

  protected closeShortcuts(): void {
    this.shortcutsDialog()?.nativeElement.close();
  }

  /** Runs only one task's visible tests (still one run, counted like Run tests). */
  protected runTask(task: WebTask): void {
    const ids = task.verifiedBy.filter((v) => !v.startsWith('hidden:'));
    if (ids.length > 0) void this.runTests('visible', ids);
  }

  /**
   * Remembers what a run's tests said, with the code the run used, for the
   * task checklist. A run that built or started nothing blocks the tasks
   * until the next run. Older runs never replace newer results.
   */
  private recordOutcomes(run: WebRun, browser = false): void {
    const meta = this.pendingRuns.get(run.id);
    const result = run.result;
    if (!meta || !result || run.mode === 'requests' || run.mode === 'preview') return;
    this.pendingRuns.delete(run.id);
    const problems: Partial<Record<string, RunProblem['kind']>> = {
      'compilation-error': 'compilation',
      'startup-error': 'startup',
      'time-limit-exceeded': 'limit',
      'resource-limit-exceeded': 'limit',
      'infrastructure-error': 'infrastructure',
    };
    const problem = problems[result.verdict];
    const next = recordRun(this.taskResults(), meta.seq, meta.snapshot, {
      visible: result.visible.map((v) => ({ id: v.id, passed: v.passed })),
      hidden: result.hidden,
      source: browser ? 'browser' : run.mode === 'submit' ? 'submission' : 'server',
      ...(problem ? { problem } : {}),
    });
    this.taskResults.set(next);
    const loaded = this.loaded();
    if (loaded) {
      writeTaskResults(this.id(), this.framework() as WebFramework, loaded.challenge.version, next);
    }
  }

  protected openDiagnostic(d: WebDiagnostic): void {
    if (!d.file) return;
    this.sideTab.set('files');
    this.openFile(d.file);
    this.revealLine.set(d.line);
  }

  /* ---------- Drafts ---------- */

  private flushLocal(): void {
    const loaded = this.loaded();
    if (!loaded || this.saveStatus() === 'saved') return;
    clearTimeout(this.saveTimer);
    writeLocalDraft(this.id(), this.framework() as WebFramework, {
      challengeVersion: loaded.challenge.version,
      files: this.submittedFiles(),
      updatedAt: new Date().toISOString(),
    });
    if (this.saveStatus() === 'unsaved') this.saveStatus.set('saved-locally');
  }

  private async saveToAccount(): Promise<void> {
    const loaded = this.loaded();
    if (!loaded || this.destroyed) return;
    this.flushLocal();
    this.saveStatus.set('saving');
    try {
      await this.service.saveAccountDraft(
        this.id(),
        this.framework() as WebFramework,
        loaded.challenge.version,
        this.submittedFiles(),
      );
      if (this.saveStatus() === 'saving') this.saveStatus.set('saved');
    } catch {
      // Still safe in this browser.
      if (this.saveStatus() === 'saving') this.saveStatus.set('saved-locally');
    }
  }

  /** Shows the old draft's files (read-only) so their code can be copied. */
  protected viewPreviousDraft(): void {
    this.previousDraftDialog()?.nativeElement.showModal();
  }

  protected closePreviousDraft(): void {
    this.previousDraftDialog()?.nativeElement.close();
  }

  protected previousDraftFiles(): readonly { path: string; content: string }[] {
    const files = this.recovery()?.files ?? this.migrated()?.files ?? {};
    return Object.entries(files).map(([path, content]) => ({ path, content }));
  }

  protected async copy(text: string): Promise<void> {
    try {
      await navigator.clipboard.writeText(text);
      this.announce('Copied to the clipboard.');
    } catch {
      this.announce('Copying is not available here: select the text and copy it.');
    }
  }

  protected discardRecovery(): void {
    this.recovery.set(null);
    removeLocalDraft(this.id(), this.framework() as WebFramework);
    void this.service
      .deleteAccountDraft(this.id(), this.framework() as WebFramework)
      .catch(() => undefined);
  }

  protected askReset(): void {
    this.resetDialog()?.open();
  }

  protected reset(): void {
    const loaded = this.loaded();
    if (!loaded) return;
    this.contents.set({ ...loaded.starter });
    this.migrated.set(null);
    // Results about the code that was reset no longer mean anything.
    this.pendingRuns.clear();
    this.taskResults.set(EMPTY_RESULTS);
    removeTaskResults(this.id(), this.framework() as WebFramework, loaded.challenge.version);
    removeLocalDraft(this.id(), this.framework() as WebFramework);
    void this.service
      .deleteAccountDraft(this.id(), this.framework() as WebFramework)
      .catch(() => undefined);
    this.saveStatus.set('saved');
    this.announce('The project was reset to the starter code.');
  }

  protected switchFramework(event: Event): void {
    const framework = (event.target as HTMLSelectElement).value;
    this.flushLocal();
    void this.router.navigate(['/web-challenges', this.id(), framework, 'workspace']);
  }

  /* ---------- Runs and submissions ---------- */

  protected async runTests(mode: 'visible' | 'submit', tests?: readonly string[]): Promise<void> {
    if (this.running()) return;
    const execution = this.execution();
    if (mode === 'visible' && execution?.inBrowser) {
      await this.runTestsInBrowser(tests);
      return;
    }
    this.runError.set(null);
    this.bottomTab.set('tests');
    if (mode === 'submit' && execution && !execution.canSubmit) {
      this.runError.set(this.submitUnavailable());
      return;
    }
    this.flushLocal();
    const files = this.submittedFiles();
    const results = this.taskResults();
    const seq = results.nextSeq;
    this.taskResults.set({ ...results, nextSeq: seq + 1 });
    const snapshot = snapshotOf(files, this.editableFiles());
    try {
      const timed = this.timedSession();
      const res = await this.service.createRun(this.id(), {
        framework: this.framework() as WebFramework,
        files,
        mode,
        ...(mode === 'submit' && timed ? { timedSessionId: timed.id } : {}),
        ...(mode === 'visible' && tests ? { tests } : {}),
      });
      this.pendingRuns.set(res.run.id, { seq, snapshot });
      this.run.set(res.run);
      this.announce(mode === 'submit' ? 'Submission started.' : 'Running the visible tests.');
      this.poll(res.run.id, 'tests');
    } catch (err) {
      this.runError.set(errorMessage(err));
    }
  }

  /* ---------- Frontend preview ---------- */

  /** Why Submit cannot grade here (shown instead of sending anything). */
  protected submitUnavailable(): string {
    const reason = this.loaded()?.capabilities.serverUnavailableReason;
    if (reason === 'plan')
      return 'Graded submissions of this framework are part of PracStack Pro, which is not available yet.';
    if (reason === 'disabled') return 'Final grading is temporarily unavailable. Try again later.';
    return this.execution()?.inBrowser
      ? 'Final grading of this framework is not available on this server yet. Build the preview and run the visible tests in your browser: they are practice feedback and are not recorded.'
      : 'Running applications is not available on this server yet. You can read, edit and save your project.';
  }

  /** A run as the results panel shows it, for work done in this browser (never sent anywhere). */
  private browserRun(
    id: string,
    mode: 'visible' | 'preview',
    status: WebRun['status'],
    result?: WebRunResult,
    tests?: readonly string[],
  ): WebRun {
    return {
      id,
      challengeId: this.id(),
      framework: this.framework() as WebFramework,
      mode,
      status,
      acceptedAt: new Date().toISOString(),
      ...(result ? { result } : {}),
      ...(tests ? { tests } : {}),
    };
  }

  private buildLogs(build: BrowserBuildResult): string[] {
    const env = this.browser.metrics();
    return [
      `Built in your browser with Angular ${this.browser.version() ?? ''} in ${build.durationMs} ms${
        env.loadMs !== undefined && env.builds <= 1
          ? ` (first start: compiler ready in ${env.loadMs} ms)`
          : ''
      }.`,
      ...build.warnings,
      ...build.diagnostics.map(
        (d) => `ERROR ${d.file ?? ''}${d.line ? `:${d.line}:${d.column ?? 1}` : ''} ${d.message}`,
      ),
    ];
  }

  /** Builds in this browser; updates the preview when the build succeeds. */
  private async buildInBrowser(): Promise<BrowserBuildResult | undefined> {
    const files = this.contents();
    const source = JSON.stringify(snapshotOf(files, this.editableFiles()));
    const build = await this.browser.build(files);
    if (this.destroyed || !this.browser.isLatest(build.revision)) return undefined;
    if (build.ok && build.bundle) {
      this.previewFailed.set(false);
      this.previewBundle.set(build.bundle);
      this.previewSource.set(source);
    } else {
      this.previewFailed.set(true);
    }
    return build;
  }

  /** Visible tests in this browser: build, then each test in a fresh sandboxed frame. */
  private async runTestsInBrowser(tests?: readonly string[]): Promise<void> {
    const loaded = this.loaded();
    const mockApi = loaded?.challenge.frontend?.mockApi;
    if (!loaded || !mockApi) return;
    this.runError.set(null);
    this.bottomTab.set('tests');
    this.flushLocal();
    const results = this.taskResults();
    const seq = results.nextSeq;
    this.taskResults.set({ ...results, nextSeq: seq + 1 });
    const snapshot = snapshotOf(this.contents(), this.editableFiles());
    const id = `browser-${seq}`;
    this.pendingRuns.set(id, { seq, snapshot });
    this.browserBusy.set('building');
    this.run.set(this.browserRun(id, 'visible', 'building', undefined, tests));
    this.announce('Building in your browser.');
    try {
      const build = await this.buildInBrowser();
      if (!build) return;
      if (!build.ok || !build.bundle) {
        const run = this.browserRun(
          id,
          'visible',
          'completed',
          {
            verdict: 'compilation-error',
            message: 'The project did not compile in your browser. Fix the errors below.',
            diagnostics: build.diagnostics,
            visible: [],
            hidden: [],
            logs: this.buildLogs(build),
            durationMs: build.durationMs,
          },
          tests,
        );
        this.finishBrowserRun(run);
        return;
      }
      this.browserBusy.set('testing');
      this.run.set(this.browserRun(id, 'visible', 'testing', undefined, tests));
      const ui = this.visibleTests()
        .filter(isUiTest)
        .filter((t) => !tests || tests.includes(t.id));
      const ran = await runBrowserTests({
        bundle: build.bundle,
        api: mockApi,
        tests: ui,
        cancelled: () => this.destroyed,
      });
      if (this.destroyed) return;
      const passed = ran.results.every((r) => r.passed);
      const run = this.browserRun(
        id,
        'visible',
        'completed',
        {
          verdict: passed ? 'accepted' : 'tests-failed',
          diagnostics: [],
          visible: ran.results,
          hidden: [],
          logs: [
            ...this.buildLogs(build),
            `Ran ${ran.results.length} visible ${ran.results.length === 1 ? 'test' : 'tests'} in your browser in ${(ran.durationMs / 1000).toFixed(1)} s.`,
          ],
          console: ran.console,
          durationMs: build.durationMs + ran.durationMs,
        },
        tests,
      );
      this.finishBrowserRun(run);
    } catch (err) {
      this.pendingRuns.delete(id);
      this.run.set(undefined);
      this.runError.set(errorMessage(err));
    } finally {
      this.browserBusy.set(undefined);
    }
  }

  private finishBrowserRun(run: WebRun): void {
    this.run.set(run);
    this.latest.set('tests');
    this.recordOutcomes(run, true);
    const verdict = run.result?.verdict ?? 'infrastructure-error';
    this.announce(
      `${run.tests ? 'Task tests' : 'Visible tests'} in your browser: ${verdict.replace(/-/g, ' ')}.`,
    );
  }

  /** Builds the current code for the preview only (no tests; not graded). */
  protected async buildPreview(): Promise<void> {
    if (this.running()) return;
    this.requestError.set(null);
    this.flushLocal();
    if (this.execution()?.inBrowser) {
      this.browserBusy.set('building');
      const id = `browser-preview-${Date.now()}`;
      this.requestRun.set(this.browserRun(id, 'preview', 'building'));
      this.announce('Building the application in your browser.');
      try {
        const build = await this.buildInBrowser();
        if (!build) return;
        this.requestRun.set(
          this.browserRun(id, 'preview', 'completed', {
            verdict: build.ok ? 'built' : 'compilation-error',
            diagnostics: build.diagnostics,
            visible: [],
            hidden: [],
            logs: this.buildLogs(build),
            durationMs: build.durationMs,
          }),
        );
        this.latest.set('requests');
        if (!build.ok) this.bottomTab.set('output');
        this.announce(build.ok ? 'Preview built.' : 'The build failed: see the errors.');
      } catch (err) {
        this.requestRun.set(undefined);
        this.runError.set(errorMessage(err));
        this.bottomTab.set('tests');
      } finally {
        this.browserBusy.set(undefined);
      }
      return;
    }
    try {
      const res = await this.service.createRun(this.id(), {
        framework: this.framework() as WebFramework,
        files: this.submittedFiles(),
        mode: 'preview',
      });
      this.requestRun.set(res.run);
      this.announce('Building the application for the preview.');
      this.poll(res.run.id, 'requests');
    } catch (err) {
      this.runError.set(errorMessage(err));
      this.bottomTab.set('tests');
    }
  }

  private notePreview(run: WebRun): void {
    const result = run.result;
    if (!result || !this.loaded()?.frontend) return;
    if (result.preview) {
      this.previewFailed.set(false);
      this.previewBundle.set(result.preview);
    } else if (result.verdict === 'compilation-error') {
      this.previewFailed.set(true);
    }
  }

  protected addConsoleLine(line: PreviewConsoleLine): void {
    this.previewConsole.update((lines) => [...lines, line].slice(-MAX_CONSOLE_LINES));
  }

  /* ---------- HTTP client ---------- */

  protected async sendRequests(requests: WebHttpRequest[]): Promise<void> {
    if (this.running()) return;
    this.requestError.set(null);
    this.flushLocal();
    this.saveRequests(requests);
    try {
      const res = await this.service.createRun(this.id(), {
        framework: this.framework() as WebFramework,
        files: this.submittedFiles(),
        mode: 'requests',
        requests,
      });
      this.requestRun.set(res.run);
      this.announce('Building the application and sending the requests.');
      this.poll(res.run.id, 'requests');
    } catch (err) {
      this.requestError.set(errorMessage(err));
    }
  }

  protected saveRequests(requests: WebHttpRequest[]): void {
    writeLocalRequests(this.id(), this.framework() as WebFramework, requests);
  }

  private poll(runId: string, kind: 'tests' | 'requests'): void {
    const target = kind === 'tests' ? this.run : this.requestRun;
    const error = kind === 'tests' ? this.runError : this.requestError;
    clearTimeout(this.pollTimers[kind]);
    this.pollTimers[kind] = setTimeout(async () => {
      if (this.destroyed) return;
      try {
        const res = await this.service.getRun(runId);
        target.set(res.run);
        if (res.run.status !== 'completed') {
          this.poll(runId, kind);
          return;
        }
        this.latest.set(kind);
        this.recordOutcomes(res.run);
        if (res.run.mode !== 'submit') this.notePreview(res.run);
        const verdict = res.run.result?.verdict ?? 'infrastructure-error';
        const what =
          res.run.mode === 'submit'
            ? 'Submission'
            : res.run.mode === 'requests'
              ? 'HTTP requests'
              : res.run.mode === 'preview'
                ? 'Preview'
                : res.run.tests
                  ? 'Task tests'
                  : 'Visible tests';
        this.announce(`${what}: ${verdict.replace(/-/g, ' ')}.`);
        if (res.run.progress) this.service.recordProgress(res.run.progress);
        if (res.run.timedSessionId) {
          const t = await this.service.getTimed(res.run.timedSessionId).catch(() => undefined);
          if (t) this.timedSession.set(t.session);
        }
      } catch (err) {
        error.set(errorMessage(err));
        target.set(undefined);
      }
    }, 1000);
  }

  /* ---------- Timed sessions ---------- */

  protected async finishTimed(): Promise<void> {
    const t = this.timedSession();
    if (!t) return;
    try {
      this.timedSession.set((await this.service.finishTimed(t.id)).session);
    } catch (err) {
      this.runError.set(errorMessage(err));
    }
  }

  protected timeUsed(): string {
    const t = this.timedSession();
    if (!t) return '';
    const end = t.finishedAt
      ? Date.parse(t.finishedAt)
      : Math.min(Date.parse(t.deadline), this.now() + this.clockOffset());
    const minutes = Math.max(0, Math.round((end - Date.parse(t.startedAt)) / 60_000));
    return `${minutes} ${minutes === 1 ? 'minute' : 'minutes'}`;
  }

  protected verdictLabel(verdict: WebVerdict): string {
    return WEB_VERDICT_LABELS[verdict];
  }

  private announce(text: string): void {
    this.announcement.set(text);
  }

  protected saveLabel(): string {
    switch (this.saveStatus()) {
      case 'saved':
        return 'All changes saved';
      case 'saving':
        return 'Saving…';
      case 'saved-locally':
        return 'Saved in this browser';
      default:
        return 'Unsaved changes';
    }
  }
}

function pickEditable(
  files: Readonly<Record<string, string>>,
  project: WebImplementation,
): Record<string, string> {
  const editable = new Set(project.files.filter((f) => f.editable).map((f) => f.path));
  return Object.fromEntries(Object.entries(files).filter(([p]) => editable.has(p)));
}
