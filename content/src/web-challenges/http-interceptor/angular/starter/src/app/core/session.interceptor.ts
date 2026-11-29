// BEGIN EDITABLE: imports
import { HttpErrorResponse, type HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';
import { AuthService, SESSION_EXPIRED_MESSAGE } from './auth.service';
// END EDITABLE: imports

/** Handles an expired session (401 Unauthorized) for every request, in one place. */
export const sessionInterceptor: HttpInterceptorFn = (req, next) => {
  // BEGIN EDITABLE: session
  // TODO (task "Handle an expired session"): when a response is an HttpErrorResponse with
  // status 401, sign the user out with SESSION_EXPIRED_MESSAGE (AuthService.signOut).
  // Other errors leave the session alone. Either way, the error still reaches the caller.
  return next(req);
  // END EDITABLE: session
};
