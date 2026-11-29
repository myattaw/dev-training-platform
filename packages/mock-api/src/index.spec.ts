import type { MockApiSpec } from '@pracstack/content-model';
import { describe, expect, it } from 'vitest';
import { MockApi } from './index';

const spec: MockApiSpec = {
  basePath: '/api',
  latencyMs: 100,
  collections: [
    {
      name: 'employees',
      required: ['name', 'email'],
      unique: ['email'],
      items: [
        { id: 1, name: 'Ada Lovelace', email: 'ada@example.com', department: 'Engineering' },
        { id: 2, name: 'Grace Hopper', email: 'grace@example.com', department: 'Engineering' },
        { id: 3, name: 'Alan Turing', email: 'alan@example.com', department: 'Research' },
      ],
    },
  ],
  behaviors: [
    {
      method: 'GET',
      path: '/api/employees/:id',
      query: { fail: '1' },
      status: 500,
      body: { message: 'boom' },
      times: 1,
    },
  ],
};

describe('MockApi', () => {
  it('lists, filters, searches, sorts and pages', () => {
    const api = new MockApi(spec);
    expect((api.handle({ method: 'GET', url: '/api/employees' }).body as unknown[]).length).toBe(3);
    expect(api.handle({ method: 'GET', url: '/api/employees?department=research' }).body).toEqual([
      { id: 3, name: 'Alan Turing', email: 'alan@example.com', department: 'Research' },
    ]);
    const search = api.handle({ method: 'GET', url: 'http://x.test/api/employees?q=GRACE' });
    expect((search.body as { id: number }[]).map((e) => e.id)).toEqual([2]);
    const sorted = api.handle({ method: 'GET', url: '/api/employees?sort=name&order=desc' });
    expect((sorted.body as { name: string }[]).map((e) => e.name)[0]).toBe('Grace Hopper');
    expect(api.handle({ method: 'GET', url: '/api/employees?page=2&pageSize=2' }).body).toEqual({
      items: [{ id: 3, name: 'Alan Turing', email: 'alan@example.com', department: 'Research' }],
      total: 3,
      page: 2,
      pageSize: 2,
    });
    expect(api.handle({ method: 'GET', url: '/api/employees' }).latencyMs).toBe(100);
  });

  it('creates, validates, conflicts, updates and deletes', () => {
    const api = new MockApi(spec);
    expect(
      api.handle({ method: 'POST', url: '/api/employees', body: '{"name":"","email":"x@y.z"}' }),
    ).toMatchObject({
      status: 400,
      body: { errors: { name: ['Name is required.'] } },
    });
    expect(
      api.handle({
        method: 'POST',
        url: '/api/employees',
        body: '{"name":"Ada","email":"ADA@example.com"}',
      }).status,
    ).toBe(409);
    expect(api.handle({ method: 'POST', url: '/api/employees', body: 'nope' }).status).toBe(400);
    const created = api.handle({
      method: 'POST',
      url: '/api/employees',
      body: '{"name":"Katherine Johnson","email":"kj@example.com"}',
    });
    expect(created).toMatchObject({ status: 201, body: { id: 4, name: 'Katherine Johnson' } });
    expect(
      api.handle({ method: 'PATCH', url: '/api/employees/4', body: '{"department":"Flight"}' })
        .body,
    ).toMatchObject({
      id: 4,
      department: 'Flight',
      name: 'Katherine Johnson',
    });
    expect(api.handle({ method: 'GET', url: '/api/employees/99' }).status).toBe(404);
    expect(api.handle({ method: 'DELETE', url: '/api/employees/4' }).status).toBe(204);
    expect(api.handle({ method: 'GET', url: '/api/employees/4' }).status).toBe(404);
    expect(api.handle({ method: 'GET', url: '/api/unknown' }).status).toBe(404);
  });

  it('applies behaviors a limited number of times and logs requests', () => {
    const api = new MockApi(spec);
    expect(api.handle({ method: 'GET', url: '/api/employees/1?fail=1' }).status).toBe(500);
    expect(api.handle({ method: 'GET', url: '/api/employees/1?fail=1' }).status).toBe(200);
    const r = api.handle({ method: 'GET', url: '/api/employees/2' });
    api.markAborted(r.record);
    expect(api.requests().map((x) => [x.method, x.path, x.query, x.aborted ?? false])).toEqual([
      ['GET', '/api/employees/1', { fail: '1' }, false],
      ['GET', '/api/employees/1', { fail: '1' }, false],
      ['GET', '/api/employees/2', {}, true],
    ]);
    expect(api.handles('/api/employees?x=1')).toBe(true);
    expect(api.handles('/main.js')).toBe(false);
  });

  it('keeps instances independent (state resets per test)', () => {
    const a = new MockApi(spec);
    a.handle({ method: 'DELETE', url: '/api/employees/1' });
    const b = new MockApi(spec);
    expect((b.handle({ method: 'GET', url: '/api/employees' }).body as unknown[]).length).toBe(3);
  });
});
