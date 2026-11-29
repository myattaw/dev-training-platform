/*
 * PracStack preview support (provided by PracStack; you do not need to change
 * or understand this file to complete the assignment).
 *
 * In the workspace preview, your application runs in a sandboxed frame with no
 * network access and a fixed address. There, the providers below answer
 * HttpClient requests from the challenge's mock API (the same data and delays
 * the tests use) and keep the router's URL in memory (the preview's address
 * bar shows it). Anywhere else (the automated tests, a real deployment)
 * `previewProviders` is empty: your application uses the real HttpClient
 * backend and the browser's address.
 */
import {
  HttpBackend,
  type HttpEvent,
  HttpErrorResponse,
  HttpEventType,
  HttpHeaders,
  type HttpRequest,
  HttpResponse,
} from '@angular/common/http';
import { Location } from '@angular/common';
import { provideLocationMocks } from '@angular/common/testing';
import {
  type EnvironmentProviders,
  inject,
  Injectable,
  provideAppInitializer,
  type Provider,
} from '@angular/core';
import { NavigationEnd, Router } from '@angular/router';
import { Observable } from 'rxjs';

interface PreviewApi {
  handles(url: string): boolean;
  handle(request: {
    method: string;
    url: string;
    body?: string | null;
    headers?: Record<string, string>;
  }): {
    status: number;
    body?: unknown;
    latencyMs: number;
    record: number;
  };
  markAborted(record: number): void;
  markDelivered(record: number, status: number): void;
}

/** Set by the preview frame before the application starts. */
interface PreviewHost {
  readonly api: PreviewApi;
  /** The page to open first. */
  readonly initialPath: string;
  /** Reports the current URL to the preview's address bar. */
  location(url: string): void;
  /** Registers what to do when the address bar asks to open a URL. */
  onNavigate(listener: (url: string) => void): void;
}

const host = (globalThis as { __pracstackPreview?: PreviewHost }).__pracstackPreview;
/** Only in the sandboxed preview frame (an opaque origin). */
const inPreview = host !== undefined && globalThis.origin === 'null';

const STATUS_TEXT: Readonly<Record<number, string>> = {
  200: 'OK',
  201: 'Created',
  204: 'No Content',
  400: 'Bad Request',
  404: 'Not Found',
  409: 'Conflict',
  500: 'Internal Server Error',
  503: 'Service Unavailable',
};

@Injectable()
class PreviewBackend implements HttpBackend {
  handle(req: HttpRequest<unknown>): Observable<HttpEvent<unknown>> {
    return new Observable<HttpEvent<unknown>>((observer) => {
      const api = (host as PreviewHost).api;
      const url = req.urlWithParams;
      if (!api.handles(url)) {
        observer.error(
          new HttpErrorResponse({
            status: 0,
            statusText: 'Blocked',
            url,
            error: 'The preview only reaches the mock API.',
          }),
        );
        return undefined;
      }
      const body = req.serializeBody();
      const res = api.handle({
        method: req.method,
        url,
        body: typeof body === 'string' ? body : null,
        headers: Object.fromEntries(req.headers.keys().map((k) => [k, req.headers.get(k) ?? ''])),
      });
      observer.next({ type: HttpEventType.Sent });
      let done = false;
      const timer = setTimeout(() => {
        done = true;
        api.markDelivered(res.record, res.status);
        const statusText = STATUS_TEXT[res.status] ?? '';
        const headers = new HttpHeaders({ 'content-type': 'application/json' });
        const value =
          req.responseType === 'text' ? JSON.stringify(res.body ?? '') : (res.body ?? null);
        if (res.status >= 200 && res.status < 300) {
          observer.next(
            new HttpResponse({ body: value, status: res.status, statusText, headers, url }),
          );
          observer.complete();
        } else {
          observer.error(
            new HttpErrorResponse({
              error: res.body ?? null,
              status: res.status,
              statusText,
              headers,
              url,
            }),
          );
        }
      }, res.latencyMs);
      return () => {
        clearTimeout(timer);
        if (!done) api.markAborted(res.record);
      };
    });
  }
}

function connectAddressBar(): void {
  const preview = host as PreviewHost;
  inject(Location).replaceState(preview.initialPath);
  const router = inject(Router);
  router.events.subscribe((e) => {
    if (e instanceof NavigationEnd) preview.location(e.urlAfterRedirects);
  });
  preview.onNavigate((url) => void router.navigateByUrl(url));
}

export const previewProviders: (Provider | EnvironmentProviders)[] = inPreview
  ? [
      { provide: HttpBackend, useClass: PreviewBackend },
      provideLocationMocks(),
      provideAppInitializer(connectAddressBar),
    ]
  : [];
