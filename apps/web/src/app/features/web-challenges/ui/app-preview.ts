import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  type ElementRef,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import type { WebPreviewBundle } from '@pracstack/api-contracts';
import type { MockApiSpec } from '@pracstack/content-model';
import { parseFrameMessage, type PreviewLoadMessage } from '../../../../preview-frame/protocol';
import { Icon } from '../../../shared/ui/icon/icon';

export type PreviewStatus = 'idle' | 'preparing' | 'building' | 'failed';

export interface PreviewConsoleLine {
  readonly level: 'log' | 'info' | 'warn' | 'error';
  readonly text: string;
}

/** Without a heartbeat for this long, the application is considered stuck. */
const HANG_MS = 5_000;

/**
 * The application preview of frontend challenges: the learner's built
 * application (built in the learner's browser, or by a server run) running in
 * a sandboxed frame.
 *
 * Isolation: the frame is `/preview/frame.html` with
 * `sandbox="allow-scripts allow-forms"` (no allow-same-origin) and its own
 * CSP (sandbox, no network, framed by PracStack only), so the application
 * runs in an opaque origin: it cannot reach PracStack's storage, cookies,
 * tokens, API or other users' data, the internet, popups or top-level
 * navigation. Messages are accepted only from that frame's window, with origin
 * "null" and this load's random session id, and are size-checked
 * (preview-frame/protocol.ts). An iframe does not bound CPU: if the frame stops
 * sending heartbeats (an endless loop), it is removed.
 *
 * Every Reload starts a new frame (fresh mock API data, fresh state).
 */
@Component({
  selector: 'app-app-preview',
  imports: [Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="toolbar" role="toolbar" aria-label="Preview">
      <form class="address" (submit)="go($event)">
        <label class="sr-only" for="preview-address">Preview address</label>
        <input
          #address
          id="preview-address"
          class="input input--sm mono"
          [value]="url()"
          [disabled]="!bundle()"
          spellcheck="false"
          autocomplete="off"
        />
      </form>
      <button
        type="button"
        class="btn btn--sm"
        (click)="reload()"
        [disabled]="!bundle()"
        title="Restart the application with fresh data"
      >
        <app-icon name="reset" /> Reload
      </button>
      <button
        type="button"
        class="btn btn--sm"
        (click)="refresh.emit()"
        [disabled]="status() === 'building' || disabled()"
        title="Build your current code and show it"
      >
        <app-icon name="play" /> {{ bundle() ? 'Rebuild' : 'Build preview' }}
      </button>
      @if (stale() && status() === 'idle') {
        <span class="stale" role="status">Out of date</span>
      }
      <div class="viewports" role="group" aria-label="Viewport">
        <button
          type="button"
          class="btn btn--sm"
          [attr.aria-pressed]="viewport() === 'desktop'"
          (click)="viewport.set('desktop')"
        >
          Desktop
        </button>
        <button
          type="button"
          class="btn btn--sm"
          [attr.aria-pressed]="viewport() === 'mobile'"
          (click)="viewport.set('mobile')"
        >
          Mobile
        </button>
      </div>
      <button
        type="button"
        class="btn btn--sm"
        [attr.aria-pressed]="expanded()"
        (click)="expanded.update((e) => !e)"
        [title]="expanded() ? 'Back to the workspace' : 'Show the preview over the workspace'"
      >
        {{ expanded() ? 'Collapse' : 'Expand' }}
      </button>
    </div>
    @if (stale() && status() === 'idle' && !hung()) {
      <p class="notice">Preview is out of date. Build to see your latest changes.</p>
    }
    <div class="stage" [class.mobile]="viewport() === 'mobile'">
      @if (bundle() && !hung()) {
        @for (key of [mountKey()]; track key) {
          <iframe
            #frame
            class="frame"
            title="Application preview"
            src="/preview/frame.html"
            sandbox="allow-scripts allow-forms"
            referrerpolicy="no-referrer"
            allow=""
          ></iframe>
        }
      }
      @if (overlay(); as o) {
        <div class="overlay" [class.error]="o.error" role="status">
          <p>{{ o.text }}</p>
          @if (o.action) {
            <button
              type="button"
              class="btn btn--sm"
              (click)="o.action === 'reload' ? reload() : refresh.emit()"
              [disabled]="disabled()"
            >
              {{ o.action === 'reload' ? 'Reload' : 'Build preview' }}
            </button>
          }
        </div>
      }
    </div>
  `,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      min-height: 0;
      height: 100%;
      background: var(--color-surface-subtle, #f4f6f9);
    }
    :host(.preview-expanded) {
      position: fixed;
      inset: 56px 16px 16px;
      z-index: 40;
      box-shadow: 0 8px 32px rgb(0 0 0 / 25%);
      border: 1px solid var(--color-border);
    }
    .toolbar {
      display: flex;
      flex-wrap: wrap;
      gap: var(--space-1) var(--space-2);
      align-items: center;
      padding: var(--space-1) var(--space-2);
      border-bottom: 1px solid var(--color-border);
      background: var(--color-surface, #fff);
    }
    .address {
      flex: 1 1 160px;
      min-width: 0;
    }
    .address .input {
      width: 100%;
    }
    .viewports {
      display: inline-flex;
      gap: 2px;
    }
    .stale {
      font-size: var(--font-size-sm, 12px);
      color: var(--color-warning-text, #8a5a00);
      white-space: nowrap;
    }
    .notice {
      margin: 0;
      padding: var(--space-1) var(--space-2);
      font-size: var(--font-size-sm, 12px);
      color: var(--color-warning-text, #8a5a00);
      background: var(--color-warning-subtle, #fff8e5);
      border-bottom: 1px solid var(--color-border);
    }
    .viewports [aria-pressed='true'] {
      background: var(--color-selected, #e6f0f9);
      border-color: var(--color-primary, #1769aa);
    }
    .stage {
      position: relative;
      flex: 1;
      min-height: 0;
      overflow: auto;
      display: flex;
      justify-content: center;
    }
    .frame {
      width: 100%;
      height: 100%;
      border: 0;
      background: #fff;
    }
    .stage.mobile .frame {
      width: 390px;
      max-width: 100%;
      border-left: 1px solid var(--color-border);
      border-right: 1px solid var(--color-border);
    }
    .overlay {
      position: absolute;
      inset: 0;
      display: flex;
      flex-direction: column;
      gap: var(--space-2);
      align-items: center;
      justify-content: center;
      padding: var(--space-4);
      text-align: center;
      color: var(--color-text-secondary);
      background: rgb(255 255 255 / 92%);
    }
    .overlay.error {
      color: var(--color-text-error, #b3261e);
    }
  `,
  host: { '[class.preview-expanded]': 'expanded()' },
})
export class AppPreview {
  /** The built application (from the latest run that built one). */
  readonly bundle = input<WebPreviewBundle | undefined>(undefined);
  readonly api = input.required<MockApiSpec>();
  /** First route. */
  readonly path = input('/');
  readonly status = input<PreviewStatus>('idle');
  /** Running is not possible (no runner here, or a run in progress). */
  readonly disabled = input(false);
  /** The editor has changes the preview does not show. */
  readonly stale = input(false);
  /** Builds happen in the learner's browser (wording only). */
  readonly inBrowser = input(false);
  /** First start: the compiler download (bytes). */
  readonly progress = input<{ readonly loaded: number; readonly total?: number } | undefined>(
    undefined,
  );
  readonly refresh = output<void>();
  readonly consoleLine = output<PreviewConsoleLine>();
  /** A new frame started: the console of the previous one is stale. */
  readonly restarted = output<void>();

  protected readonly viewport = signal<'desktop' | 'mobile'>('desktop');
  protected readonly expanded = signal(false);
  protected readonly url = signal('/');
  protected readonly mountKey = signal(0);
  protected readonly hung = signal(false);
  protected readonly crashed = signal<string | undefined>(undefined);
  private readonly frame = viewChild<ElementRef<HTMLIFrameElement>>('frame');
  private session = '';
  private lastBeat = 0;
  private started = false;
  private watchdog: ReturnType<typeof setInterval> | undefined;

  protected readonly overlay = computed<
    { text: string; error?: boolean; action?: 'build' | 'reload' } | undefined
  >(() => {
    if (this.status() === 'preparing') {
      const p = this.progress();
      const mb = (n: number) => (n / 1_000_000).toFixed(1);
      return {
        text:
          p && p.loaded > 0
            ? `Preparing the Angular environment: loading the compiler and project dependencies (${mb(p.loaded)}${p.total ? ` of ${mb(p.total)}` : ''} MB, once; then cached)…`
            : 'Preparing the Angular environment…',
      };
    }
    if (this.status() === 'building')
      return {
        text: this.inBrowser()
          ? 'Compiling your application in your browser…'
          : 'Building your application…',
      };
    if (this.status() === 'failed') {
      return {
        text: 'The application did not build. See the Output and Tests tabs, fix the errors, then build again.',
        error: true,
      };
    }
    if (this.hung()) {
      return {
        text: 'The application stopped responding (an endless loop?) and was stopped. Fix the code, then reload or rebuild.',
        error: true,
        action: 'reload',
      };
    }
    if (!this.bundle()) {
      return {
        text: this.inBrowser()
          ? 'Build the preview to see your application. It builds in your browser, as often as you like.'
          : 'Build the preview, or run the tests: the preview shows your application as last built.',
        action: 'build',
      };
    }
    return undefined;
  });

  constructor() {
    const onMessage = (event: MessageEvent<unknown>) => this.onMessage(event);
    window.addEventListener('message', onMessage);
    inject(DestroyRef).onDestroy(() => {
      window.removeEventListener('message', onMessage);
      clearInterval(this.watchdog);
    });
    // A new bundle (a new build) restarts the application.
    effect(() => {
      if (this.bundle()) untracked(() => this.reload());
    });
  }

  protected reload(): void {
    this.hung.set(false);
    this.crashed.set(undefined);
    this.started = false;
    this.session = crypto.randomUUID();
    this.url.set(this.path());
    this.mountKey.update((k) => k + 1);
    this.restarted.emit();
    clearInterval(this.watchdog);
    this.watchdog = setInterval(() => {
      if (this.started && Date.now() - this.lastBeat > HANG_MS) {
        clearInterval(this.watchdog);
        this.hung.set(true);
      }
    }, 1_000);
  }

  protected go(event: Event): void {
    event.preventDefault();
    const input = (event.target as HTMLFormElement).querySelector('input');
    let url = (input?.value ?? '/').trim() || '/';
    if (!url.startsWith('/')) url = `/${url}`;
    this.frame()?.nativeElement.contentWindow?.postMessage(
      { type: 'pracstack-preview-navigate', session: this.session, url },
      '*',
    );
  }

  private onMessage(event: MessageEvent<unknown>): void {
    const win = this.frame()?.nativeElement.contentWindow;
    // Only our frame (an opaque origin, hence "null"), and this load's session.
    if (!win || event.source !== win || event.origin !== 'null') return;
    const message = parseFrameMessage(event.data, this.session);
    if (!message) return;
    switch (message.type) {
      case 'pracstack-preview-ready': {
        const bundle = this.bundle();
        if (!bundle) return;
        const load: PreviewLoadMessage = {
          type: 'pracstack-preview-load',
          session: this.session,
          format: bundle.format ?? 'module',
          script: bundle.script,
          styles: bundle.styles,
          ...(bundle.vendor ? { vendor: bundle.vendor } : {}),
          api: this.api(),
          path: this.path(),
        };
        // The frame's origin is opaque: "*" is the only target that reaches it. The
        // content is the learner's own build, and only this frame receives it.
        win.postMessage(load, '*');
        this.lastBeat = Date.now();
        this.started = true;
        break;
      }
      case 'pracstack-preview-heartbeat':
      case 'pracstack-preview-started':
        this.lastBeat = Date.now();
        break;
      case 'pracstack-preview-location':
        this.url.set(message.url);
        break;
      case 'pracstack-preview-console':
        this.consoleLine.emit({ level: message.level, text: message.text });
        break;
      case 'pracstack-preview-error':
        this.consoleLine.emit({ level: 'error', text: message.text });
        break;
    }
  }
}
