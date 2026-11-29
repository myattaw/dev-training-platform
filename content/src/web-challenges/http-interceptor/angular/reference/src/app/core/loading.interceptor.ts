// BEGIN EDITABLE: imports
import type { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { finalize } from 'rxjs';
import { LoadingService } from './loading.service';
// END EDITABLE: imports

/** Drives the global "Loading…" indicator: every request counts while it is in flight. */
export const loadingInterceptor: HttpInterceptorFn = (req, next) => {
  // BEGIN EDITABLE: loading
  const loading = inject(LoadingService);
  loading.begin();
  // finalize runs once on completion, error or unsubscription.
  return next(req).pipe(finalize(() => loading.end()));
  // END EDITABLE: loading
};
