import { bootstrapApplication } from '@angular/platform-browser';
import { App } from './app/app';
import { appConfig } from './app/app.config';
import { previewProviders } from './pracstack/preview';

// previewProviders is empty except inside the PracStack workspace preview (see src/pracstack/preview.ts).
bootstrapApplication(App, {
  ...appConfig,
  providers: [...appConfig.providers, ...previewProviders],
}).catch((err: unknown) => console.error(err));
