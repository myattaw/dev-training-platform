# Authoring guided assignments

A guided assignment is a [Web Development Challenge](web-development-challenges.md) implementation
whose learner-facing scope is explicit: which files, which regions in them, which tasks, which
hints, which reference material. The editor and the server enforce the scope
([web-ide.md](web-ide.md)). Every available implementation is a guided assignment
(`npm run content:build` fails otherwise).

## 1. Decide what the learner writes

Classify every requirement before writing code:

| Category                     | Who writes it       | Examples                                                                  |
| ---------------------------- | ------------------- | ------------------------------------------------------------------------- |
| A. Primary objective         | The learner         | Routes and responses in a REST assignment; the duplicate rule             |
| B. Supporting concept        | The learner, helped | Null-safe trimming; collecting errors in a map (hints + reference topics) |
| C. Incidental infrastructure | Provided, protected | Build files, startup, repositories, models, an email rule, JSON parsing   |
| D. Advanced extension        | Not required        | Pagination in a CRUD basics assignment; listed as an extension            |

Rules of thumb:

- If an assignment teaches REST controllers, provide configuration and storage.
- If it teaches validation decisions, provide any non-trivial rule implementation (a regular
  expression, a checksum) as a documented helper the learner calls. Do not make learners invent
  regular expressions unless regular expressions are the objective.
- Framework traps that are not the objective are handled in provided code, with a comment (for
  example, the Django serializer declares `email` itself so the model's unique constraint does not
  answer 400 where the contract says 409).
- A beginner assignment never requires a category D feature.

Record the classification in `challenge.learning` (`primary`, `supporting`, `provided`,
`extensions`).

## 2. Mark the files

In `<framework>/starter/`, every file the learner edits is listed in `editable` and contains
regions:

```java
package com.example.books.web;

// BEGIN EDITABLE: imports
import com.example.books.service.BookService;
import org.springframework.web.bind.annotation.RestController;
// END EDITABLE: imports

@RestController
public class BookController {
    // BEGIN EDITABLE: get-by-id
    // TODO (task "Read one book"): GET /api/books/{id}: 200 with the book, or 404.
    // END EDITABLE: get-by-id
}
```

- Region ids are kebab-case and unique in the file; a region has at least one line.
- Put a file's imports in an `imports` region (auto-import inserts there; it is not a TODO).
- Protect what is not the objective: method signatures the learner should not redesign go outside
  the region (`public CreateResult create(CreateEmployeeRequest request) {` above the region, `}`
  below); controller methods whose annotations are the objective go inside it.
- Starters build and start: unfinished methods throw `UnsupportedOperationException` /
  `NotImplementedException`, Django views return 501. Tests fail because the learner has not
  finished, not because infrastructure is broken.
- List build, dependency, settings, URL configuration, migrations, fixtures and bootstrap files in
  `configuration`. Everything else that is not editable is `read-only` reference code (models,
  repositories, helpers). Learners can open both; neither can change.
- Hidden material (hidden tests, `reference/`, `mutants/`) is never in `starter/`.

## 3. Write the reference inside the same regions

`reference/` holds whole copies of the editable files, identical to the starter outside the regions
(`npm run content:build` rejects anything else: if the reference needs to change protected code,
the regions or the assignment are wrong). After adding markers to an existing starter,
`npx tsx content/scripts/wrap-regions.ts <challenge> <framework> --write` moves the old reference
and mutants onto the regions, or names the protected code they changed.

Mutants are plausible wrong solutions, also inside the regions; each must be caught by a hidden test.

## 4. Write the contract

Instructions state every rule the tests check: required and optional fields, `null`, empty and
whitespace handling, lengths, allowed values and case sensitivity, normalization (trim, lower-case)
and when it happens, duplicate rules, status codes, error body shape, whether all errors are
reported together, what the framework already does (invalid JSON). If the reference does it and a
test checks it, the contract says it. Tests check behavior over HTTP, never source text, variable
names, statement order or the choice between equivalent APIs.

Visible test descriptions are sentences a learner understands: "Creating a valid employee returns
HTTP 201 with a Location header, and it can be read back."

## 5. Write the guide

`guide` in the implementation (`WebImplementationGuide`):

- `modes`: `guided` (all help), `interview` (timed sessions: the third hint is not offered),
  `open` (reserved for future assignments with broader permissions).
- `tasks`: one per step, in the order a learner should work. Each has a stable `id`, a `title`, a
  `description`, the `file` and `region` (clicking the task opens it), `acceptance` criteria,
  `concepts`, three `hints`, `references` (topic ids) and `verifiedBy` (visible test ids and
  `hidden:<category>`). A task shows as verified only when all of those passed in the latest run
  that included them; nothing is marked done because something was typed. Every region except
  `imports` needs a task; several tasks may share a region.
- Hints: 1. the idea, without code; 2. the classes, methods and helpers to use; 3. implementation
  guidance (pseudocode or one line) without the whole answer.
- `references`: topics for the Reference tab. Reuse the framework libraries in
  `content/src/web-challenges/references/` (`SPRING_TOPICS`, `ASPNET_TOPICS`, `DJANGO_TOPICS`,
  `HTTP_TOPICS`) and add `project` topics for provided helpers. Text is original and short; examples
  are generic (a "book" resource), never the solution; `docUrl` points to official documentation.
  The panel also lists the provided read-only classes and their public members automatically.

## 5b. Make every task verifiable on its own

Learners get a green check per task as soon as that task's visible tests pass, so each task needs
visible tests that exercise it, and only it, as far as possible:

- `verifiedBy` lists at least one visible test (`content:build` fails otherwise) plus the hidden
  categories that also check it. Hidden categories only count on submission.
- When the only way to reach a task's code is through another task (a service method behind an
  endpoint the learner also writes), add a **task test** (`taskTests` on the implementation, id
  `task-…`) that calls the code through a **probe**: a small test-only endpoint under
  `/__probe/` in `<framework>/probes/**`. The server adds probe files to the project for runs;
  they are never shown in the workspace or served with the project, and hold no expected values.
  Task tests run with Run tests (not in submissions: grading is unchanged). Use data no other
  test uses: all tests share one running application. Example: employee-rest-api.
- `requires` names tasks a task's tests go through. While one of them is not passing, a failing
  test shows the task as "Cannot be verified yet" instead of failed. No cycles.

Task states in the workspace (`data-access/task-status.ts`): not tested, failed, cannot be verified
yet (a prerequisite, or the last run did not build or start), visible tests passing (hidden tests
on submission), verified (visible and hidden passed), needs retesting (the task's region, or a
prerequisite's, changed since). Results keep the code they ran against and the order of the runs,
so edits mark only the affected tasks and a late result never replaces a newer one. All of this is
feedback in the browser: progress, XP and "solved" still come only from graded submissions.

## 6. Check

```bash
npm run content:build                              # structure, regions, references inside regions, guide
npm run content:check-web -- <challenge>           # starters fail, references pass, mutants caught (Docker)
npx vitest run content/src/checks/web-editor-checks.spec.ts   # the editor flags nothing in correct code
```

Then do a fresh walkthrough as a learner: open the workspace, read only the instructions, tasks,
hints, reference and provided files, and complete the regions. Anything you had to look up
elsewhere belongs in a hint or a reference topic; anything you had to change outside a region is
a design error.

## 7. Versions

Bump `challenge.version` whenever a starter changes. Drafts move into the new template region by
region (by id); keep ids stable when a region keeps its meaning, and use a new id when it does not.
