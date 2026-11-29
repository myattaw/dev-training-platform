// BEGIN EDITABLE: imports
import type { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { finalize } from 'rxjs';
import { LoadingService } from './loading.service';
// END EDITABLE: imports

/** Drives the global "Loading…" indicator: every request counts while it is in flight. */
export const loadingInterceptor: HttpInterceptorFn = (req, next) => {
  // BEGIN EDITABLE: loading
  // TODO (task "Show a global loading indicator"): call LoadingService.begin() when the
  // request starts and end() once it is over: on success, on error and on cancellation.
  return next(req);
  // END EDITABLE: loading
};
