// BEGIN EDITABLE: imports
import { HttpErrorResponse, type HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';
import { AuthService, SESSION_EXPIRED_MESSAGE } from './auth.service';
// END EDITABLE: imports

/** Handles an expired session (401 Unauthorized) for every request, in one place. */
export const sessionInterceptor: HttpInterceptorFn = (req, next) => {
  // BEGIN EDITABLE: session
  const auth = inject(AuthService);
  return next(req).pipe(
    catchError((error: unknown) => {
      if (error instanceof HttpErrorResponse && error.status === 401) {
        auth.signOut(SESSION_EXPIRED_MESSAGE);
      }
      // Rethrow: the component that made the request still sees the error.
      return throwError(() => error);
    }),
  );
  // END EDITABLE: session
};
