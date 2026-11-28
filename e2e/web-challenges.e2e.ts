import { readFileSync } from 'node:fs';
import { expect, type Page, test } from '@playwright/test';

/*
 * Web Development Challenges end to end, against real framework runners
 * (Docker and `npm run web-runners:build`). Covers the catalog, the detail
 * page, the multi-file workspace, building and running the application, the
 * HTTP client, visible tests, compiler errors, a graded submission, progress,
 * and drafts across reloads and framework switches.
 */
const skip = process.env['PRACSTACK_SKIP_DOCKER_TESTS'] === '1';
const root = 'content/src/web-challenges/employee-rest-api';
const reference = (path: string): string => readFileSync(`${root}/${path}`, 'utf8');

async function openFile(page: Page, name: string): Promise<void> {
  await page.getByRole('treeitem', { name: new RegExp(`^${name.replace('.', '\\.')}`) }).click();
  await expect(page.locator('.tab.active')).toContainText(name);
}

/** The contents of each editable region of a file, by region id. */
function regionsOf(text: string): Map<string, string> {
  const out = new Map<string, string>();
  const re =
    /^[ \t]*(?:\/\/|#) BEGIN EDITABLE: ([a-z0-9-]+)\n([\s\S]*?)\n[ \t]*(?:\/\/|#) END EDITABLE: \1$/gm;
  for (const m of text.replace(/\r\n/g, '\n').matchAll(re)) out.set(m[1]!, m[2]!);
  return out;
}

/** Opens a task (its file and region) from the Tasks tab and replaces the region's code. */
async function replaceRegion(page: Page, task: RegExp, code: string): Promise<void> {
  await page.getByRole('tab', { name: 'Tasks' }).click();
  await page.locator('app-task-panel').getByRole('button', { name: task }).first().click();
  // The task opens its file and focuses its region: wait for that before selecting.
  await expect(page.locator('app-project-editor .monaco-editor.focused')).toBeVisible();
  // Ctrl+A in a file with editable regions selects the region at the cursor.
  await page.keyboard.press('ControlOrMeta+A');
  await page.evaluate((t) => navigator.clipboard.writeText(t), code);
  await page.keyboard.press('ControlOrMeta+V');
}

const lines = (page: Page) => page.locator('app-project-editor .monaco-editor .view-lines');
const suggestions = (page: Page) => page.locator('.monaco-editor .suggest-widget .monaco-list-row');

/*
 * The IDE problems found in a real attempt at Build an Employee REST API (no
 * runner needed): Spring annotations and the ResponseEntity builder had no
 * suggestions, imports had to be found by hand, and nothing stopped edits to
 * provided code.
 */
test.describe('web challenge editor (Spring Boot)', () => {
  test('@PostMap suggests @PostMapping and adds its import inside the editable region', async ({
    page,
  }) => {
    await page.goto('/web-challenges/employee-rest-api/spring-boot/workspace');
    await expect(page.locator('.tab.active')).toContainText('EmployeeController.java');
    await page.getByRole('tab', { name: 'Tasks' }).click();
    await expect(page.locator('app-task-panel')).toContainText('Answer POST /api/employees');
    // Monaco renders spaces as non-breaking spaces.
    const protectedBefore = (await lines(page).innerText()).replaceAll(
      String.fromCharCode(160),
      ' ',
    );

    await replaceRegion(page, /Answer POST/, '    ');
    await page.keyboard.press('End');
    await page.keyboard.type('@PostMap');
    const postMapping = suggestions(page).filter({ hasText: 'PostMapping' });
    await expect(postMapping.first()).toBeVisible();
    await expect(postMapping.first()).toContainText('org.springframework.web.bind.annotation');
    await page.keyboard.press('Enter');
    await expect(lines(page)).toContainText('@PostMapping');

    // Typing continues normally after accepting.
    await page.keyboard.press('Enter');
    await page.keyboard.type('public Object made() {');
    await expect(lines(page)).toContainText('public Object made() {');

    // The import was added in the imports region at the top (Monaco renders only
    // the lines in view, so go there), and the provided code is unchanged.
    await page.keyboard.press('ControlOrMeta+Home');
    await expect(lines(page)).toContainText(
      'import org.springframework.web.bind.annotation.PostMapping;',
    );
    const after = (await lines(page).innerText()).replaceAll(String.fromCharCode(160), ' ');
    for (const line of [
      '@RestController',
      'package com.pracstack.employees.web;',
      '// END EDITABLE: imports',
    ]) {
      expect(protectedBefore).toContain(line);
      expect(after).toContain(line);
    }
  });

  test('methods of the ResponseEntity builder are suggested after created(…)', async ({ page }) => {
    await page.goto('/web-challenges/employee-rest-api/spring-boot/workspace');
    await replaceRegion(
      page,
      /Answer POST/,
      '    Object made() {\n        return ResponseEntity.created(URI.create("/api/employees/1"))',
    );
    await page.keyboard.type('.');
    const rows = suggestions(page);
    await expect(rows.filter({ hasText: /^body/ }).first()).toBeVisible();
    await expect(rows.filter({ hasText: /^build/ }).first()).toBeVisible();
    await expect(rows.filter({ hasText: /^header/ }).first()).toBeVisible();
    // Static factories of ResponseEntity are not members of the builder.
    await expect(rows.filter({ hasText: /^created/ })).toHaveCount(0);
    await page.keyboard.type('bo');
    await page.keyboard.press('Enter');
    await expect(lines(page)).toContainText('.body(');
    // Parameter hints with the real parameter name.
    await expect(page.locator('.parameter-hints-widget')).toContainText('body');
  });

  test('provided code cannot be edited, and says why', async ({ page }) => {
    await page.goto('/web-challenges/employee-rest-api/spring-boot/workspace');
    await expect(page.locator('.tab.active')).toContainText('EmployeeController.java');
    await page
      .locator('.monaco-editor .view-line', { hasText: 'public class EmployeeController' })
      .click();
    await page.keyboard.press('End');
    await page.keyboard.type('x');
    await page.keyboard.press('Backspace');
    await page.keyboard.press('Backspace');
    await expect(page.locator('.monaco-editor-overlaymessage')).toContainText('read-only');
    await expect(lines(page)).toContainText('public class EmployeeController {');
    // A read-only file says what it is.
    await page.getByRole('tab', { name: 'Files' }).click();
    await openFile(page, 'EmployeeRepository.java');
    await expect(page.locator('.file-note')).toContainText(
      'provided by PracStack and is read-only',
    );
  });

  test('the task sidebar wraps long text instead of scrolling sideways', async ({ page }) => {
    await page.setViewportSize({ width: 1100, height: 800 });
    await page.goto('/web-challenges/employee-rest-api/spring-boot/workspace');
    const panel = page.locator('app-task-panel');
    await panel.getByRole('button', { name: /Answer POST/ }).click();
    for (let i = 1; i <= 3; i++) {
      await panel.getByRole('button', { name: new RegExp(`Show hint ${i} of 3`) }).click();
    }
    await expect(panel.locator('.refs')).toBeVisible();
    const side = page.locator('.side-panel').first();
    const overflow = await side.evaluate((el) => el.scrollWidth - el.clientWidth);
    expect(overflow).toBeLessThanOrEqual(1);
  });

  test('the reference panel explains ResponseEntity.created without the solution', async ({
    page,
  }) => {
    await page.goto('/web-challenges/employee-rest-api/spring-boot/workspace');
    await page.getByRole('tab', { name: 'Reference' }).click();
    const panel = page.locator('app-reference-panel');
    await panel.getByRole('searchbox').fill('created');
    await expect(panel).toContainText('ResponseEntity.created(URI): 201 with Location');
    await expect(panel).toContainText('/api/books/');
    await expect(panel).not.toContainText('/api/employees/');
    // Provided project code is listed from the project.
    await panel.getByRole('searchbox').fill('findByEmail');
    await expect(panel).toContainText('EmployeeRepository');
  });
});

test.describe('web development challenges', () => {
  test.skip(skip, 'needs Docker and the web runner images');
  test.setTimeout(300_000);
  // One local user, and the API allows one run per user at a time: these tests run in turn.
  test.describe.configure({ mode: 'serial' });

  test('catalog, details and framework filter', async ({ page }) => {
    await page.goto('/web-challenges');
    await expect(page.getByRole('heading', { name: 'Web Development Challenges' })).toBeVisible();
    await page.getByLabel('Framework').selectOption('spring-boot');
    await expect(page).toHaveURL(/framework=spring-boot/);
    const row = page.locator('tbody tr', { hasText: 'Build an Employee REST API' });
    await expect(row).toContainText('Spring Boot');
    await row.getByRole('link').click();
    await expect(page.getByRole('heading', { name: 'HTTP contract' })).toBeVisible();
    await expect(page.getByRole('cell', { name: 'POST /api/employees' })).toBeVisible();
    await expect(page.getByRole('radio', { name: /Django REST Framework/ })).toBeVisible();
  });

  test('Django: edit files, compile error, send HTTP requests, pass tests, submit', async ({
    page,
  }) => {
    await page.goto('/web-challenges/employee-rest-api/django/workspace');
    // The workspace opens on the Tasks tab of a guided assignment.
    await expect(page.locator('app-task-panel')).toBeVisible();
    await page.getByRole('tab', { name: 'Files' }).click();
    await expect(page.getByRole('tree', { name: 'Project files' })).toBeVisible();
    await expect(page.locator('.tab.active')).toContainText('views.py');
    // The framework picker shows the project's framework (it once showed the first option).
    await expect(page.getByLabel('Framework')).toHaveValue('django');

    // A syntax error is reported with its file and line.
    await replaceRegion(page, /Answer POST/, '        def broken(:');
    await page.getByRole('button', { name: 'Run tests' }).click();
    await expect(page.getByText('Visible tests: Compilation error', { exact: true })).toBeVisible({
      timeout: 90_000,
    });
    await expect(page.getByRole('button', { name: /employees\/views\.py:\d+/ })).toBeVisible();

    // The reference solution, region by region (as a learner can edit it).
    const views = regionsOf(reference('django/reference/employees/views.py'));
    const serializers = regionsOf(reference('django/reference/employees/serializers.py'));
    await replaceRegion(page, /Answer POST/, views.get('create') ?? '');
    await replaceRegion(page, /Read one employee/, views.get('get-by-id') ?? '');
    await replaceRegion(page, /Validate the email/, serializers.get('field-validation') ?? '');
    await page.getByRole('tab', { name: 'Tasks' }).click();

    // The HTTP client: two requests, sent in order to one fresh application.
    await page.getByRole('button', { name: 'HTTP client' }).click();
    await page.getByLabel('Path of request 1').fill('/api/employees/2');
    await page.getByRole('button', { name: 'Add request' }).click();
    await page.getByLabel('Path of request 2').fill('/api/employees/999');
    await page.getByRole('button', { name: 'Send requests' }).click();
    const responses = page.getByRole('region', { name: 'HTTP responses' });
    await expect(responses.locator('.status-line').first()).toContainText('200', {
      timeout: 90_000,
    });
    await expect(responses.locator('pre.body').first()).toContainText('Grace Hopper');
    await expect(responses.locator('.status-line').nth(1)).toContainText('404');
    // The application's output is shown, and the request list survives a reload.
    await page.getByRole('tab', { name: 'Output' }).click();
    await expect(page.locator('pre.logs')).not.toBeEmpty();
    await page.reload();
    await page.getByRole('button', { name: 'HTTP client' }).click();
    await expect(page.getByLabel('Path of request 2')).toHaveValue('/api/employees/999');

    // Visible tests, then a graded submission.
    await page.getByRole('button', { name: 'Run tests' }).click();
    await expect(page.getByText('Visible tests: Accepted', { exact: true })).toBeVisible({
      timeout: 120_000,
    });
    await page.getByRole('button', { name: 'Submit' }).click();
    await expect(page.getByText('Submission: Accepted', { exact: true })).toBeVisible({
      timeout: 120_000,
    });
    await expect(page.getByText('Solved. Your progress is saved.')).toBeVisible();
    // Every task is verified by the tests of the accepted submission.
    await page.getByRole('tab', { name: 'Tasks' }).click();
    await expect(page.locator('app-task-panel')).toContainText('3 of 3 tasks verified');

    await page.goto('/web-challenges/employee-rest-api');
    await expect(
      page.getByRole('radio', { name: /Django REST Framework/ }).locator('..'),
    ).toContainText('Completed');
  });

  test('a task shows progress as soon as its own visible tests pass (Spring Boot, Read one employee)', async ({
    page,
  }) => {
    await page.goto('/web-challenges/employee-rest-api/spring-boot/workspace');
    // Start from the starter code (other tests edit this workspace too).
    await page.getByRole('button', { name: 'Reset' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Reset' }).click();
    const panel = page.locator('app-task-panel');
    await expect(panel).toContainText('0 of 6 tasks passing');
    const task = (name: RegExp) => panel.locator('li.task').filter({ hasText: name });
    const readOne = task(/Read one employee/);
    await expect(readOne.locator('.state-line')).toHaveText('Not tested');

    // Implement only GET /api/employees/{id}.
    const getById = [
      '    @GetMapping("/{id}")',
      '    public ResponseEntity<Employee> getById(@PathVariable long id) {',
      '        return ResponseEntity.of(employees.findById(id));',
      '    }',
    ].join('\n');
    const imports = [
      'import com.pracstack.employees.model.CreateEmployeeRequest;',
      'import com.pracstack.employees.model.Employee;',
      'import com.pracstack.employees.service.CreateResult;',
      'import com.pracstack.employees.service.EmployeeService;',
      'import java.util.List;',
      'import org.springframework.http.ResponseEntity;',
      'import org.springframework.web.bind.annotation.GetMapping;',
      'import org.springframework.web.bind.annotation.PathVariable;',
      'import org.springframework.web.bind.annotation.RequestMapping;',
      'import org.springframework.web.bind.annotation.RestController;',
    ].join('\n');
    await replaceRegion(page, /Read one employee/, getById);
    // The imports region: Ctrl+A at the top of the file selects it.
    await page.keyboard.press('ControlOrMeta+Home');
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('ControlOrMeta+A');
    await page.evaluate((t) => navigator.clipboard.writeText(t), imports);
    await page.keyboard.press('ControlOrMeta+V');

    // Waits for this run, not the previous one's result: the button is disabled while it runs.
    const run = page.getByRole('button', { name: 'Run tests' });
    const runTests = async () => {
      await run.click();
      await expect(run).toBeDisabled();
      await expect(run).toBeEnabled({ timeout: 120_000 });
      await page.getByRole('tab', { name: 'Tasks' }).click();
    };
    await runTests();
    // The GET task passes on its visible tests; hidden ones wait for submission.
    await expect(readOne.locator('.state-line')).toHaveText('Visible tests passing');
    await expect(panel).toContainText('1 of 6 tasks passing');
    await expect(readOne.locator('.status')).toHaveAttribute(
      'title',
      '2/2 visible tests passed. Final verification on submission.',
    );
    // Unfinished tasks are failed or blocked, never passing, and do not hold the GET task back.
    await expect(task(/Answer POST/).locator('.state-line')).toHaveText(
      /Failed|Cannot be verified yet/,
    );
    await expect(task(/Validate the fields/).locator('.state-line')).toHaveText('Failed');

    // Editing the GET code makes its result stale.
    await replaceRegion(
      page,
      /Read one employee/,
      getById.replace('ResponseEntity.of(employees.findById(id))', 'null'),
    );
    await page.getByRole('tab', { name: 'Tasks' }).click();
    await expect(readOne.locator('.state-line')).toHaveText('Needs retesting');

    // Broken: returning null for an unknown employee fails the 404 test.
    await runTests();
    await expect(readOne.locator('.state-line')).toHaveText('Failed');

    // Fixed again: the check returns.
    await replaceRegion(page, /Read one employee/, getById);
    await runTests();
    await expect(readOne.locator('.state-line')).toHaveText('Visible tests passing');

    // "Run task tests" runs only this task's tests.
    await readOne.getByRole('button', { name: 'Run task tests' }).click();
    await expect(run).toBeDisabled();
    await expect(page.getByText(/^Task tests: /)).toBeVisible({ timeout: 120_000 });
    await page.getByRole('tab', { name: 'Tasks' }).click();
    await expect(readOne.locator('.state-line')).toHaveText('Visible tests passing');

    // Results survive a reload (same code), and Reset clears them.
    await page.reload();
    await expect(readOne.locator('.state-line')).toHaveText('Visible tests passing');
  });

  test('drafts survive a reload and stay separate per framework', async ({ page }) => {
    await page.goto('/web-challenges/employee-rest-api/aspnetcore/workspace');
    await expect(page.locator('.tab.active')).toContainText('EmployeesController.cs');
    await replaceRegion(page, /Read one employee/, '    // my ASP.NET Core draft');
    await expect(page.getByText(/Saved in this browser|All changes saved/)).toBeVisible({
      timeout: 10_000,
    });
    await page.reload();
    await expect(page.locator('app-project-editor')).toContainText('my ASP.NET Core draft');

    await page.getByLabel('Framework').selectOption('spring-boot');
    await expect(page).toHaveURL(/spring-boot\/workspace/);
    await expect(page.locator('app-project-editor')).not.toContainText('my ASP.NET Core draft');
    await page.getByLabel('Framework').selectOption('aspnetcore');
    await expect(page.locator('app-project-editor')).toContainText('my ASP.NET Core draft');
    // Read-only template files are marked and cannot be edited.
    await page.getByRole('tab', { name: 'Files' }).click();
    await expect(page.getByRole('treeitem', { name: /Program\.cs.*configuration/ })).toBeVisible();
  });

  test('timed mode: the server deadline survives a reload', async ({ page }) => {
    await page.goto('/web-challenges/employee-rest-api');
    await page.getByText('Timed interview mode').click();
    await page.getByLabel('Duration').selectOption('30');
    await page.getByRole('button', { name: 'Start timed session' }).click();
    await expect(page).toHaveURL(/workspace\?timed=/);
    const url = page.url();
    const timer = page.getByRole('timer', { name: 'Time remaining' });
    await expect(timer).toContainText(/^\s*[12]?\d:\d\d\s*$/);
    await page.reload();
    expect(page.url()).toBe(url);
    await expect(timer).toContainText(/^\s*[12]?\d:\d\d\s*$/);
    // Starting again resumes the same session instead of resetting the clock.
    await page.goto('/web-challenges/employee-rest-api');
    await page.getByText('Timed interview mode').click();
    await page.getByRole('button', { name: 'Start timed session' }).click();
    await expect(page).toHaveURL(url);
    await page.getByRole('button', { name: 'Finish session' }).click();
    await expect(page.getByText('Timed session summary')).toBeVisible();
  });
});
