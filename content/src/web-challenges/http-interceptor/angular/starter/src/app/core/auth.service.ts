import { computed, Injectable, signal } from '@angular/core';

/** The message the session interceptor shows after a 401 response. */
export const SESSION_EXPIRED_MESSAGE = 'Your session has expired. Please sign in again.';

/**
 * The signed-in user's session (provided). The demo starts signed in with the
 * token `fs-token-1`; every sign-in issues the next token (`fs-token-2`, …).
 */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private issued = 1;
  private readonly currentToken = signal<string | null>('fs-token-1');
  private readonly currentMessage = signal<string | null>(null);

  /** The access token, or null when signed out. */
  readonly token = this.currentToken.asReadonly();
  readonly signedIn = computed(() => this.currentToken() !== null);
  /** Shown on the sign-in panel (e.g. why the user was signed out). */
  readonly message = this.currentMessage.asReadonly();
  readonly userName = 'Alex Morgan';

  signIn(): void {
    this.issued++;
    this.currentToken.set(`fs-token-${this.issued}`);
    this.currentMessage.set(null);
  }

  /** Signs out; `message` is shown on the sign-in panel. */
  signOut(message: string | null = null): void {
    this.currentToken.set(null);
    this.currentMessage.set(message);
  }
}
