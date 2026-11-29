/**
 * The pinned Angular framework for browser-built previews (bundled by
 * scripts/build.mjs into /runtime/angular-<version>/vendor-<hash>.js, with the
 * Angular linker applied so no JIT compiler is needed). Every entry point a
 * learner project may import, registered by its import specifier for the
 * preview's module runner (modules.ts).
 */
import * as tslib from 'tslib';
import * as rxjs from 'rxjs';
import * as rxjsOperators from 'rxjs/operators';
import * as core from '@angular/core';
import * as coreRxjsInterop from '@angular/core/rxjs-interop';
import * as common from '@angular/common';
import * as commonHttp from '@angular/common/http';
import * as commonTesting from '@angular/common/testing';
import * as forms from '@angular/forms';
import * as formsSignals from '@angular/forms/signals';
import * as router from '@angular/router';
import * as platformBrowser from '@angular/platform-browser';

(globalThis as { __pracstackVendor?: unknown }).__pracstackVendor = Object.freeze({
  tslib,
  rxjs,
  'rxjs/operators': rxjsOperators,
  '@angular/core': core,
  '@angular/core/rxjs-interop': coreRxjsInterop,
  '@angular/common': common,
  '@angular/common/http': commonHttp,
  '@angular/common/testing': commonTesting,
  '@angular/forms': forms,
  '@angular/forms/signals': formsSignals,
  '@angular/router': router,
  '@angular/platform-browser': platformBrowser,
});
