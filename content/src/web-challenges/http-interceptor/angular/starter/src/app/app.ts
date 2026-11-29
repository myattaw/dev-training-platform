import { HttpClient } from '@angular/common/http';
import { Component, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { catchError, map, of } from 'rxjs';
import { AuthService } from './core/auth.service';
import { LoadingService } from './core/loading.service';
import { WorkOrders } from './work-orders/work-orders';

interface Announcement {
  readonly id: number;
  readonly text: string;
}

/**
 * The page (provided): the API status and the service notices (public
 * endpoints), the work orders when signed in (a protected endpoint), the
 * sign-in panel when signed out, and the global "Loading…" indicator.
 */
@Component({
  selector: 'app-root',
  imports: [WorkOrders],
  template: `
    <header>
      <h1>Fleetwise Field Service</h1>
      <p class="muted">
        API status: <span data-testid="api-status">{{ apiStatus() }}</span>
      </p>
      @if (auth.signedIn()) {
        <p>
          Signed in as {{ auth.userName }}
          <button type="button" (click)="auth.signOut()">Sign out</button>
        </p>
      }
      @if (loading.active()) {
        <p role="status" data-testid="loading">Loading…</p>
      }
    </header>

    <section aria-labelledby="notices-heading">
      <h2 id="notices-heading">Service notices</h2>
      <ul aria-label="Service notices">
        @for (notice of notices(); track notice.id) {
          <li>{{ notice.text }}</li>
        }
      </ul>
    </section>

    @if (auth.signedIn()) {
      <app-work-orders />
    } @else {
      <section aria-labelledby="sign-in-heading">
        <h2 id="sign-in-heading">Sign in</h2>
        @if (auth.message(); as message) {
          <p role="alert" class="error">{{ message }}</p>
        }
        <button type="button" class="primary" (click)="auth.signIn()">Sign in</button>
      </section>
    }
  `,
})
export class App {
  private readonly http = inject(HttpClient);
  protected readonly auth = inject(AuthService);
  protected readonly loading = inject(LoadingService);

  protected readonly apiStatus = toSignal(
    this.http.get<{ status: string }>('/api/health').pipe(
      map((health) => health.status),
      catchError(() => of('unavailable')),
    ),
    { initialValue: 'checking…' },
  );

  protected readonly notices = toSignal(
    this.http.get<Announcement[]>('/api/announcements?active=true').pipe(catchError(() => of([]))),
    { initialValue: [] as Announcement[] },
  );
}
