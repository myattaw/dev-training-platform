import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  inject,
  input,
  signal,
} from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { Icon, type IconName } from '../../../shared/ui/icon/icon';

interface NavItem {
  /** Short sidebar label; page headings keep their full names. */
  readonly label: string;
  readonly link: string;
  readonly icon: IconName;
  readonly exact: boolean;
}

interface NavGroup {
  /** Visible group heading; the first group has none. */
  readonly heading?: string;
  readonly items: readonly NavItem[];
}

/**
 * Primary navigation. Only areas that actually work are listed; planned
 * features appear inside the pages they belong to, marked Coming soon.
 * Each area appears once: practice in Practice, goal-oriented preparation
 * (a certification, a company, a job role) in Career Preparation.
 *
 * Items stay active on every page below their link (`exact: false`): a skill,
 * a challenge, a company, a job preparation plan.
 */
export const NAV_GROUPS: readonly NavGroup[] = [
  { items: [{ label: 'Dashboard', link: '/', icon: 'dashboard', exact: true }] },
  {
    heading: 'Practice',
    items: [
      { label: 'Skill Mastery', link: '/skills', icon: 'target', exact: false },
      { label: 'Coding Challenges', link: '/challenges', icon: 'code', exact: false },
      { label: 'Web Challenges', link: '/web-challenges', icon: 'browser', exact: false },
      { label: 'Enterprise Scenarios', link: '/scenarios', icon: 'workflow', exact: false },
    ],
  },
  {
    heading: 'Career Preparation',
    items: [
      { label: 'Certifications', link: '/certifications', icon: 'award', exact: false },
      { label: 'Company Prep', link: '/companies', icon: 'building', exact: false },
      { label: 'Job Role Prep', link: '/roles', icon: 'briefcase', exact: false },
    ],
  },
  {
    heading: 'My Account',
    items: [
      { label: 'My Progress', link: '/progress', icon: 'chart', exact: false },
      { label: 'Account Settings', link: '/account', icon: 'settings', exact: false },
    ],
  },
];

/**
 * The side navigation: full width with labels, or (`collapsed`, wide screens
 * only) a rail of icons whose names show in tooltips on hover and keyboard
 * focus. The names stay in the links either way, for screen readers.
 */
@Component({
  selector: 'app-side-nav',
  imports: [RouterLink, RouterLinkActive, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[class.collapsed]': 'collapsed()',
    '[class.tooltips-dismissed]': 'tooltipsDismissed()',
    // Wherever focus is: a tooltip shows on hover too, while focus is elsewhere.
    '(document:keydown.escape)': 'dismissTooltips()',
    '(focusin)': 'tooltipsDismissed.set(false)',
    '(pointerover)': 'onPointerOver($event)',
  },
  template: `
    <nav aria-label="Primary">
      @for (group of groups; track $index) {
        <div class="group">
          @if (group.heading) {
            <h2 class="group-heading" [id]="'nav-group-' + $index">{{ group.heading }}</h2>
          }
          <ul [attr.aria-labelledby]="group.heading ? 'nav-group-' + $index : null">
            @for (item of group.items; track item.link) {
              <li>
                <a
                  [routerLink]="item.link"
                  routerLinkActive="active"
                  ariaCurrentWhenActive="page"
                  [routerLinkActiveOptions]="{ exact: item.exact }"
                >
                  <app-icon [name]="item.icon" [size]="16" />
                  <span class="label">{{ item.label }}</span>
                  @if (collapsed()) {
                    <!-- The visible name in the rail; the label above is the accessible one. -->
                    <span class="tooltip" aria-hidden="true">{{ item.label }}</span>
                  }
                </a>
              </li>
            }
          </ul>
        </div>
      }
    </nav>
  `,
  styles: `
    :host {
      --nav-row-height: 36px;
      --nav-padding-x: var(--space-4);
      display: block;
      width: var(--nav-width);
      border-right: 1px solid var(--color-border);
      background: var(--color-surface);
      overflow-x: hidden;
      overflow-y: auto;
    }
    /* The rail's tooltips reach past its edge. (Ten rows fit any supported height.) */
    :host(.collapsed) {
      width: var(--nav-rail-width);
      overflow: visible;
    }
    nav {
      padding: var(--space-2) 0;
    }
    .group + .group {
      margin-top: var(--space-2);
      padding-top: var(--space-2);
      border-top: 1px solid var(--color-border);
    }
    :host(.collapsed) .group + .group {
      margin-inline: var(--space-2);
    }
    .group-heading {
      margin: var(--space-1) 0;
      padding: 0 var(--nav-padding-x);
      color: var(--color-text-secondary);
      font-size: var(--font-size-xs);
      font-weight: var(--font-weight-semibold);
      letter-spacing: 0.04em;
      line-height: 20px;
      text-transform: uppercase;
    }
    ul {
      margin: 0;
      padding: 0;
      list-style: none;
    }
    a {
      position: relative;
      display: flex;
      align-items: center;
      gap: var(--space-3);
      height: var(--nav-row-height);
      padding: 0 var(--nav-padding-x);
      color: var(--color-text-secondary);
      font-size: var(--font-size-base);
      line-height: 20px;
      white-space: nowrap;
    }
    app-icon {
      flex: none;
    }
    .label {
      min-width: 0;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    a:hover {
      color: var(--color-text);
      background: var(--color-surface-hover);
      text-decoration: none;
    }
    a.active {
      color: var(--color-primary);
      background: var(--color-primary-subtle);
      font-weight: var(--font-weight-semibold);
    }
    a.active::before {
      content: '';
      position: absolute;
      inset: 0 auto 0 0;
      width: 3px;
      background: var(--color-primary);
    }
    a:focus-visible {
      outline: 2px solid var(--color-focus-ring);
      outline-offset: -2px;
    }

    /* Rail: icons only, centered; the names are visually hidden but still read. */
    :host(.collapsed) .group-heading,
    :host(.collapsed) .label {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip-path: inset(50%);
      white-space: nowrap;
    }
    :host(.collapsed) a {
      justify-content: center;
      padding: 0;
    }
    .tooltip {
      position: absolute;
      top: 50%;
      left: calc(100% + var(--space-2));
      z-index: var(--z-nav-overlay);
      padding: var(--space-1) var(--space-2);
      border-radius: var(--radius-sm);
      background: var(--color-text);
      color: var(--color-surface);
      font-size: var(--font-size-sm);
      font-weight: var(--font-weight-normal);
      pointer-events: none;
      transform: translateY(-50%);
      visibility: hidden;
    }
    a:hover .tooltip,
    a:focus-visible .tooltip {
      visibility: visible;
    }
    /* Escape hides a tooltip until the pointer or focus moves on (WCAG 1.4.13). */
    :host(.tooltips-dismissed) a:is(:hover, :focus-visible) .tooltip {
      visibility: hidden;
    }
  `,
})
export class SideNav {
  /** The icon rail (wide screens, navigation collapsed). */
  readonly collapsed = input(false);

  protected readonly groups = NAV_GROUPS;
  protected readonly tooltipsDismissed = signal(false);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private lastPointerLink: Element | null = null;

  focusFirstLink(): void {
    this.host.nativeElement.querySelector<HTMLElement>('a')?.focus();
  }

  protected dismissTooltips(): void {
    if (this.collapsed()) this.tooltipsDismissed.set(true);
  }

  /** A tooltip dismissed with Escape comes back once the pointer reaches another item. */
  protected onPointerOver(event: PointerEvent): void {
    const link = (event.target as Element).closest('a');
    if (link !== this.lastPointerLink) {
      this.lastPointerLink = link;
      this.tooltipsDismissed.set(false);
    }
  }
}
