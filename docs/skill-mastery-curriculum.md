# Skill Mastery curriculum: what works today, and what is planned

Everything listed under **Working** is in the catalog, served by the practice API and graded on
the server. Nothing under **Planned** is shown in the app: the catalog only lists skills that have
questions (at least 15 each, enforced by `content/src/content.spec.ts`).

Every working skill has at least 2 questions per difficulty tier and at least 7 at tiers 4–5, so a
learner can reach mastery (docs/scoring.md) without being served a repeat.

## How questions are checked

| Check | Applies to | How |
| --- | --- | --- |
| Executed SQL | `sql-query` questions | The reference query runs on the sample data and two hidden datasets, in PGlite (PostgreSQL) or Oracle Database Free; it must succeed everywhere, and the hidden data must give a different result than the sample (so hard-coded answers fail). |
| Compiled and run | TypeScript predict-output | Compiled with `strict`, run in a sandbox; the output must match the key. |
| Compiled | TypeScript fill-in-blank | Compiled once per accepted answer. |
| Answer key vs compiler | Multiple choice with `typeCheck` | "Does this compile?", "Which compile?" and "What type is inferred?" (exact type identity). |
| Angular compiler and runtime | Angular and RxJS snippets | Compiled by the Angular compiler (AOT, `strictTemplates`): templates are type-checked. `renders`, `logs` and `throws` keys are checked by running the code with the real framework in jsdom (zoneless; TestBed snippets in their own process); predict-output signal and RxJS code runs with the real libraries (content/src/checks/angular-snippets.ts, cached by content hash). Concept questions showing Angular code must compile too. |
| Hand-reviewed | Concept multiple choice, SQL predict-output | Written and reviewed by hand; not machine-checked. |

Variants are generated from question families with stable keys (`content/src/skill-mastery/family.ts`),
so ids never change when variants are added, and the practice server can rotate families.

## Working content

| Technology | Topics | Skills | Questions | Families | Machine-checked | Hand-reviewed | Needs a backend engine |
| --- | --- | --- | --- | --- | --- | --- | --- |
| TypeScript | 4 | 8 | 139 | 65 | 119 | 20 | No (graded by the API) |
| Angular | 16 | 51 | 1,377 | 547 | 1,031 | 346 | No (graded by the API) |
| HTML | 3 | 6 | 109 | 41 | 0 | 109 | No |
| CSS | 4 | 9 | 140 | 54 | 0 | 140 | No |
| PostgreSQL | 5 | 6 | 141 | 69 | 118 (executed) | 23 | 118 SQL questions need the SQL runner (PGlite locally, Lambda on AWS) |
| Oracle SQL | 3 | 5 | 101 | 64 | 66 (executed) | 35 | 66 SQL questions need Oracle; **local only** (Docker), not deployed |

### TypeScript

- Types and annotations: Primitive types; Union and literal types
- Type narrowing: Narrowing with typeof and truthiness; Discriminated unions
- Objects and functions: Interfaces and object types; Function types
- Reusable types: Generics; Utility types

### Angular (Angular 22.3, the version PracStack runs)

Sixteen topics: fundamentals; templates and data binding; control flow; signals and reactivity;
components; services and DI; lifecycle and change detection; routing; forms (template-driven,
typed reactive, Signal Forms); HTTP; RxJS in Angular; pipes and directives; application state;
testing; enterprise (architecture, performance, security, accessibility); legacy (NgModules,
migration). Stability is stated where it matters (Signal Forms, `resource`, `httpResource`
and `rxResource` are stable since 22.0; `NgIf`/`NgFor` deprecated since 20; OnPush and zoneless
are the defaults in 22). Skill ids `ng-signals` and `ng-component-io` predate the curriculum and
kept their ids and learners' mastery (mastery is stored per skill id); their effect,
linkedSignal, toSignal, query and inject() families moved, with unchanged question ids, to the
skills that now teach them. Fifteen earlier questions that called `input()`/`output()`/`viewChild()`
at module scope (which the Angular compiler rejects) were fixed and bumped to version 2.
The full list is in `content/src/skill-mastery/angular/track.ts`.

### HTML and CSS

Lightweight prerequisite tracks: document structure, semantic elements, tables, forms, labels and
accessibility; selectors, the cascade, the box model, positioning, flexbox, grid, responsive
layouts, overflow and form styling. Hand-written and reviewed against the specifications.

### PostgreSQL

- Basic queries: SELECT and WHERE; ORDER BY and LIMIT
- Expressions: Functions, CASE and COALESCE
- Aggregation: GROUP BY and HAVING
- Joins: Inner, left and self joins
- Subqueries: Scalar, IN and EXISTS subqueries

### Oracle SQL (local only)

- Oracle query basics: DUAL, ROWNUM and FETCH FIRST; NULLs, NVL and COALESCE
- Oracle functions: Dates; DECODE and CASE
- Hierarchical queries: CONNECT BY

## Planned

These need tooling the content build does not have yet, so they are deliberately not in the
catalog.

| Technology | Planned skill | Why it is not built yet |
| --- | --- | --- |
| TypeScript | Conditional and mapped types; classes; modules and declaration files | Straightforward with the existing checks; not written yet. |
| PostgreSQL | Window functions, CTEs (including recursive), set operations, data modification (INSERT/UPDATE/DELETE with RETURNING) | Data-modifying questions need graders that compare the table state after the statement, not a result set. |
| Oracle SQL | Analytic functions, MERGE, PL/SQL blocks | PL/SQL needs a grader for procedural output; Oracle practice is local only. |

## Enterprise tracks (Phase 5)

| Track | Skills | How answers are verified |
| --- | --- | --- |
| C# (`csharp`) | 15: value and reference types, nullable types, pattern matching, collections, OOP, records and immutability, methods and generics, delegates and events, LINQ, deferred execution, exceptions, async, unit testing and TDD, dependency injection and SOLID, refactoring | Every C# snippet is compiled, and every program run, by the real C# runner (`content/src/checks/csharp-snippets.spec.ts`) |
| ASP.NET Core (`aspnet-core`) | 9: HTTP and REST, minimal APIs and routing, middleware, DI and configuration, validation and errors, security, EF Core, testing and architecture, hosting on IIS | C# compiled against the ASP.NET Core framework; HTTP, middleware, DI and authorization questions run a real app on loopback. EF Core, design and IIS questions are reviewed reasoning |
| SQL Server (`sql-server`) | 10: querying, joins and aggregation, advanced queries, programming, transactions, performance, data modeling, SSIS, SQL Server Agent jobs and environments, SSRS | 20 runnable T-SQL questions (querying, joins, advanced queries) run on a real SQL Server where available (locally; not yet on AWS); the rest are reviewed reasoning (see [sql.md](sql.md)) |
| Azure (`azure`) | 5: identity and security, Functions, Service Bus, Logic Apps and integration, Azure DevOps pipelines | Reviewed reasoning with realistic artifacts; no Azure account is used |
| Engineering practices (`engineering-practices`) | 10: Git, CI/CD, testing, test plans and execution, secure coding, agile and SDLC, systems analysis and design, program documentation, file organization and access methods, XML | Reviewed reasoning; the C# test-double and security snippets are compiled and run, and so are any TypeScript programs in the file organization questions |
| Power Platform (`power-platform`) | 7: Power Apps, Power Automate, Microsoft 365 integration (Forms, SharePoint, Teams), Dataverse, Dynamics 365, ALM and governance, Power BI | Reviewed reasoning; no Microsoft tenant is used |
| Linux and RHEL (`linux`) | 6: shell and files, users and permissions, processes, services and logs, RHEL administration, database administration on RHEL, ODBC | Reviewed reasoning with terminal output and configuration files; there is no shell sandbox |

Every skill has at least 15 questions, at least two at each tier and at least seven at tiers 4–5
(`content/src/content.spec.ts`). Not written yet: hands-on Microsoft tenant labs, and a Linux shell sandbox.

## Learning roadmaps

Each technology page opens on a horizontal learning roadmap: its topics in
stages, left to right, with the learner's mastery per topic, and the selected
topic's skills and practical assignments below it (the full list is the
**All skills** view; `?view=all`, and `?topic=<id>` keeps the selection).

- **Layout from the curriculum only** (`buildRoadmap`,
  packages/content-model/src/roadmap.ts). A topic builds on another when one of
  its skills has a prerequisite there. The connections drawn are those
  dependencies reduced to the direct ones; none is invented. Each topic goes in
  the first stage after everything it builds on (or later, if its optional
  `stage` hint says so), at most four topics per stage. Progress never moves
  the layout.
- **Stage names:** a track may name its stages (`roadmapStages`, which must
  match the number of stages: content/src/skill-mastery/roadmap.spec.ts checks
  every track). Otherwise names are generic by count (Foundations, Core
  concepts, Applications, Advanced, Professional practice).
- **Practical assignments** of a topic: the web challenges that list one of
  its skills as a prerequisite, then the coding challenges, web challenges and
  Enterprise Scenarios the job taxonomy lists next to its skills, with their
  real status.
- **Screens:** desktop draws the graph (HTML nodes, SVG connectors, one tab
  stop, arrow keys between topics). When the stages are wider than the space,
  only the roadmap scrolls, and it says so. Below 640 px the stages become a
  grouped list.
