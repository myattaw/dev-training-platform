// BEGIN EDITABLE: imports
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { type ApplicationConfig, provideBrowserGlobalErrorListeners } from '@angular/core';
import { authInterceptor } from './core/auth.interceptor';
import { loadingInterceptor } from './core/loading.interceptor';
import { sessionInterceptor } from './core/session.interceptor';
// END EDITABLE: imports

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideHttpClient(
      withInterceptors([
        // BEGIN EDITABLE: interceptors
        // TODO (task "Register the interceptors"): list the three interceptors, in this order:
        // loadingInterceptor, authInterceptor, sessionInterceptor.
        // END EDITABLE: interceptors
      ]),
    ),
  ],
};
