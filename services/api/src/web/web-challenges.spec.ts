import type {
  WebChallengeResponse,
  WebDraftResponse,
  WebProgressResponse,
  WebProjectResponse,
  WebRunResponse,
  WebTimedSessionResponse,
  WebUsageResponse,
} from '@pracstack/api-contracts';
import {
  fillRegions,
  parseRegions,
  splitWebChallenge,
  type WebChallengeSource,
} from '@pracstack/content-model';
import { DockerWebRunner } from '@pracstack/web-runner';
import { WEB_CHALLENGES } from '@pracstack/content/web-challenges';
import { describe, expect, it } from 'vitest';
import { createContentSource, type WebChallengeWithGrading } from '../content/content-source';
import { testApi, type TestApi } from '../testing/fixtures';
import { DEFAULT_WEB_POLICY } from './web-challenge-service';
import { parseCreateWebRun, parseWebHttpRequest } from './web-validation';

/*
 * Web Development Challenges through the API. The first block needs no Docker
 * (access, validation, ownership, drafts, timed sessions, browse-only mode);
 * the second builds and runs real applications (needs Docker and
 * `npm run web-runners:build`; PRACSTACK_SKIP_DOCKER_TESTS=1 skips it).
 */
const employee = WEB_CHALLENGES[0]?.source as WebChallengeSource;
const cart = WEB_CHALLENGES.find((e) => e.source.challenge.id === 'shopping-cart')
  ?.source as WebChallengeSource;
const proOnly: WebChallengeSource = {
  ...employee,
  challenge: { ...employee.challenge, id: 'pro-employee-api', access: 'pro' },
};
const toContent = (source: WebChallengeSource): WebChallengeWithGrading => {
  const { challenge, projects, grading } = splitWebChallenge(source);
  return { challenge, projects, grading };
};
const content = createContentSource(
  'test',
  [],
  {},
  [],
  undefined,
  [],
  undefined,
  [],
  [toContent(employee), toContent(proOnly), toContent(cart)],
);

const reference = (framework: string): Record<string, string> =>
  employee.implementations.find((i) => i.framework === framework)?.reference ?? {};
const starterFile = (framework: string, path: string): string =>
  employee.implementations.find((i) => i.framework === framework)?.starter[path] ?? '';
const VERSION = employee.challenge.version;
/** The starter file with one editable region's content replaced (what the editor allows). */
const withRegion = (framework: string, path: string, id: string, code: string): string =>
  fillRegions(starterFile(framework, path), new Map([[id, code]]));

const body = <T>(res: { status: number; body: unknown }, status = 200): T => {
  expect(res.status, JSON.stringify(res.body)).toBe(status);
  return res.body as T;
};

describe('web challenges API (no execution)', () => {
  const api = (): TestApi => testApi({ content });

  it('serves a challenge without hidden tests or references, and its starter project', async () => {
    const t = api();
    const detail = body<WebChallengeResponse>(
      await t.call('GET', '/api/web-challenges/employee-rest-api'),
    );
    expect(detail.executionAvailable).toBe(false);
    expect(detail.challenge.hiddenTestCategories.length).toBeGreaterThan(0);
    const text = JSON.stringify(detail);
    for (const hidden of employee.hiddenTests) expect(text).not.toContain(hidden.description);
    const project = body<WebProjectResponse>(
      await t.call('GET', '/api/web-challenges/employee-rest-api/frameworks/django/project'),
    );
    expect(project.project.files.filter((f) => f.editable).map((f) => f.path)).toEqual([
      'employees/serializers.py',
      'employees/views.py',
    ]);
    // The reference solution is never served.
    const views = project.project.files.find((f) => f.path === 'employees/views.py');
    expect(views?.content).not.toBe(reference('django')['employees/views.py']);
    expect(JSON.stringify(project)).not.toContain('IntegrityError');
  });

  it('enforces Pro access on the server for detail, project, drafts and runs', async () => {
    const t = api();
    expect((await t.call('GET', '/api/web-challenges/pro-employee-api')).status).toBe(403);
    expect(
      (await t.call('GET', '/api/web-challenges/pro-employee-api/frameworks/django/project'))
        .status,
    ).toBe(403);
    expect(
      (
        await t.call('PUT', '/api/me/web-drafts/pro-employee-api/django', {
          challengeVersion: 1,
          files: {},
        })
      ).status,
    ).toBe(403);
    expect(
      (
        await t.call('POST', '/api/web-challenges/pro-employee-api/runs', {
          framework: 'django',
          files: {},
          mode: 'submit',
        })
      ).status,
    ).toBe(403);
  });

  it('reports browse-only mode instead of running anything when no runner is configured', async () => {
    const t = api();
    const res = await t.call('POST', '/api/web-challenges/employee-rest-api/runs', {
      framework: 'django',
      files: {},
      mode: 'visible',
    });
    expect(res.status).toBe(503);
    expect(body<WebUsageResponse>(await t.call('GET', '/api/me/web-usage')).executionsUsed).toBe(0);
  });

  it('keeps run modes to their kind of project, and says when a framework cannot run here', async () => {
    // A runner that accepts work, but this server runs only the backend frameworks.
    const t = testApi({
      content,
      webDispatch: () => Promise.resolve(),
      webExecutionFrameworks: ['aspnetcore', 'spring-boot', 'django'],
    });
    const run = (id: string, framework: string, mode: string) =>
      t.call('POST', `/api/web-challenges/${id}/runs`, { framework, files: {}, mode });
    // Angular is listed as browse-only, and its runs are refused with a clear message.
    const detail = body<{ executionFrameworks?: string[] }>(
      await t.call('GET', '/api/web-challenges/shopping-cart'),
    );
    expect(detail.executionFrameworks).toEqual(['aspnetcore', 'spring-boot', 'django']);
    const refused = await run('shopping-cart', 'angular', 'visible');
    expect(refused.status).toBe(503);
    expect(JSON.stringify(refused.body)).toMatch(
      /Graded submissions of Angular projects are not available on this server yet. You can build the preview and run the visible tests in your browser/,
    );
    // Preview runs are for frontend projects; the HTTP client is for backends.
    expect((await run('employee-rest-api', 'django', 'preview')).status).toBe(400);
    const everywhere = testApi({ content, webDispatch: () => Promise.resolve() });
    expect(
      (
        await everywhere.call('POST', '/api/web-challenges/shopping-cart/runs', {
          framework: 'angular',
          files: {},
          mode: 'requests',
          requests: [{ method: 'GET', path: '/api/x' }],
        })
      ).status,
    ).toBe(400);
    // A frontend preview run is accepted where Angular can run.
    expect(
      (
        await everywhere.call('POST', '/api/web-challenges/shopping-cart/runs', {
          framework: 'angular',
          files: {},
          mode: 'preview',
        })
      ).status,
    ).toBe(200);
  });

  it('reports execution capabilities per framework, decided by the server', async () => {
    interface Caps {
      execution?: { framework: string; [k: string]: unknown }[];
    }
    // Production today: backend runners deployed, Angular built and tested in the browser.
    const prod = testApi({
      content,
      webDispatch: () => Promise.resolve(),
      webExecutionFrameworks: ['aspnetcore', 'spring-boot', 'django'],
    });
    const angular = body<Caps>(await prod.call('GET', '/api/web-challenges/shopping-cart'));
    expect(angular.execution).toEqual([
      {
        framework: 'angular',
        browserBuild: true,
        browserTests: true,
        serverRuns: false,
        submissions: false,
        httpClient: false,
        serverUnavailableReason: 'not-deployed',
      },
    ]);
    const backend = body<Caps>(await prod.call('GET', '/api/web-challenges/employee-rest-api'));
    expect(backend.execution?.find((c) => c.framework === 'django')).toEqual({
      framework: 'django',
      browserBuild: false,
      browserTests: false,
      serverRuns: true,
      submissions: true,
      httpClient: true,
    });
    // No runner at all: browser practice still works; nothing runs on the server.
    const none = body<Caps>(await api().call('GET', '/api/web-challenges/shopping-cart'));
    expect(none.execution?.[0]).toMatchObject({ browserBuild: true, submissions: false });
    // The operator switch turns browser execution off.
    const off = testApi({ content, webBrowserFrameworks: [] });
    const offCaps = body<Caps>(await off.call('GET', '/api/web-challenges/shopping-cart'));
    expect(offCaps.execution?.[0]).toMatchObject({ browserBuild: false, browserTests: false });
  });

  it('can make server execution of a framework a premium capability (server-enforced)', async () => {
    interface Caps {
      execution?: { framework: string; [k: string]: unknown }[];
    }
    const policy = { ...DEFAULT_WEB_POLICY, serverExecutionAccess: { django: 'pro' as const } };
    const t = testApi({ content, webDispatch: () => Promise.resolve(), webPolicy: policy });
    const caps = body<Caps>(await t.call('GET', '/api/web-challenges/employee-rest-api'));
    expect(caps.execution?.find((c) => c.framework === 'django')).toMatchObject({
      serverRuns: false,
      submissions: false,
      httpClient: false,
      serverUnavailableReason: 'plan',
    });
    expect(caps.execution?.find((c) => c.framework === 'spring-boot')).toMatchObject({
      serverRuns: true,
    });
    const refused = await t.call('POST', '/api/web-challenges/employee-rest-api/runs', {
      framework: 'django',
      files: {},
      mode: 'visible',
    });
    expect(refused.status).toBe(403);
    // A client cannot claim a plan: nothing in the request changes the decision.
    const forged = await t.callWithHeaders(
      'POST',
      '/api/web-challenges/employee-rest-api/runs',
      { framework: 'django', files: {}, mode: 'submit', plan: 'pro' },
      { 'x-test-user': 'alice', 'x-pracstack-plan': 'pro' },
    );
    expect(forged.status).toBe(403);
  });

  it('limits graded submissions per day and month, separately from other runs', async () => {
    const policy = {
      ...DEFAULT_WEB_POLICY,
      executionsPerDay: { free: 50, pro: 50 },
      submissionsPerDay: { free: 2, pro: 2 },
      submissionsPerMonth: { free: 3, pro: 3 },
      // Runs never complete here (no worker): room for several at once.
      concurrentPerUser: 10,
    };
    const t = testApi({ content, webDispatch: () => Promise.resolve(), webPolicy: policy });
    const submit = () =>
      t.call('POST', '/api/web-challenges/employee-rest-api/runs', {
        framework: 'django',
        files: {},
        mode: 'submit',
      });
    expect((await submit()).status).toBe(200);
    expect((await submit()).status).toBe(200);
    const third = await submit();
    expect(third.status).toBe(429);
    expect(JSON.stringify(third.body)).toMatch(/today's 2 graded submissions/);
    const usage = body<WebUsageResponse>(await t.call('GET', '/api/me/web-usage'));
    expect(usage).toMatchObject({
      submissionsUsedToday: 2,
      submissionsPerDay: 2,
      submissionsUsedThisMonth: 2,
      submissionsPerMonth: 3,
    });
    // Other runs are not submissions.
    expect(
      (
        await t.call('POST', '/api/web-challenges/employee-rest-api/runs', {
          framework: 'django',
          files: {},
          mode: 'visible',
        })
      ).status,
    ).toBe(200);
    t.advance(24 * 60 * 60_000);
    expect((await submit()).status).toBe(200);
    const monthly = await submit();
    expect(monthly.status).toBe(429);
    expect(JSON.stringify(monthly.body)).toMatch(/this month's 3 graded submissions/);
  });

  it('accepts only editable files, with safe paths and bounded sizes', async () => {
    const t = api();
    const draft = (files: unknown) =>
      t.call('PUT', '/api/me/web-drafts/employee-rest-api/django', {
        challengeVersion: VERSION,
        files,
      });
    expect((await draft({ 'employees/models.py': 'x' })).status).toBe(400);
    expect((await draft({ '../etc/passwd': 'x' })).status).toBe(400);
    expect((await draft({ '/tmp/app/employees/views.py': 'x' })).status).toBe(400);
    expect((await draft({ 'employees/../config/settings.py': 'x' })).status).toBe(400);
    expect((await draft({ 'employees/views.py': 'x'.repeat(100_001) })).status).toBe(400);
    expect((await draft({ 'employees/views.py': 'a\u0000b' })).status).toBe(400);
    const views = withRegion('django', 'employees/views.py', 'create', '        print(1)');
    expect((await draft({ 'employees/views.py': views })).status).toBe(200);
    // A draft may be incomplete code, but never changed protected code.
    expect((await draft({ 'employees/views.py': 'print(1)' })).status).toBe(400);
    expect(
      (await draft({ 'employees/views.py': views.replace('class EmployeeListView', 'class X') }))
        .status,
    ).toBe(400);
    // Drafts are saved only against the current template version.
    expect(
      (
        await t.call('PUT', '/api/me/web-drafts/employee-rest-api/django', {
          challengeVersion: VERSION - 1,
          files: { 'employees/views.py': views },
        })
      ).status,
    ).toBe(400);
    expect(
      (
        await t.call('PUT', '/api/me/web-drafts/employee-rest-api/rails', {
          challengeVersion: 1,
          files: {},
        })
      ).status,
    ).toBe(400);
  });

  it('refuses runs and submissions that change protected code, whatever the client sends', async () => {
    const t = api();
    // A fresh API per call: the per-minute run limit is not what is tested here.
    const run = (framework: string, files: unknown, mode = 'submit') =>
      api().call('POST', '/api/web-challenges/employee-rest-api/runs', { framework, files, mode });
    const controller = 'src/main/java/com/pracstack/employees/web/EmployeeController.java';
    const service = 'src/main/java/com/pracstack/employees/service/EmployeeService.java';
    const ok = withRegion('spring-boot', controller, 'get-by-id', '    // my code');
    // Valid: passes validation, then there is no runner here (503, not 400).
    expect((await run('spring-boot', { [controller]: ok })).status).toBe(503);
    expect((await run('spring-boot', reference('spring-boot'))).status).toBe(503);
    const refused: [string, Record<string, string>][] = [
      [
        'a protected line',
        { [controller]: ok.replace('@RequestMapping("/api/employees")', '@RequestMapping("/x")') },
      ],
      [
        'a protected method signature',
        {
          [service]: withRegion('spring-boot', service, 'create', '        return null;').replace(
            'public CreateResult create(',
            'public Object create(',
          ),
        },
      ],
      [
        'a protected import',
        {
          [service]: starterFile('spring-boot', service).replace(
            'package com.pracstack.employees.service;',
            'package com.pracstack.employees.service;\nimport java.io.File;',
          ),
        },
      ],
      [
        'a removed region marker',
        { [controller]: ok.replace('    // END EDITABLE: get-by-id\n', '') },
      ],
      [
        'a forged marker pair',
        {
          [controller]: withRegion(
            'spring-boot',
            controller,
            'get-by-id',
            '    // END EDITABLE: get-by-id\n    public void x() {}\n    // BEGIN EDITABLE: get-by-id',
          ),
        },
      ],
      [
        'code escaping its region',
        {
          [service]: withRegion(
            'spring-boot',
            service,
            'create',
            '        return null;\n    }\n    public void extra() {',
          ),
        },
      ],
      ['the whole file replaced', { [controller]: 'class Hacked {}' }],
      ['the build file', { 'pom.xml': '<project/>' }],
      ['a read-only model', { 'src/main/java/com/pracstack/employees/model/Employee.java': 'x' }],
      [
        'an unexpected file',
        { 'src/main/java/com/pracstack/employees/Extra.java': 'class Extra {}' },
      ],
      ['a path traversal', { '../../etc/passwd': 'x' }],
    ];
    for (const [what, files] of refused) {
      const res = await run('spring-boot', files);
      expect(res.status, what).toBe(400);
    }
    // The same policy for visible runs and HTTP-client runs.
    expect((await run('spring-boot', { [controller]: 'class Hacked {}' }, 'visible')).status).toBe(
      400,
    );
    expect(
      (
        await t.call('POST', '/api/web-challenges/employee-rest-api/runs', {
          framework: 'spring-boot',
          files: { [controller]: 'class Hacked {}' },
          mode: 'requests',
          requests: [{ method: 'GET', path: '/api/employees' }],
        })
      ).status,
    ).toBe(400);
  });

  it('runs only named visible or task tests, and never names them for submissions', async () => {
    const post = (body: Record<string, unknown>) =>
      api().call('POST', '/api/web-challenges/employee-rest-api/runs', {
        framework: 'spring-boot',
        files: {},
        ...body,
      });
    // Known visible and task tests pass validation (then no runner here: 503).
    expect(
      (await post({ mode: 'visible', tests: ['gets-one-employee', 'task-validate-fields'] }))
        .status,
    ).toBe(503);
    // Hidden tests, unknown ids, another framework's task tests, and submissions are refused.
    expect((await post({ mode: 'visible', tests: ['email-rules'] })).status).toBe(400);
    expect((await post({ mode: 'visible', tests: ['no-such-test'] })).status).toBe(400);
    expect((await post({ mode: 'visible', tests: [] })).status).toBe(400);
    expect((await post({ mode: 'submit', tests: ['gets-one-employee'] })).status).toBe(400);
    expect(
      (
        await api().call('POST', '/api/web-challenges/employee-rest-api/runs', {
          framework: 'django',
          files: {},
          mode: 'visible',
          tests: ['task-store-employee'],
        })
      ).status,
    ).toBe(400);
  });

  it('serves task tests with the project but never the probe files', async () => {
    const project = body<WebProjectResponse>(
      await api().call(
        'GET',
        '/api/web-challenges/employee-rest-api/frameworks/spring-boot/project',
      ),
    );
    expect(project.project.taskTests?.map((t) => t.id)).toContain('task-validate-fields');
    expect(project.project.files.some((f) => f.path.includes('TaskProbes'))).toBe(false);
    expect(JSON.stringify(project)).not.toContain('class TaskProbes');
  });

  it('keeps drafts per user and per framework', async () => {
    const t = api();
    const alice = withRegion('django', 'employees/views.py', 'create', '        # alice django');
    const aliceDotnet = withRegion(
      'aspnetcore',
      'Services/EmployeeService.cs',
      'create',
      '        // alice dotnet',
    );
    body(
      await t.call('PUT', '/api/me/web-drafts/employee-rest-api/django', {
        challengeVersion: VERSION,
        files: { 'employees/views.py': alice },
      }),
    );
    body(
      await t.call('PUT', '/api/me/web-drafts/employee-rest-api/aspnetcore', {
        challengeVersion: VERSION,
        files: { 'Services/EmployeeService.cs': aliceDotnet },
      }),
    );
    const mine = body<WebDraftResponse>(
      await t.call('GET', '/api/me/web-drafts/employee-rest-api/django'),
    );
    expect(mine.draft?.files).toEqual({ 'employees/views.py': alice });
    const dotnet = body<WebDraftResponse>(
      await t.call('GET', '/api/me/web-drafts/employee-rest-api/aspnetcore'),
    );
    expect(dotnet.draft?.files).toEqual({ 'Services/EmployeeService.cs': aliceDotnet });
    const bobs = body<WebDraftResponse>(
      await t.call('GET', '/api/me/web-drafts/employee-rest-api/django', undefined, 'bob'),
    );
    expect(bobs.draft).toBeNull();
  });

  it('keeps a timed session deadline across reloads and refuses submissions after it', async () => {
    const t = api();
    const created = body<WebTimedSessionResponse>(
      await t.call('POST', '/api/web-timed-sessions', {
        challengeId: 'employee-rest-api',
        framework: 'django',
        durationMinutes: 30,
      }),
    );
    // Starting again (a reload, a second tab) resumes the same session and deadline.
    const again = body<WebTimedSessionResponse>(
      await t.call('POST', '/api/web-timed-sessions', {
        challengeId: 'employee-rest-api',
        framework: 'django',
        durationMinutes: 120,
      }),
    );
    expect(again.session.id).toBe(created.session.id);
    expect(again.session.deadline).toBe(created.session.deadline);
    // Bob cannot see it.
    expect(
      (await t.call('GET', `/api/web-timed-sessions/${created.session.id}`, undefined, 'bob'))
        .status,
    ).toBe(404);
    t.advance(31 * 60_000);
    const expired = body<WebTimedSessionResponse>(
      await t.call('GET', `/api/web-timed-sessions/${created.session.id}`),
    );
    expect(expired.session.status).toBe('expired');
    const late = await t.call('POST', '/api/web-challenges/employee-rest-api/runs', {
      framework: 'django',
      files: {},
      mode: 'submit',
      timedSessionId: created.session.id,
    });
    expect(late.status).toBe(409);
  });

  it('validates HTTP-client requests: relative paths, approved headers, bounded bodies', () => {
    expect(parseWebHttpRequest({ method: 'GET', path: '/api/employees?page=2' }).path).toBe(
      '/api/employees?page=2',
    );
    const bad = [
      { method: 'GET', path: 'http://169.254.169.254/latest/meta-data/' },
      { method: 'GET', path: '//evil.example/x' },
      { method: 'GET', path: 'api/employees' },
      { method: 'GET', path: '/api/\\..\\x' },
      { method: 'GET', path: '/api/x\r\nHost: evil' },
      { method: 'CONNECT', path: '/' },
      { method: 'TRACE', path: '/' },
      { method: 'GET', path: '/', headers: { Host: 'evil.example' } },
      { method: 'GET', path: '/', headers: { 'X-Forwarded-For': 'a\r\nb' } },
      { method: 'GET', path: '/', headers: { Cookie: 'session=1' } },
      { method: 'POST', path: '/', body: 'x'.repeat(70_000) },
    ];
    for (const request of bad)
      expect(() => parseWebHttpRequest(request), JSON.stringify(request)).toThrow();
    expect(
      parseWebHttpRequest({
        method: 'POST',
        path: '/api/x',
        headers: {
          Authorization: 'Bearer test-admin',
          'Idempotency-Key': 'pay-7f3a',
          'If-Match': '"3"',
        },
        body: '{}',
      }).headers,
    ).toEqual({
      Authorization: 'Bearer test-admin',
      'Idempotency-Key': 'pay-7f3a',
      'If-Match': '"3"',
    });
  });

  it('validates HTTP-client runs: 1 to 20 requests, bounded bodies, requests only in that mode', () => {
    const run = (extra: Record<string, unknown>) => () =>
      parseCreateWebRun({ framework: 'django', files: {}, mode: 'requests', ...extra });
    const get = { method: 'GET', path: '/api/employees' };
    expect(run({ requests: [get] })().requests).toEqual([get]);
    expect(run({})).toThrow(/1 to 20/);
    expect(run({ requests: [] })).toThrow(/1 to 20/);
    expect(run({ requests: Array.from({ length: 21 }, () => get) })).toThrow(/1 to 20/);
    expect(run({ requests: [get, { method: 'GET', path: 'http://x/' }] })).toThrow(/Request 2/);
    expect(run({ requests: [{ method: 'POST', path: '/', body: 'x'.repeat(17_000) }] })).toThrow(
      /16 KB/,
    );
    const big = { method: 'POST', path: '/', body: 'x'.repeat(15_000) };
    expect(run({ requests: [big, big, big, big, big] })).toThrow(/add up/);
    expect(() =>
      parseCreateWebRun({ framework: 'django', files: {}, mode: 'visible', requests: [get] }),
    ).toThrow(/only sent with mode/);
  });

  it('does not reveal other users’ runs; the old session endpoints are gone', async () => {
    const t = api();
    const id = '6b0f1d2e-8c1f-4a33-9a51-2ef1f1f1f1f1';
    expect((await t.call('GET', `/api/web-runs/${id}`)).status).toBe(404);
    expect((await t.call('GET', `/api/web-sessions/${id}`)).status).toBe(404);
    expect(
      (
        await t.call('POST', '/api/web-sessions', {
          challengeId: 'employee-rest-api',
          framework: 'django',
          files: {},
        })
      ).status,
    ).toBe(404);
  });
});

const skip = process.env['PRACSTACK_SKIP_DOCKER_TESTS'] === '1';

describe.skipIf(skip)('web challenges API (real framework runners)', { timeout: 600_000 }, () => {
  const runner = new DockerWebRunner({ maxConcurrent: 2, maxQueue: 20 });

  async function waitForRun(t: TestApi, id: string, user: 'alice' | 'bob' = 'alice') {
    for (let i = 0; i < 600; i++) {
      const res = body<WebRunResponse>(await t.call('GET', `/api/web-runs/${id}`, undefined, user));
      if (res.run.status === 'completed') return res.run;
      await new Promise((r) => setTimeout(r, 500));
    }
    throw new Error('run did not finish');
  }

  it('grades a reference submission as accepted, records progress, and hides it from others', async () => {
    const status = await runner.check(['django']);
    if (!status.ok)
      throw new Error(`${status.message} (set PRACSTACK_SKIP_DOCKER_TESTS=1 to skip)`);
    const t = testApi({ content, webRunner: runner });
    const created = body<WebRunResponse>(
      await t.call('POST', '/api/web-challenges/employee-rest-api/runs', {
        framework: 'django',
        files: reference('django'),
        mode: 'submit',
      }),
    );
    expect((await t.call('GET', `/api/web-runs/${created.run.id}`, undefined, 'bob')).status).toBe(
      404,
    );
    const run = await waitForRun(t, created.run.id);
    expect(run.result?.verdict, JSON.stringify(run.result)).toBe('accepted');
    expect(run.result?.hidden.every((h) => h.passed)).toBe(true);
    // Hidden tests reveal categories only, and submissions return no application output.
    expect(JSON.stringify(run.result?.hidden)).not.toContain('Katherine');
    expect(run.result?.logs).toEqual([]);
    expect(run.progress).toMatchObject({ solved: true, frameworksSolved: ['django'] });
  });

  it('reports compilation errors with file and line, and test failures for the starter', async () => {
    const t = testApi({ content, webRunner: runner });
    const broken = body<WebRunResponse>(
      await t.call('POST', '/api/web-challenges/employee-rest-api/runs', {
        framework: 'django',
        files: {
          'employees/views.py': withRegion(
            'django',
            'employees/views.py',
            'create',
            '        def broken(:',
          ),
        },
        mode: 'visible',
      }),
    );
    const failed = await waitForRun(t, broken.run.id);
    expect(failed.result?.verdict).toBe('compilation-error');
    const parsed = parseRegions(starterFile('django', 'employees/views.py'));
    const line = parsed.ok ? parsed.regions.find((r) => r.id === 'create')?.startLine : undefined;
    expect(failed.result?.diagnostics[0]).toMatchObject({ file: 'employees/views.py', line });
    const starter = body<WebRunResponse>(
      await t.call('POST', '/api/web-challenges/employee-rest-api/runs', {
        framework: 'django',
        files: {},
        mode: 'visible',
      }),
    );
    const result = (await waitForRun(t, starter.run.id)).result;
    expect(result?.verdict).toBe('tests-failed');
    expect(result?.visible.some((v) => !v.passed)).toBe(true);
    expect(result?.hidden).toEqual([]);
  });

  it('sends HTTP-client requests in order to one fresh application, for its owner only', async () => {
    const t = testApi({ content, webRunner: runner });
    const margaret = JSON.stringify({
      name: 'Margaret Hamilton',
      email: 'margaret@example.com',
      department: 'Engineering',
    });
    const created = body<WebRunResponse>(
      await t.call('POST', '/api/web-challenges/employee-rest-api/runs', {
        framework: 'django',
        files: reference('django'),
        mode: 'requests',
        requests: [
          { method: 'GET', path: '/api/employees/1' },
          {
            method: 'POST',
            path: '/api/employees',
            headers: { 'Content-Type': 'application/json' },
            body: margaret,
          },
          { method: 'GET', path: '/api/employees' },
          { method: 'GET', path: '/api/employees/999' },
        ],
      }),
    );
    expect(created.run.mode).toBe('requests');
    // Bob can neither read Alice's run nor its responses.
    expect((await t.call('GET', `/api/web-runs/${created.run.id}`, undefined, 'bob')).status).toBe(
      404,
    );
    const run = await waitForRun(t, created.run.id);
    expect(run.result?.verdict, JSON.stringify(run.result)).toBe('responded');
    const exchanges = run.result?.exchanges ?? [];
    expect(exchanges.map((x) => x.response.status)).toEqual([200, 201, 200, 404]);
    expect(JSON.parse(exchanges[0]?.response.body ?? '')).toMatchObject({ name: 'Ada Lovelace' });
    // The same application served every request: the employee created by request 2 is listed.
    expect(exchanges[2]?.response.body).toContain('Margaret Hamilton');
    expect(exchanges[1]?.request.method).toBe('POST');
    expect(run.result?.logs.length).toBeGreaterThan(0);
    // Not graded and never an attempt.
    expect(run.result?.visible).toEqual([]);
    expect(run.progress).toBeUndefined();
    expect(
      body<WebProgressResponse>(await t.call('GET', '/api/web-challenges/progress')).challenges,
    ).toEqual([]);
  });

  it('enforces one running application per user and the daily quota', async () => {
    const t = testApi({
      content,
      webRunner: runner,
      webPolicy: {
        executionsPerDay: { free: 2, pro: 10 },
        concurrentPerUser: 1,
      },
    });
    const start = () =>
      t.call('POST', '/api/web-challenges/employee-rest-api/runs', {
        framework: 'django',
        files: {},
        mode: 'visible',
      });
    const first = body<WebRunResponse>(await start());
    expect((await start()).status).toBe(409);
    await waitForRun(t, first.run.id);
    const second = body<WebRunResponse>(await start());
    await waitForRun(t, second.run.id);
    expect((await start()).status).toBe(429);
    expect(body<WebUsageResponse>(await t.call('GET', '/api/me/web-usage')).executionsUsed).toBe(2);
  });
});
