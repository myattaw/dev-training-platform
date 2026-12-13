# Web Development Challenges

Real application projects in a framework, built and run in a sandbox and graded with real HTTP
requests. Distinct from algorithm [Coding Challenges](content.md). Security: see
[execution-security.md](execution-security.md); costs: [execution-costs.md](execution-costs.md).

## What a learner does

1. Browse `/web-challenges` (filter by framework, difficulty, category, status; search).
2. Open a challenge: scenario, HTTP contract, objectives, per-framework status, history.
3. Pick a framework and open the workspace (`/web-challenges/<id>/<framework>/workspace`), a
   guided assignment ([guided-assignments.md](guided-assignments.md)):
   - **Tasks** tab: the checklist; each task opens its file and editable region, lists what counts
     as done, and has three hints shown one at a time (the third is not offered in timed sessions).
     A task shows as verified only when the tests that check it passed.
   - **Files** tab: assignment files (with their TODO count), provided read-only code and project
     configuration (locked), edited files and files with build errors; filter by all files,
     assignment files or files with TODOs.
   - Monaco editor with tabs (one model per file; cursor, scroll and undo kept per file). Only the
     highlighted editable regions can change; provided code is shaded and refuses edits with a
     message, and the server enforces the same rules ([web-ide.md](web-ide.md)).
   - Editor help in the browser (no server, no cost): framework and project suggestions with
     automatic imports, members after a dot from a catalog generated from the runner's real class
     path (Java), parameter hints, hover documentation, quick fixes, go to definition (F12) in the
     project, Next/Previous TODO (Alt+] / Alt+[), checks while typing. Static analysis, not a
     language server: see [web-ide.md](web-ide.md) for what it does and does not know.
   - **Reference** tab: the framework APIs, HTTP status codes and provided project code the
     assignment needs, searchable, with generic examples and links to official documentation.
   - the **HTTP client** takes a list of up to 20 requests; **Send requests** builds the project,
     starts a fresh application, sends them in order (state carries over between them), shows
     every response and stops the application (one run; not graded, never an attempt),
   - **Run tests** runs the visible tests (not recorded),
   - **Submit** runs visible and hidden tests; an accepted submission marks the framework solved,
   - compiler errors link to file and line; application output in the Output tab.
4. Drafts save automatically (this browser, and the account when signed in), per challenge and
   framework. When an assignment is updated, a draft's editable regions move into the new version
   by region id; a draft that cannot be matched is offered read-only to copy from, never applied or
   discarded silently.
5. Timed mode (30–120 min) uses a server deadline: reloading never resets it; submissions the server
   accepts before the deadline count even if grading finishes after it; later ones are refused.

Saving or building never means solved: only an accepted submission does.

## Frameworks and runtimes

| Framework             | Runner image                  | Runtime                                   | Build                                                            | Database                     |
| --------------------- | ----------------------------- | ----------------------------------------- | ---------------------------------------------------------------- | ---------------------------- |
| ASP.NET Core          | `pracstack-web-aspnetcore:1`  | .NET SDK 10.0.404                         | `dotnet build` (no NuGet)                                        | in-memory                    |
| Spring Boot           | `pracstack-web-spring-boot:1` | Temurin 21, Spring Boot 4.1.3             | `javac` on a fixed class path (`core`, `jpa`, `security` sets)   | in-memory or H2 (`jpa` set)  |
| Django REST Framework | `pracstack-web-django:1`      | Python 3.14.10, Django 5.2.19, DRF 3.16.1 | syntax check, `migrate`, fixtures                                | SQLite, fresh file per run   |
| Angular (frontend)    | `pracstack-web-angular:1`     | Node.js 22.23, Angular 22.3, TS 6.0.3     | Angular CLI production build (AOT, strict templates), no install | mock REST API (in the probe) |

The database is always named plainly in the UI. SQLite and H2 are not PostgreSQL or SQL Server.

Frontend challenges (`stack: 'frontend'`) are tested by a trusted browser (`pracstack-web-browser:2`) and
shown in a sandboxed preview: see [frontend-challenges.md](frontend-challenges.md). The catalog has
All / Frontend / Backend / Full-stack tabs; full-stack is designed but not runnable
([full-stack-challenges.md](full-stack-challenges.md)). On AWS, Angular is browse-only until its runner
is deployed, and the UI says so.

## Content model

`packages/content-model/src/web-challenge.ts`. A canonical challenge (`WebChallengeSource`) has one
business problem, one HTTP contract (`endpoints`), visible and hidden tests, and one implementation
per framework (`status: 'available' | 'coming-soon'`). A challenge with three verified
implementations is **one** challenge.

Files have an access: `editable` (the learner completes it, only inside its editable regions when
it has markers), `read-only` (provided code) or `configuration` (build, settings, bootstrap). Each
available implementation has a `guide` (tasks, hints, references) and the challenge a `learning`
design. See [guided-assignments.md](guided-assignments.md).

Files on disk, next to `challenge.ts`:

```
content/src/web-challenges/<id>/
  challenge.ts                         metadata, instructions, endpoints, tests, implementations
  <framework>/starter/**               the whole starter project (read-only unless listed editable)
  <framework>/reference/**             solved versions of the editable files only
  <framework>/mutants/<name>/**        plausible wrong versions the hidden tests must catch
```

Public: catalog summaries (manifest). Served by the API after access checks: details, starter
projects, visible tests, hidden-test categories. Private (never served): hidden tests, references.

### Tests

A test is a sequence of requests (`http.get/post/...` in `content/src/web-challenges/helpers.ts`)
with expectations: status (one or several), JSON assertions (`equals`, `exists`, `type`,
`contains`, `notContains` on dot paths; order-insensitive, keys case-insensitive) and header
patterns. `capture` reads a value (e.g. a created id) for `{{name}}` in later requests of the same
test. Tests run in order against one application instance per run, so they must not rely on
absolute counts other tests change.

### Checks

```bash
npm run web-runners:build                                   # once
npm run content:check-web -- employee-rest-api              # starters fail, references pass, mutants caught
npm run content:check-web -- employee-rest-api django       # one framework
```

`content/src/checks/web-references.spec.ts` runs the same check for every challenge in CI-like runs
(Docker required; `PRACSTACK_SKIP_DOCKER_TESTS=1` skips). The structural rules are in
`packages/content-model/src/web-validate.ts` and run in `npm run content:build`.

### Adding a framework implementation to a challenge

1. Write the starter project under `<framework>/starter/` so it builds and starts in the runner (see
   `packages/web-runner/docker/<framework>/run.sh`), with TODOs in the editable files.
2. Put the solved editable files under `<framework>/reference/`, and at least two mutants.
3. Add the implementation in `challenge.ts` (`editable`, `entryFile`, runtime text, database; for
   Spring Boot `spring: { mainClass, librarySet }`).
4. Run the check until every line passes.

### Adding a framework runner

Add `packages/web-runner/docker/<framework>/` (Dockerfile + `run.sh` that unpacks the tar from stdin
into `/tmp/app`, prints `<marker>building`, builds, prints `<marker>build-failed` or
`<marker>build-ok` and `<marker>starting`, then `exec`s the app on 127.0.0.1:8080), add the image to
`WEB_RUNNER_IMAGES` and limits to `DEFAULT_WEB_LIMITS`, teach `parseDiagnostics` its compiler
format, and allow it in `web-validate.ts`.

## Enterprise incident challenges

Twenty-one challenges reproduce production problems in real Spring Boot (Hibernate with the `jpa` library set,
H2) and the Django ORM (SQLite), graded by real HTTP requests:

| Challenge                        | Frameworks          | Problem                                                                                                                              |
| -------------------------------- | ------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| `fix-n-plus-one-queries`         | Spring Boot, Django | N+1 queries on to-one and to-many associations                                                                                       |
| `paginate-with-fetch-joins`      | Spring Boot         | Paging with collection fetches (`MultipleBagFetchException`; Hibernate 7.4 pages fetch joins in SQL, older versions paged in memory) |
| `lazy-loading-after-transaction` | Spring Boot         | `LazyInitializationException` with open-in-view off                                                                                  |
| `bulk-import-performance`        | Spring Boot, Django | IDENTITY ids disable JDBC batching; `bulk_create`                                                                                    |
| `lost-update-optimistic-locking` | Spring Boot, Django | ETag / `If-Match`, 428 and 412, `@Version`, conditional updates                                                                      |
| `transactional-pitfalls`         | Spring Boot         | Self-invocation, checked exceptions, `REQUIRES_NEW`, rollback-only                                                                   |
| `send-email-after-commit`        | Spring Boot, Django | Transactional outbox and relay                                                                                                       |
| `idempotent-payments`            | Spring Boot, Django | `Idempotency-Key`, stored and replayed outcomes, 422 on a different body                                                             |
| `connection-pool-exhaustion`     | Spring Boot, Django | A slow gateway call inside a transaction                                                                                             |
| `deadlock-in-transfers`          | Spring Boot         | Lock ordering; a real H2 deadlock forced by a barrier                                                                                |
| `money-and-time-bugs`            | Spring Boot, Django | Decimal money and rounding; a scheduler across DST changes                                                                           |
| `idor-order-access`              | Spring Boot, Django | Object-level authorization: owner-scoped queries, 404 for other users' objects, nested routes                                        |
| `mass-assignment`                | Spring Boot, Django | Request DTOs and serializer fields; privileged fields ignored; partial PATCH                                                         |
| `sql-injection-search`           | Spring Boot, Django | Bind parameters, sort allow-lists, escaped LIKE wildcards (JdbcTemplate, cursor.execute)                                             |
| `jwt-validation`                 | Spring Boot, Django | HS256 verification by hand: pinned algorithm, constant-time compare, exp/nbf/iss/aud, RFC 6750 challenge                             |
| `missing-timeouts`               | Spring Boot, Django | Connect and response timeouts against a real hanging localhost server; time budget and fallback                                      |
| `retry-storm-circuit-breaker`    | Spring Boot, Django | Retryable failures only, backoff with jitter (recorded on a fake clock), circuit breaker with one half-open trial                    |
| `stale-cache-invalidation`       | Spring Boot, Django | Cache keys and eviction after commit (graded with X-Simulate-Concurrent-Reader)                                                      |
| `cache-stampede`                 | Spring Boot, Django | Per-key single flight under an in-process load test; failures not cached                                                             |
| `zero-downtime-column-rename`    | Spring Boot, Django | Expand, batched idempotent backfill, contract, while a simulated old release runs                                                    |
| `trace-with-correlation-ids`     | Spring Boot, Django | X-Correlation-Id validation, MDC/contextvars with cleanup, propagation, problem+json; a bug found from logs                          |

Each project has read-only diagnostics under `/api/_diagnostics/` that the tests read and the
learner can call from the HTTP client: `last-request?maxQueries=N` (SQL statements of the last
request, counted by a Hibernate `StatementInspector` or Django `execute_wrapper`, with a
`withinBudget` verdict), and per challenge fakes such as sent emails, charges, gateway calls or a
concurrent-transfer run. SQL is logged to the Output tab. Shared reference topics are in
`content/src/web-challenges/references/data-access.ts`.

Tests can send request headers with `requestHeaders` (literal values; captures are not
substituted into headers). The HTTP client allows `Idempotency-Key` in addition to the headers
listed in the API table below.

## API

| Method and path                                                               | Purpose                                                                                                                                               |
| ----------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /api/web-challenges/:id`                                                 | Challenge (access-checked) and the caller's progress                                                                                                  |
| `GET /api/web-challenges/:id/frameworks/:framework/project`                   | Starter project                                                                                                                                       |
| `POST /api/web-challenges/:id/runs`                                           | `{ framework, files, mode: visible \| submit, timedSessionId? }` → run (queued)                                                                       |
| `POST /api/web-challenges/:id/runs` with `mode: requests`                     | HTTP client: `requests` (1–20; relative paths, approved headers, bodies ≤ 16 KB, 64 KB in all) → run; the result lists each request with its response |
| `GET /api/web-runs/:id`                                                       | Poll a run (owner only)                                                                                                                               |
| `GET /api/web-challenges/:id/submissions`, `GET /api/web-challenges/progress` | History and progress                                                                                                                                  |
| `GET/PUT/DELETE /api/me/web-drafts/:id/:framework`                            | Account drafts                                                                                                                                        |
| `GET /api/me/web-usage`                                                       | Executions used today and limits                                                                                                                      |
| `POST /api/web-timed-sessions`, `GET .../:id`, `POST .../:id/finish`          | Timed mode                                                                                                                                            |

Verdicts: accepted, tests failed, compilation error, application startup error, time limit
exceeded, resource limit exceeded, infrastructure error (never counted against the learner).

## Progress and career preparation

Accepted submissions mark a challenge solved per framework (sticky). Web challenges are an activity
kind (`web-challenge`, optional framework) in job roles, the job description analyzer's paths and
the study planner, so a Java Spring Boot posting leads to Java and Spring Boot skills and the Spring
Boot implementation of the web challenges.

## Not built yet

Running Angular challenges on AWS (local only for now), full-stack (frontend + backend) projects, database
engines other than SQLite/H2 for web challenges, adding/renaming files in the workspace ("open
project" mode), language servers (evaluated in [web-ide.md](web-ide.md); the editor help is static
analysis in the browser), generated C# and Python catalogs, compiling on the server while typing.
