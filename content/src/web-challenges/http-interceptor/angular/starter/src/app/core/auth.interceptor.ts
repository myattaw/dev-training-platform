// BEGIN EDITABLE: imports
import type { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { API_PREFIX, PUBLIC_API_PATHS } from './api-config';
import { AuthService } from './auth.service';
// END EDITABLE: imports

/** Adds `Authorization: Bearer <token>` to the requests that need it. */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  // BEGIN EDITABLE: auth
  // TODO (task "Add the access token"): when the user has a token (AuthService.token())
  // and needsToken(req.url) is true, pass on a clone of the request with the header
  // Authorization: Bearer <token>. Otherwise pass the request on unchanged.
  return next(req);
  // END EDITABLE: auth
};

/**
 * Whether a request URL gets the token: URLs of the API (starting with
 * API_PREFIX), except the public paths in PUBLIC_API_PATHS. The URL may have a
 * query string (e.g. /api/work-orders?status=Open).
 */
export function needsToken(url: string): boolean {
  // BEGIN EDITABLE: public
  // TODO (task "Keep public endpoints public")
  return false;
  // END EDITABLE: public
}
