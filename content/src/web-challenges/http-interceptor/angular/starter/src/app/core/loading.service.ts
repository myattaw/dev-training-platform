import { computed, Injectable, signal } from '@angular/core';

/**
 * Counts the HTTP requests in flight (provided). The page shows the global
 * "Loading…" indicator while `active()` is true. Call `begin()` when a request
 * starts and `end()` exactly once when it is over, whatever the outcome.
 */
@Injectable({ providedIn: 'root' })
export class LoadingService {
  private readonly pending = signal(0);
  readonly active = computed(() => this.pending() > 0);

  begin(): void {
    this.pending.update((n) => n + 1);
  }

  end(): void {
    this.pending.update((n) => Math.max(0, n - 1));
  }
}
