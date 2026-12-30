import { computed, inject, Injectable, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router } from '@angular/router';

export interface PlanRef {
  readonly id: string;
  readonly title: string;
}

const KEY = 'pracstack:study-plan-return';
const PLAN_URL = /^\/roles\/plans\/([^/?#]+)/;
/** Where a plan's activities open. Going anywhere else ends the trip from the plan. */
const ACTIVITY_URL =
  /^\/(skills|challenges|web-challenges|scenarios|certifications|companies)(?=[/?#]|$)/;

/**
 * The way back to a saved study plan. Opening a plan remembers it for this tab;
 * while the learner works on activities from there, the header links back to it.
 */
@Injectable({ providedIn: 'root' })
export class StudyPlanReturn {
  private readonly router = inject(Router);
  private readonly plan = signal<PlanRef | undefined>(read());
  private readonly onActivity = signal(ACTIVITY_URL.test(this.router.url));

  /** The plan to link back to, or undefined when there is no trip in progress. */
  readonly target = computed(() => (this.onActivity() ? this.plan() : undefined));

  constructor() {
    this.router.events.pipe(takeUntilDestroyed()).subscribe((event) => {
      if (!(event instanceof NavigationEnd)) return;
      const url = event.urlAfterRedirects;
      this.onActivity.set(ACTIVITY_URL.test(url));
      if (!this.onActivity() && PLAN_URL.exec(url)?.[1] !== this.plan()?.id) this.clear();
    });
  }

  /** Called by the plan page once its plan is on screen. */
  remember(plan: PlanRef): void {
    this.plan.set(plan);
    try {
      sessionStorage.setItem(KEY, JSON.stringify(plan));
    } catch {
      /* storage disabled: the link still works until a reload */
    }
  }

  clear(): void {
    this.plan.set(undefined);
    try {
      sessionStorage.removeItem(KEY);
    } catch {
      /* storage disabled */
    }
  }
}

function read(): PlanRef | undefined {
  try {
    const value = JSON.parse(sessionStorage.getItem(KEY) ?? 'null') as Partial<PlanRef> | null;
    return typeof value?.id === 'string' && typeof value.title === 'string'
      ? { id: value.id, title: value.title }
      : undefined;
  } catch {
    return undefined;
  }
}
