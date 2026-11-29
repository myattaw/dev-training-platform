// BEGIN EDITABLE: imports
import type { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { API_PREFIX, PUBLIC_API_PATHS } from './api-config';
import { AuthService } from './auth.service';
// END EDITABLE: imports

/** Adds `Authorization: Bearer <token>` to the requests that need it. */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  // BEGIN EDITABLE: auth
  const token = inject(AuthService).token();
  if (token === null || !needsToken(req.url)) return next(req);
  // Requests are immutable: send a copy with the header added.
  return next(req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }));
  // END EDITABLE: auth
};

/**
 * Whether a request URL gets the token: URLs of the API (starting with
 * API_PREFIX), except the public paths in PUBLIC_API_PATHS. The URL may have a
 * query string (e.g. /api/work-orders?status=Open).
 */
export function needsToken(url: string): boolean {
  // BEGIN EDITABLE: public
  const path = url.split('?')[0] ?? url;
  return path.startsWith(API_PREFIX) && !PUBLIC_API_PATHS.includes(path);
  // END EDITABLE: public
}
