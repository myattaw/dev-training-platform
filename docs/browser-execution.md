# Browser execution of frontend challenges (Angular)

Angular Web Development Challenges build, run and test **in the learner's
browser**. Editing, building, previewing and running the visible tests use no
server compute and count in no quota. Graded submissions stay on the server
(authoritative), on the local Docker runner today and on an AWS Lambda runner
that is prepared but deployed only when an operator enables it.

## Technology

**Selected: the real Angular compiler (ngtsc) in a Web Worker**, over an
in-memory file system, with the pinned toolchain the server uses:

| Piece                                               | What it is                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| --------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `packages/frontend-runtime/src/angular/compiler.ts` | `AngularProjectCompiler`: `readConfiguration` + `NgtscProgram` from `@angular/compiler-cli` 22.3.0 and TypeScript 6.0.3, AOT with the project's own `tsconfig` (`strictTemplates`), on `MemoryFileSystem` (`setFileSystem`). Emits one CommonJS module per source file (a second `transpileModule` pass), the global styles from `angular.json`, and diagnostics with project-relative file, line and column; template errors point into the `.html` file. Reuses the previous program between builds. |
| `…/angular/worker.ts`                               | The worker: downloads the compiler environment once, compiles on request, tags results with the request's revision.                                                                                                                                                                                                                                                                                                                                                                                    |
| `…/preview/vendor-angular.ts`                       | The framework for the preview: every entry point learner projects may import (`@angular/core`, `common`, `common/http`, `forms`, `forms/signals`, `router`, `rxjs`, …), linked at build time by the Angular linker (no JIT compiler, no `eval`).                                                                                                                                                                                                                                                       |
| `…/preview/modules.ts`                              | The preview's module runner: links the learner's modules and the framework, as one classic script from a `blob:` URL.                                                                                                                                                                                                                                                                                                                                                                                  |
| `…/angular/loop-guard.ts`                           | A transform that adds a check to every loop of the learner's code: a loop that keeps the page from yielding for 3 s throws a clear error instead of freezing the tab.                                                                                                                                                                                                                                                                                                                                  |
| `…/harness/`                                        | The visible-test harness that runs inside the preview frame (Playwright-like locators and actions).                                                                                                                                                                                                                                                                                                                                                                                                    |
| `scripts/build.mjs`                                 | Builds `apps/web/public/runtime/angular-22.3.0/{compiler,environment,vendor}-<hash>.*` and `runtime/manifest.json`; fails if the installed versions differ from the Angular runner's pinned workspace.                                                                                                                                                                                                                                                                                                 |

**Alternatives evaluated**

| Option                                  | Verdict                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| StackBlitz WebContainers                | Real Node and the Angular CLI in the browser, but a **commercial license is required for production use in a for-profit setting**, priced by quote ([webcontainers.io/enterprise](https://webcontainers.io/enterprise), [StackBlitz FAQ](https://developer.stackblitz.com/guides/user-guide/general-faqs)). WebContainers also require cross-origin isolation (COOP/COEP) on the hosting page, which affects Cognito sign-in and third-party links. Not used. |
| TypeScript transpile only + Angular JIT | Fast and small, but no template type checking (strict templates), and JIT needs `eval`/`new Function` in the preview (CSP `unsafe-eval`). It is also not what the server builds. Rejected.                                                                                                                                                                                                                                                                    |
| esbuild-wasm in the browser             | A real bundler, but about 10 MB of WebAssembly for a step that a 60-line module runner does. Not needed.                                                                                                                                                                                                                                                                                                                                                      |
| AWS build per preview                   | Every build would launch compute (cost, quotas, latency). It is the server-heavy fallback the milestone avoids.                                                                                                                                                                                                                                                                                                                                               |
| **ngtsc in a worker (selected)**        | The real Angular compiler with the exact pinned versions: same diagnostics as `ng build`, signals, standalone components, templates, forms, routing, RxJS, multiple files, local imports. No license fees (Angular MIT, TypeScript Apache-2.0, RxJS Apache-2.0, tslib 0BSD), no WebAssembly, no cross-origin isolation, no third-party service.                                                                                                               |

**Remaining differences from `ng build`**: the preview runs Angular in
development mode (clearer runtime errors; `ng build` grades production
mode); component styles go through Angular's own encapsulation, not the
CLI's CSS pipeline (the assignments use plain CSS); only the pinned packages
above exist (an import of anything else is a clear runtime error). Grading
equivalence is checked by the parity check below.

## Downloads and caching

Measured sizes of the runtime files (served by PracStack's own origin,
content-hashed names, `cache-control: public, max-age=31536000, immutable`;
`runtime/manifest.json` revalidates):

| File                                                                         | Raw      | gzip    | brotli  |
| ---------------------------------------------------------------------------- | -------- | ------- | ------- |
| compiler (worker)                                                            | 4.81 MB  | 1.36 MB | 1.06 MB |
| environment (TypeScript libs, Angular/RxJS declarations, package.json files) | 5.15 MB  | 0.88 MB | 0.64 MB |
| vendor (linked framework for the preview)                                    | 1.52 MB  | 0.44 MB | 0.36 MB |
| **Total, once per Angular version**                                          | 11.48 MB | 2.68 MB | 2.06 MB |

The editor's own type file (`/editor/angular-types.json`, 0.47 MB gzip) is
unchanged. The workspace starts the download as soon as an Angular assignment
opens, and the preview shows progress ("Preparing the Angular environment …
MB, once; then cached"). Nothing is downloaded for backend assignments. A
failed download shows the error and the next build retries; versions never
mix, since every file is named by its content hash under a versioned folder.

## Measurements

Shopping Cart, local server (so download time is excluded), headless
browsers, the same machine. "Longest stall" is the longest gap of a 10 ms
timer on the workspace page during the build (main-thread responsiveness).

|                                   | Chromium       | Firefox         | WebKit (Safari's engine) |
| --------------------------------- | -------------- | --------------- | ------------------------ |
| Compiler ready (first start)      | 0.12 s         | 0.20 s          | 0.46 s                   |
| First build                       | 2.1 s          | 4.2 s           | 3.7 s                    |
| Warm rebuild                      | 0.3 s          | 1.0 s           | 0.6 s                    |
| After a reload (files from cache) | 1.8 s          | 4.3 s           | 3.4 s                    |
| 5 visible tests                   | 2.7 s          | 5.1 s           | 3.0 s                    |
| Longest stall, first build / warm | 0.31 s / 26 ms | 1.44 s / 118 ms | 0.49 s / 72 ms           |

- **Memory:** the compiler uses about 100–120 MB of heap after compiling (measured in Node with the same code: 57 MB baseline, 157–174 MB after building two assignments). It lives in the worker, which is terminated when the learner leaves the workspace.
- **Network:** over the internet the first start adds the 2.06 MB brotli download, for example about 1 s at 20 Mbit/s.
- **Firefox stall:** Firefox runs the same-site sandboxed frame in the workspace's process, so starting the application in the preview blocks the page briefly. A separate preview origin would remove this (see Hardening).
- **Browser support:** current Chrome, Edge, Firefox and Safari. The workspace checks for Web Workers, `Blob` URLs, sandboxed frames and streams; when one is missing it says so and offers no in-browser build. It never falls back to a paid server build.

## Preview and test isolation

- The learner's application runs only in `/preview/frame.html`, loaded in `<iframe sandbox="allow-scripts allow-forms">` without `allow-same-origin`. Its response CSP repeats the sandbox, and also sets: `default-src 'none'`; `script-src 'self' blob:`; `connect-src 'none'`; `form-action 'none'`; `frame-ancestors 'self'`. The document has an opaque origin, so it cannot read PracStack's cookies, `localStorage`, tokens or DOM, call the API, or reach any other server. The e2e test checks this: it reads `origin` "null", and finds the parent's document and storage blocked.
- The application gets what a fresh browser profile has, as the server's probe gives each test: no cookies and empty in-memory storage. Without this, Angular's XSRF interceptor read `document.cookie` on every POST, PUT or DELETE, the opaque origin threw, and every saving request failed in the preview. The parity check found this.
- Messages are validated both ways (`apps/web/src/preview-frame/protocol.ts`):
  - the parent's window and origin, a random session per load, and sizes;
  - the framework bundle URL must be PracStack's own `/runtime/…/vendor-<hash>.js`;
  - test results are reduced to their shape (lists of plain values, bounded).
- Visible tests run one per fresh hidden frame, at the test's viewport size, with a fresh mock API. The frame performs actions and reports observations. The **workspace grades** with the same `gradeUiTest` the server uses, and expected values never enter the frame.
- Endless loops: the loop guard stops them inside the frame, and the workspace removes a frame whose heartbeat stops (6 s) or whose test passes its time limit (40 s). An iframe does not bound memory: a page that allocates without limit can exhaust the tab. That is the learner's own tab, and closing the preview releases the memory.
- The compiler worker treats the learner's code as data. It parses and type-checks it and never runs it. A Web Worker on its own is not a sandbox; the security boundary is the sandboxed, opaque-origin frame.

**Hardening (optional, needs approval):** serving the preview from a separate site (for example a second CloudFront distribution on its `*.cloudfront.net` name) would put the frame in its own process in every browser. It adds no fixed cost.

## Practice versus authority

Browser results are **practice feedback**. The learner controls the browser,
and their code runs next to the harness, so they could change what it reports.
Nothing from the browser is recorded: no completion, XP, achievement or best
score. The task panel reads "Visible tests passed" (practice), and only a graded
server submission makes a task "Verified on submission"
(`apps/web/src/app/features/web-challenges/data-access/task-status.ts`).

Submissions go through the existing server path:

- authentication and access;
- size, protected-file and editable-region checks;
- the project rebuilt from the trusted template;
- visible and hidden tests;
- progress and XP.

Hidden tests and reference solutions never reach the browser bundle; the leak check enforces this.

## Execution capabilities (server-decided)

`GET /api/web-challenges/:id` returns `execution`: per framework,
`browserBuild`, `browserTests`, `serverRuns`, `submissions`, `httpClient` and,
when server execution is off, `serverUnavailableReason` (`not-deployed`,
`disabled` or `plan`):

| Where                                    | Angular                                              | Spring Boot / ASP.NET Core / Django   |
| ---------------------------------------- | ---------------------------------------------------- | ------------------------------------- |
| Production today                         | browser build and tests; submissions `not-deployed`  | server runs, submissions, HTTP client |
| Production with `-c angularGrading=true` | browser build and tests; server submissions          | unchanged                             |
| Local development (Docker)               | browser build and tests; server runs and submissions | unchanged                             |

Controls:

- **Kill switch for browser execution:** `WEB_BROWSER_EXECUTION=off`.
- **Premium server execution:** the policy `serverExecutionAccess` (`{ django: 'pro' }` …) makes a framework's server execution need the `premium-server-execution` feature (PRO and ADMIN plans). No framework is premium today. The plan is resolved only on the server, and request fields or headers claiming a plan are ignored (tested).
- **Submission quotas:** graded submissions are limited per UTC day and month (default free 20 per day and 200 per month; pro 100 and 1,000). These come on top of the existing daily run quota, one active run per user and two at once globally. Browser builds are never counted.
- **Locally:** `PRACSTACK_WEB_FRAMEWORKS=aspnetcore,spring-boot,django` makes the local server behave like production.

## Authoritative Angular grading on AWS (deployed 2026-11-29)

`services/runners/src/web-angular.ts` and `docker/web-angular.Dockerfile`: a
fourth web runner function.

1. The signed batch carries UI scenarios (actions and observations only).
2. The runner compiles the project with the same pinned compiler, in a worker thread with a 60 s limit.
3. It serves the application on loopback and runs the shared browser probe in Chromium's headless shell (the learner's JavaScript runs only in the renderer).
4. It returns the observations signed with the run's key; the trusted web worker verifies and grades them.

Like the other web runners, the function has no network route out and no permissions, and its credentials are removed before the runtime starts.

Verified:

- `web-angular.spec.ts` runs it in-process with real Chromium: the reference passes every visible and hidden test, a mutant is caught, and a compile error comes back with file and line.
- `web-angular-image.spec.ts` builds the image and runs it under the Lambda Runtime Interface Emulator, as Lambda would: non-root, read-only filesystem, 3,008 MB. The reference is accepted; a full Shopping Cart submission took **18.1 s** (6.4 s cold compile, 11.7 s for 12 UI tests).
- Not verified: it has never run on AWS itself.

Deployed to production on 2026-11-29. A direct invocation of the live function graded the Shopping Cart reference 10/10 and the starter 0/10 (about 30 s with a cold start). CDK: `angularGrading` (default: on with `webExecution`; `-c angularGrading=false` leaves it out) adds the function (3,008 MB,
300 s, in the runner VPC), lets the worker invoke it, and sets
`WEB_EXECUTION_FRAMEWORKS` on the API. With the flag off, the template has no
new function.

## Costs (us-east-2, current list prices)

Prices: Lambda x86 $0.0000166667 per GB-s, $0.20 per million requests, free
400,000 GB-s and 1 M requests per month
([pricing](https://aws.amazon.com/lambda/pricing/)); CloudFront free 1 TB and
10 M requests per month, permanently, for pay-as-you-go use
([AWS](https://aws.amazon.com/free/networking/)); ECR $0.10 per GB-month.

**Assumptions:**

- each assignment: 10–30 builds and test runs in the browser (no server compute) and 3 graded submissions (retries included);
- each submission: up to 90 GB-s on the runner (3 GB × 30 s with a cold start) plus about 13 GB-s on the web worker;
- about 300 API calls (draft autosaves, polling), about 300 DynamoDB requests and well under 1 MB of logs.

These are **estimates**. Only the runtime file sizes and the 18 s image run were measured.

| Scenario (per month ≈ 4.3 weeks) | Assignments | Submissions | Lambda GB-s | Browser downloads | Incremental cost, browser only | With `angularGrading`     |
| -------------------------------- | ----------- | ----------- | ----------- | ----------------- | ------------------------------ | ------------------------- |
| A: 1 user, 1 per week            | 4           | 13          | 1,340       | ~2 MB             | **$0.00**                      | **≈ $0.07** (ECR storage) |
| B: 1 user, 5 per week            | 22          | 65          | 6,700       | ~2 MB             | **$0.00**                      | **≈ $0.08**               |
| C: 5 users, 1 each per week      | 22          | 65          | 6,700       | ~11 MB            | **$0.00**                      | **≈ $0.08**               |
| D: 5 users, 5 each per week      | 108         | 325         | 33,500      | ~11 MB            | **≈ $0.01**                    | **≈ $0.12**               |

- Lambda stays inside the free tier in every scenario. Without the free tier, scenario D would add about $0.56 for runner and worker time.
- API Gateway, DynamoDB and logs add cents at most (for example D: about 32,000 API requests ≈ $0.03, DynamoDB ≈ $0.02).
- Runtime downloads use a sliver of CloudFront's free 1 TB.
- **Fixed costs:** none for browser execution. The Angular runner's image costs about $0.07 per month in ECR (about 0.7 GB compressed), whether or not anyone uses it.
- **Licensing:** none.
- The target of under $5 per month is met with a wide margin. Existing budget alerts and the runner kill switch are unchanged; AWS Budgets is not instantaneous, so the application quotas above are the real limit.

## Deployment (needs approval)

1. Review the CDK diff:
   ```
   cd infra
   npx cdk diff PracStack-production -c stage=production … (the usual context, see docs/production.md)
   ```
   Expected changes:
   - the `/preview/*` behavior with its `PreviewHeaders` policy (no cost);
   - updated web assets (`runtime/`, `preview/`, the app);
   - updated API, worker and web runner code.
2. Deploy as usual. Angular then builds, previews and tests in the browser on production. Submissions say grading is not available on this server yet.
3. Optional, for graded Angular submissions: add `-c angularGrading=true` (one more image and function; costs above).

**Smoke test after deploying**

- `https://pracstack.com/preview/frame.html`: `x-frame-options: SAMEORIGIN` and a CSP starting with `sandbox allow-scripts allow-forms` (not `DENY`).
- `/runtime/manifest.json` is served; the files it names are served with `immutable`.
- Open **Build a Shopping Cart → Angular**:
  - no red squiggles in `cart.ts` (imports of unopened files resolve);
  - the banner says it builds in the browser;
  - **Build preview** shows "Preparing the Angular environment", then the application;
  - **Run tests** shows "Visible tests in your browser";
  - **Submit** explains that grading is unavailable (or, with `angularGrading`, grades the code).
- Edit a template to reference a missing member: the Output shows `ERROR src/app/cart/cart.html:<line>:<col> TS2339 …`.
- A backend assignment still runs on the server and offers the HTTP client.

## Parity with the server (measured 2026-11-29)

`check-parity.ts` over all 10 Angular challenges compared 871 test runs:

- every variant compared: starters, references, and 53 deliberately wrong mutants;
- every test kind: visible, task and hidden.

The result:

- All 10 starters compile in the browser; all 10 references pass every test both in the browser harness and with the server's probe; every mutant is caught by both.
- One known difference remains: the visible test "shows-loading" of Product Catalog passes in the browser and fails on the probe for 2 mutants, which turn their loading state off at different moments. That observation depends on timing; the references agree, and both mutants are caught by hidden tests either way. Browser results are practice; the server decides.

The check also found and fixed two real problems:

- requests that save data (POST, PUT, DELETE) failed in the preview, because of cookie access in the opaque origin;
- `press('Backspace')` did not edit the field, as a real key press does.

## Verification tools

| Command                                                                                   | What it checks                                                                                                                                                                                                                                                                                                |
| ----------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npx tsx packages/frontend-runtime/scripts/check-parity.ts`                               | Compiles every Angular challenge's starter, reference and mutants with the browser compiler, then runs every UI test both in the browser harness (real preview frame) and with the server's Playwright probe. It fails on any disagreement, a failing reference or an uncaught mutant. Needs `npm run build`. |
| `npm test -w @pracstack/frontend-runtime`                                                 | Compiler (real ngtsc), harness, module runner, loop guard.                                                                                                                                                                                                                                                    |
| `npx vitest run src/web-angular.spec.ts src/web-angular-image.spec.ts` (services/runners) | The Angular runner in-process, and its image under the Lambda emulator (Docker).                                                                                                                                                                                                                              |
| `e2e/frontend-challenges.e2e.ts`                                                          | Editor resolution and IntelliSense, browser build, preview, isolation, browser tests, task states, compiler errors, drafts; a Docker-backed submission.                                                                                                                                                       |
