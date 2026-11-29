// BEGIN EDITABLE: imports
import { type HttpInterceptorFn, HttpResponse } from '@angular/common/http';
import { inject } from '@angular/core';
import { tap } from 'rxjs';
import { LoadingService } from './loading.service';
// END EDITABLE: imports

/** Drives the global "Loading…" indicator: every request counts while it is in flight. */
export const loadingInterceptor: HttpInterceptorFn = (req, next) => {
  // BEGIN EDITABLE: loading
  const loading = inject(LoadingService);
  loading.begin();
  return next(req).pipe(
    tap((event) => {
      if (event instanceof HttpResponse) loading.end();
    }),
  );
  // END EDITABLE: loading
};
