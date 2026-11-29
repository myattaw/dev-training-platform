import type {
  MockApiSpec,
  MockBehavior,
  MockCollection,
  MockRequestRecord,
} from '@pracstack/content-model';

/**
 * The deterministic mock REST API of frontend challenges (MockApiSpec in
 * @pracstack/content-model documents the behavior). Pure and synchronous: it
 * computes a response and how long to wait; the caller delays and delivers
 * it. The same code serves:
 *
 * - the trusted browser probe (graded runs; it intercepts the page's requests
 *   at the network level, so page code cannot change the records it keeps);
 * - the workspace preview (inside the learner's sandboxed preview frame, where
 *   it only affects the learner's own preview).
 *
 * State lives in one instance: create a new one per test or preview load.
 * Never makes network requests.
 */

export interface MockRequest {
  readonly method: string;
  /** Path with or without the query string. */
  readonly url: string;
  /** Raw body text, if any. */
  readonly body?: string | null;
  /** Request headers (any case); recorded without the browser's own defaults. */
  readonly headers?: Readonly<Record<string, string>>;
}

/** Headers every browser request has (not set by application code): not recorded. */
const BROWSER_HEADERS = new Set([
  'accept',
  'accept-encoding',
  'accept-language',
  'connection',
  'content-length',
  'cookie',
  'host',
  'origin',
  'referer',
  'user-agent',
]);

function appHeaders(headers: Readonly<Record<string, string>> | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [name, value] of Object.entries(headers ?? {}).slice(0, 50)) {
    const n = name.toLowerCase();
    if (BROWSER_HEADERS.has(n) || n.startsWith('sec-')) continue;
    out[n.slice(0, 100)] = String(value).slice(0, 1000);
  }
  return out;
}

export interface MockResponse {
  readonly status: number;
  /** JSON-serializable body; undefined for 204. */
  readonly body?: unknown;
  readonly latencyMs: number;
  /** Index into `requests()` of this request's record. */
  readonly record: number;
}

/** Limits that keep a misbehaving page from growing the mock without bound. */
export const MOCK_LIMITS = {
  maxRecordsPerCollection: 1000,
  maxRequestsLogged: 500,
  maxBodyBytes: 64 * 1024,
} as const;

type Item = Record<string, unknown>;

interface Collection {
  readonly spec: MockCollection;
  items: Item[];
  nextId: number;
}

const RESERVED = new Set(['q', 'page', 'pageSize', 'sort', 'order']);

export class MockApi {
  private readonly collections = new Map<string, Collection>();
  private readonly uses = new Map<MockBehavior, number>();
  private readonly log: MockRequestRecord[] = [];

  constructor(private readonly spec: MockApiSpec) {
    for (const c of spec.collections) {
      const items = c.items.map((i) => structuredClone(i) as Item);
      const maxId = Math.max(0, ...items.map((i) => Number(i['id']) || 0));
      this.collections.set(c.name, { spec: c, items, nextId: maxId + 1 });
    }
  }

  /** Whether a URL path is the mock API's (the caller serves everything else from the app). */
  handles(path: string): boolean {
    const p = stripQuery(path);
    return p === this.spec.basePath || p.startsWith(`${this.spec.basePath}/`);
  }

  /** Requests so far, oldest first (bounded). */
  requests(): readonly MockRequestRecord[] {
    return this.log;
  }

  /** Marks a request as cancelled by the page before its response arrived. */
  markAborted(record: number): void {
    const r = this.log[record];
    if (r) this.log[record] = { ...withoutStatus(r), aborted: true };
  }

  /** Marks a request's response as delivered. */
  markDelivered(record: number, status: number): void {
    const r = this.log[record];
    if (r && !r.aborted) this.log[record] = { ...r, status };
  }

  handle(request: MockRequest): MockResponse {
    const method = request.method.toUpperCase();
    const [rawPath, rawQuery = ''] = splitUrl(request.url);
    const path = normalizePath(rawPath);
    const query = Object.fromEntries(new URLSearchParams(rawQuery));
    const bodyText = (request.body ?? '').slice(0, MOCK_LIMITS.maxBodyBytes);
    let body: unknown;
    let bodyIsJson = true;
    if (bodyText !== '') {
      try {
        body = JSON.parse(bodyText);
      } catch {
        body = bodyText;
        bodyIsJson = false;
      }
    }
    if (this.log.length >= MOCK_LIMITS.maxRequestsLogged) this.log.shift();
    const headers = appHeaders(request.headers);
    this.log.push({
      method,
      path,
      query,
      ...(bodyText !== '' ? { body } : {}),
      ...(Object.keys(headers).length > 0 ? { headers } : {}),
    });
    const record = this.log.length - 1;

    const behavior = this.behaviorFor(method, path, query);
    const latencyMs = Math.max(
      0,
      Math.min(10_000, behavior?.latencyMs ?? this.spec.latencyMs ?? 0),
    );
    if (behavior && behavior.status !== undefined) {
      return { status: behavior.status, body: behavior.body, latencyMs, record };
    }
    const result = this.rest(method, path, query, body, bodyIsJson);
    return { ...result, latencyMs, record };
  }

  private behaviorFor(
    method: string,
    path: string,
    query: Readonly<Record<string, string>>,
  ): MockBehavior | undefined {
    for (const b of this.spec.behaviors ?? []) {
      if (b.method && b.method !== method) continue;
      if (!pathMatches(b.path, path)) continue;
      if (Object.entries(b.query ?? {}).some(([k, v]) => query[k] !== v)) continue;
      const used = this.uses.get(b) ?? 0;
      if (b.times !== undefined && used >= b.times) continue;
      this.uses.set(b, used + 1);
      return b;
    }
    return undefined;
  }

  private rest(
    method: string,
    path: string,
    query: Readonly<Record<string, string>>,
    body: unknown,
    bodyIsJson: boolean,
  ): { status: number; body?: unknown } {
    const rest = path.slice(this.spec.basePath.length).split('/').filter(Boolean);
    const [name, idText, ...extra] = rest;
    const collection = name !== undefined ? this.collections.get(name) : undefined;
    if (!collection || extra.length > 0) return notFound('No such API route.');
    if (idText === undefined) {
      if (method === 'GET') return { status: 200, body: this.list(collection, query) };
      if (method === 'POST') return this.create(collection, body, bodyIsJson);
      return { status: 405, body: { message: `${method} is not allowed here.` } };
    }
    const id = Number(idText);
    const index = Number.isInteger(id) ? collection.items.findIndex((i) => i['id'] === id) : -1;
    if (index < 0) return notFound(`No ${singular(collection.spec.name)} with id ${idText}.`);
    const current = collection.items[index] as Item;
    switch (method) {
      case 'GET':
        return { status: 200, body: structuredClone(current) };
      case 'PUT':
      case 'PATCH': {
        if (!bodyIsJson || !isObject(body)) return badJson();
        const next: Item =
          method === 'PUT' ? { ...(body as Item), id } : { ...current, ...(body as Item), id };
        const problem = this.check(collection, next, id);
        if (problem) return problem;
        collection.items[index] = next;
        return { status: 200, body: structuredClone(next) };
      }
      case 'DELETE':
        collection.items.splice(index, 1);
        return { status: 204 };
      default:
        return { status: 405, body: { message: `${method} is not allowed here.` } };
    }
  }

  private list(c: Collection, query: Readonly<Record<string, string>>): unknown {
    let items = c.items;
    for (const [key, value] of Object.entries(query)) {
      if (RESERVED.has(key) || value === '') continue;
      items = items.filter((i) => String(i[key] ?? '').toLowerCase() === value.toLowerCase());
    }
    const q = (query['q'] ?? '').trim().toLowerCase();
    if (q) {
      items = items.filter((i) =>
        Object.entries(i).some(
          ([k, v]) =>
            typeof v === 'string' &&
            (c.spec.searchFields ? c.spec.searchFields.includes(k) : true) &&
            v.toLowerCase().includes(q),
        ),
      );
    }
    const sort = query['sort'];
    if (sort) {
      const dir = query['order'] === 'desc' ? -1 : 1;
      items = [...items].sort((a, b) => compare(a[sort], b[sort]) * dir);
    }
    const copy = items.map((i) => structuredClone(i));
    if (query['page'] === undefined) return copy;
    const page = Math.max(1, Math.floor(Number(query['page'])) || 1);
    const pageSize = Math.min(100, Math.max(1, Math.floor(Number(query['pageSize'])) || 10));
    return {
      items: copy.slice((page - 1) * pageSize, page * pageSize),
      total: copy.length,
      page,
      pageSize,
    };
  }

  private create(
    c: Collection,
    body: unknown,
    bodyIsJson: boolean,
  ): { status: number; body?: unknown } {
    if (!bodyIsJson || !isObject(body)) return badJson();
    if (c.items.length >= MOCK_LIMITS.maxRecordsPerCollection) {
      return { status: 507, body: { message: 'The mock API is full.' } };
    }
    const item: Item = { ...(body as Item), id: c.nextId };
    const problem = this.check(c, item, item['id'] as number);
    if (problem) return problem;
    c.nextId++;
    c.items.push(item);
    return { status: 201, body: structuredClone(item) };
  }

  /** Required and unique fields. */
  private check(
    c: Collection,
    item: Item,
    id: number,
  ): { status: number; body: unknown } | undefined {
    const errors: Record<string, string[]> = {};
    for (const field of c.spec.required ?? []) {
      const v = item[field];
      if (v === undefined || v === null || (typeof v === 'string' && v.trim() === '')) {
        errors[field] = [`${label(field)} is required.`];
      }
    }
    if (Object.keys(errors).length > 0) {
      return { status: 400, body: { message: 'Validation failed.', errors } };
    }
    for (const field of c.spec.unique ?? []) {
      const v = String(item[field] ?? '').toLowerCase();
      if (v && c.items.some((o) => o['id'] !== id && String(o[field] ?? '').toLowerCase() === v)) {
        return {
          status: 409,
          body: { message: `A record with this ${label(field)} already exists.` },
        };
      }
    }
    return undefined;
  }
}

function splitUrl(url: string): [string, string?] {
  let u = url;
  const scheme = /^[a-z]+:\/\/[^/]+/i.exec(u);
  if (scheme) u = u.slice(scheme[0].length) || '/';
  const hash = u.indexOf('#');
  if (hash >= 0) u = u.slice(0, hash);
  const q = u.indexOf('?');
  return q >= 0 ? [u.slice(0, q), u.slice(q + 1)] : [u];
}

const stripQuery = (url: string): string => normalizePath(splitUrl(url)[0]);

function normalizePath(path: string): string {
  const p = `/${path.split('/').filter(Boolean).join('/')}`;
  return p;
}

function pathMatches(pattern: string, path: string): boolean {
  const a = normalizePath(pattern).split('/');
  const b = path.split('/');
  return a.length === b.length && a.every((seg, i) => seg.startsWith(':') || seg === b[i]);
}

function compare(a: unknown, b: unknown): number {
  if (typeof a === 'number' && typeof b === 'number') return a - b;
  return String(a ?? '').localeCompare(String(b ?? ''), 'en', { sensitivity: 'base' });
}

const isObject = (v: unknown): boolean => !!v && typeof v === 'object' && !Array.isArray(v);
const notFound = (message: string) => ({ status: 404, body: { message } });
const badJson = () => ({
  status: 400,
  body: { message: 'The request body must be a JSON object.' },
});
const singular = (name: string) => (name.endsWith('s') ? name.slice(0, -1) : name);
const label = (field: string) =>
  field.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/^./, (c) => c.toUpperCase());

function withoutStatus(r: MockRequestRecord): MockRequestRecord {
  const rest = { ...r };
  delete (rest as { status?: number }).status;
  return rest;
}
