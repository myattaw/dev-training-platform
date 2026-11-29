# Full-stack challenges (design, not available yet)

Full-stack challenges connect a frontend you build (Angular) to a backend you build (Spring Boot,
ASP.NET Core or Django REST Framework). They are **not runnable yet** and the catalog says so
(the Full-stack tab shows an accurate empty state). Today, each half is practiced on its own:
backend challenges are graded over HTTP, frontend challenges against a deterministic mock API
with the same API contracts.

## Metadata (in place)

`WebChallenge` already carries what a pairing needs (`packages/content-model/src/web-challenge.ts`):

- `stack: 'full-stack'` (catalog tab);
- `fullStack: WebFullStackPairing[]` — `{ frontend, backend, apiChallenge }`: the frameworks of one
  pairing and the backend challenge whose HTTP contract (endpoints, status codes, payloads) the
  frontend uses;
- the frontend half's `frontend.mockApi` (data model and contract as a mock), UI tests
  (`kind: 'ui'`), and the backend half's HTTP tests (`kind: 'http'`), already supported in one
  test list (`WebTest = HttpWebTest | UiWebTest`, graded by `gradeBatch` in test order).

Still to add when it is built: per-pairing starter projects (two folders), integration tests that
drive the UI against the real backend (UI tests whose API is the learner's backend instead of the
mock), and the run plumbing below.

## Execution (future)

One run builds both projects and starts both applications in one isolated environment:

```
backend container (untrusted, --network none) ── 127.0.0.1:8080 (the learner's API)
frontend static server (untrusted, same namespace) ── 127.0.0.1:4200
browser probe (trusted) ── opens :4200; its route handler forwards /api/* to :8080 instead of the mock
```

- Backend HTTP tests run through the existing HTTP probe; UI and integration tests through the
  browser probe, which forwards API requests to the learner's backend (recording them as it does
  for the mock). Expected values stay in the API; observations come back as today.
- Locally: the two existing images in one network namespace. On AWS: one Lambda image per pairing
  (or a combined runtime), on demand; no always-on compute. Rough cost: two builds per run, about
  twice a single run (still within the free tier at the expected use; see
  [frontend-challenges.md](frontend-challenges.md#costs-estimates-check-the-aws-pricing-pages-before-deciding)).

## Planned track: Employee Management System

Reuses existing challenges; every step is available today except the last two.

1. Build an Employee REST API (Spring Boot, ASP.NET Core or Django) — available (`employee-rest-api`).
2. Build an Angular Employee Directory — available (`employee-directory`, mock API).
3. Employee Management Portal: routing, details and editing over the same contract — available
   (`employee-management-portal`, mock API).
4. Employee Registration Form: validation and server errors (409) — available
   (`employee-registration-form`, mock API).
5. Connect the Angular application to your own API (pairing Angular + Spring Boot / ASP.NET Core /
   Django) — **not available** (needs the execution above).
6. End-to-end integration tests across both — **not available**.

Variants: Angular + Spring Boot, Angular + ASP.NET Core, Angular + Django REST Framework (same
contract, the backend challenge's).
