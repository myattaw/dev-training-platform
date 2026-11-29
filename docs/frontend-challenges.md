# Frontend Web Development Challenges (Angular)

Status (2026-11-29): learners **build, preview and run the visible tests in their browsers**
(the real Angular compiler in a Web Worker; see [browser-execution.md](browser-execution.md)), on
every server, with no server compute. Graded submissions run on the server: locally on the Docker
runner described here, on AWS on the prepared Angular runner function (deployed only with
`-c angularGrading=true`). Nothing here created AWS resources.

## What a learner gets

- A real Angular 22.3 project (standalone components, signals, strict templates) with a guided
  task list, protected starter code and editable regions in `.ts` **and** `.html` files
  (`<!-- BEGIN EDITABLE: id -->`), read-only provided code, and configuration they never edit.
- **Build preview**: the project is built by the Angular CLI on the server (AOT, the same build as
  grading) and runs in a sandboxed preview frame next to the editor, with desktop/mobile widths,
  an address bar (router URL), Reload (fresh data), Rebuild, Expand and collapse.
- **Run tests**: a trusted Chromium browser clicks and types through the documented UI; each task
  turns green as soon as its visible tests pass (Not tested / Visible tests passing / Failed /
  Verified / Blocked / Needs retesting, as for backend challenges). **Submit** adds the hidden
  tests; only graded submissions on the server count for progress and XP.
- Console tab (the preview's console output and the last test run's), Output tab (build output),
  build errors on the right line of the right `.ts`/`.html` file.

## Architecture

```
browser ──files──▶ API (validates, rebuilds the project from the trusted template)
                    │
                    └─▶ worker ──tar──▶ app container  (pracstack-web-angular:1, UNTRUSTED input)
                                         ng build (AOT, strict) → static server on 127.0.0.1:8080
                                         + preview.json (one-file bundle)        --network none
                         ──scenarios──▶ browser probe  (pracstack-web-browser:2, TRUSTED)
                                         Chromium, joins the app's network namespace;
                                         mock API answered in the driver (network level)
                         ◀─observations, preview bundle─┘
                    API grades the observations (expected values never leave the API)
```

| Piece                                         | Where                                                                 |
| --------------------------------------------- | --------------------------------------------------------------------- |
| UI tests: actions, observations, grading      | `packages/content-model/src/web-ui.ts`                                |
| Deterministic mock REST API                   | `packages/mock-api/src/index.ts`                                      |
| Angular runner image (build + static server)  | `packages/web-runner/docker/angular/` (pinned workspace and lockfile) |
| Browser probe image (Playwright core)         | `packages/web-runner/docker/browser/`                                 |
| Runner integration (`sendUi`, batches)        | `packages/web-runner/src/docker-web-runner.ts`, `run-tests.ts`        |
| Build error parsing (esbuild format)          | `packages/web-runner/src/diagnostics.ts`                              |
| API: preview mode, per-framework availability | `services/api/src/web/*`                                              |
| Preview frame (sandboxed page + script)       | `apps/web/public/preview/frame.html`, `apps/web/src/preview-frame/`   |
| Preview panel                                 | `apps/web/src/app/features/web-challenges/ui/app-preview.ts`          |
| Editor intelligence                           | `apps/web/src/app/features/web-challenges/editor/angular-*.ts`        |
| Starter scaffold and preview support file     | `content/src/web-challenges/angular-scaffold/`, `angular.ts`, `ui.ts` |

Why this design (alternatives evaluated):

- **Browser-side compilation** (JIT in the learner's browser) would give instant previews at no
  cost, but JIT differs from the AOT build that is graded (template errors appear at run time
  or not at all), needs the Angular compiler and TypeScript shipped to every learner (~4 MB), and
  the grade would still have to come from the server. Rejected as the primary path.
- **Server-side build, browser preview** (chosen): the preview is exactly what is graded, build
  errors come from the real compiler with file and line, and the learner's code only ever runs in
  the learner's own sandboxed frame or in the trusted probe's Chromium. Cost: one on-demand build
  per preview (~8–15 s locally).
- **Grading with TestBed in Node (jsdom)** was rejected for authoritative grading: learner code and
  the test assertions would share one JavaScript realm, so the code could tamper with the
  results. In the chosen design the page is untrusted and the driver is a separate process in a
  separate container, exactly like the backend HTTP probe.

## Security

- **Build**: the project is rebuilt from the trusted template; only editable files/regions come from
  the learner (`enforceRegions`), so `package.json`, `angular.json`, `tsconfig*.json` and `main.ts`
  cannot be changed. No install step and no scripts: the image's pinned `node_modules` is linked
  read-only. The Angular compiler does not execute project code. Container: `--network none`,
  read-only root, non-root, no capabilities, memory/CPU/PID limits, build deadline 180 s.
- **Browser probe**: Chromium runs page code in its renderer; the trusted driver (Playwright) is a
  separate process. A fresh browser context per test (no storage, no cookies), every request to
  another origin aborted, popups closed, dialogs dismissed, action/scenario time limits. The mock
  API answers in the driver, so page code cannot change what is recorded (requests, bodies,
  headers, aborted requests). The probe receives actions and what to observe, never expected
  values; the API grades. Output is size-bounded and sanitized (`parseUiProbeOutput`).
- **Preview frame**: `/preview/frame.html` in `<iframe sandbox="allow-scripts allow-forms">`
  (no `allow-same-origin`), plus a response CSP with `sandbox allow-scripts allow-forms`, so the
  document has an **opaque origin even if opened directly**: no access to PracStack's cookies,
  local storage, Cognito tokens, drafts or API. `connect-src 'none'` (no network: the frame's own
  mock API answers HttpClient calls through `src/pracstack/preview.ts`), `form-action 'none'`,
  `frame-ancestors 'self'`, no popups, no top navigation. Messages are accepted only from the
  frame's window, with origin `null`, the parent's random per-load session id, a known type and
  bounded sizes; console messages are rate-limited. An endless loop stops the frame's heartbeat:
  after 5 s the frame is removed. (An iframe is not a CPU boundary: browsers that run sandboxed
  frames in-process may still freeze the tab; this affects only the learner's own tab.)
- **Grading integrity**: preview results are never graded. Test results come only from the probe,
  through the API. A page that detects the probe can only change what it shows, which is what the
  tests judge; hidden tests use different data (mock collections) so hard-coding fails.
- The app's own CSP is unchanged (`frame-src` falls under `default-src 'self'`). CloudFront needs a
  `/preview/*` behavior with the preview policy (see "Production").

Tests: `packages/web-security/src/index.spec.ts` (preview policy), `packages/mock-api/src/*.spec.ts`,
`packages/web-runner/src/diagnostics.spec.ts`, `content:check-web` (starter fails, reference
passes, mutants caught, with the real images), `e2e/frontend-challenges.e2e.ts` (real build,
preview in the frame, opaque origin and blocked storage, a passing task).

Still to verify on AWS (needs deployment): Chromium inside Lambda's sandbox, network isolation of
the function, cold starts of the larger image, CloudFront headers on `/preview/*`.

## Mock API

`MockApiSpec` per challenge (`frontend.mockApi`): collections with records, `required` and
`unique` fields, `searchFields`, latency, and behaviors (fixed status/body, latency per route or
query, `times`). REST semantics: list with field filters, `q`, `sort`/`order`, `page`/`pageSize`;
GET/POST/PUT/PATCH/DELETE; 400 with `errors`, 404, 409. Tests can replace collections and add
behaviors (errors, slow responses for stale-request tests). A fresh instance per test and per
preview load; no external URLs are ever reachable.

## Production

> Superseded on 2026-11-29 by [browser-execution.md](browser-execution.md): the preview and the
> visible tests run in the browser; the Angular runner below was built as a Lambda function that
> compiles with the browser compiler (not `ng build`, ~18 s per submission), behind
> `-c angularGrading=true`. The original plan, for reference:

1. An Angular runner on Lambda: a container image with Node 22.23, the pinned Angular workspace
   and the Chromium headless shell, running build, static server and the browser probe in one
   invocation (the HTTP backends do the same with their probe), signed batches as today. On
   Lambda the browser probe runs in the handler process (like `probe-lib.mjs`). ~1.5–2 GB image.
2. CloudFront: a `/preview/*` cache behavior with a response headers policy using
   `previewContentSecurityPolicy()` and `X-Frame-Options: SAMEORIGIN` (the default policy sends
   `DENY`, which blocks the frame).
3. `WEB_EXECUTION_FRAMEWORKS` on the API function to include `angular` once the runner exists.

Until then the API reports Angular as not runnable (`executionFrameworks`), the catalog marks it
"browse only", the detail page and workspace say so, and runs are refused with a clear message.

### Costs (estimates; check the AWS pricing pages before deciding)

Lambda x86: $0.0000166667 per GB-second and $0.20 per million requests, with 400,000 GB-seconds and
1 million requests free per month ([AWS Lambda pricing](https://aws.amazon.com/lambda/pricing/)).
ECR: ≈ $0.10 per GB-month.

- Fixed: **≈ $0.20/month** (one ~2 GB image in ECR). No always-on compute, no new database.
- Per run at 4 GB: build ~15 s + browser tests ~10–25 s ≈ 100–160 GB-s ≈ **$0.002–0.003**.
- Expected use (5 users × 1–5 assignments a week × ~20 runs each ≈ 400–2,000 runs a month):
  40,000–320,000 GB-s, **inside the free tier** (shared with the backend runners); without it,
  ≈ $0.70–5.30 a month.
- Preview bundles (~120 KB, ~35 KB gzipped) travel in run results (DynamoDB items expire after a
  day) and through CloudFront: negligible. Cleanup: nothing to clean beyond the existing TTLs.

## Locally

`npm run web-runners:build` builds `pracstack-web-angular:1` and `pracstack-web-browser:2` (the
browser image needs `packages/web-runner/docker/browser/mock-api.mjs`, bundled from
`packages/mock-api` by the build script). `npm start` serves the app with the preview frame and
editor types (`npm run preview-frame:build`).
