import type { QuestionSource } from '@pracstack/content-model';
import { generatedOutputs } from '../generated';

/**
 * Generated versions of the HTTP error-handling output questions (see
 * ../generated.ts). Requests are simulated with `throwError`, `of` and `defer`
 * (synchronous, or with the short timers the hand-written questions use), and
 * each `render` follows RxJS's rules step by step: `catchError` replaces the
 * rest of the stream it sits on, `retry` resubscribes the whole source. The
 * build runs every program with the real RxJS and fails on any difference.
 */

const tagged =
  (letter: string) =>
  (q: QuestionSource): QuestionSource => ({ ...q, id: q.id.replace('-gen-', `-gen-${letter}`) });

const HTTP_ERROR = "import { HttpErrorResponse } from '@angular/common/http';";
const rxImports = (names: readonly string[]) =>
  `import { ${[...new Set(names)].sort((a, b) => (a === 'EMPTY' ? -1 : b === 'EMPTY' ? 1 : a.localeCompare(b))).join(', ')} } from 'rxjs';`;
const list = (items: readonly string[]): string =>
  items.length <= 1
    ? (items[0] ?? '')
    : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;

const SERVER = [500, 502, 503, 504] as const;
const CLIENT = [400, 401, 403, 404] as const;

// ---------------------------------------------------------------- catchError

type Handler = 'fallback' | 'empty' | 'rethrow';
const HANDLER_CODE: Record<Handler, string> = {
  fallback: 'of(0)',
  empty: 'EMPTY',
  rethrow: "throwError(() => new Error('failed'))",
};

const CATCH_EXCLUDE = ['next 0\ncomplete', 'error Not found', 'complete'];
const RETRY_EXCLUDE = ['fallback 3', 'failed 404 1', 'ok 2'];
const PLACEMENT_EXCLUDE = ['item 1\nfailed', 'item 1\nfailed 2\nitem 3'];

export const httpStatesGenerated: readonly QuestionSource[] = [
  // Values before the error get through; the handler decides how the stream ends.
  ...generatedOutputs({
    family: 'ng-http-states-catch',
    difficulty: 3,
    language: 'typescript',
    hints: [
      '`catchError` replaces the failed stream with the one it returns: a value, `EMPTY`, or another error.',
    ],
    count: 7,
    exclude: CATCH_EXCLUDE,
    params: (r) => {
      const [ok, bad] = r.sample(['fallback', 'empty', 'rethrow'] as const, 2) as [
        Handler,
        Handler,
      ];
      const server = r.chance(0.5);
      return {
        items: Array.from({ length: r.int(0, 2) }, (_, i) => i + r.int(1, 3) * 10),
        status: server ? r.pick(SERVER) : r.pick(CLIENT),
        ok,
        bad,
      };
    },
    render: ({ items, status, ok, bad }) => {
      const handler = status >= 500 ? ok : bad;
      const out = items.map((n) => `next ${n}`);
      if (handler === 'fallback') out.push('next 0', 'complete');
      else if (handler === 'empty') out.push('complete');
      else out.push('error failed');
      const source = items.length
        ? `concat(of(${items.join(', ')}), throwError(() => new HttpErrorResponse({ status: ${status} })))`
        : `throwError(() => new HttpErrorResponse({ status: ${status} }))`;
      const names = [
        'catchError',
        'throwError',
        ...(items.length ? ['concat', 'of'] : []),
        ...[ok, bad].flatMap((h) => (h === 'fallback' ? ['of'] : h === 'empty' ? ['EMPTY'] : [])),
      ];
      const effect: Record<Handler, string> = {
        fallback: '`of(0)` emits a fallback 0 and completes',
        empty: '`EMPTY` completes without a value, so the error is swallowed',
        rethrow: 'the new `Error` reaches the `error` callback instead of the HTTP error',
      };
      return {
        code: `${HTTP_ERROR}
${rxImports(names)}

${source}
  .pipe(
    catchError((e: HttpErrorResponse) =>
      e.status >= 500 ? ${HANDLER_CODE[ok]} : ${HANDLER_CODE[bad]},
    ),
  )
  .subscribe({
    next: (v) => console.log('next', v),
    error: (e: Error) => console.log('error', e.message),
    complete: () => console.log('complete'),
  });`,
        output: out.join('\n'),
        why: `${
          items.length
            ? `${list(items.map(String))} ${items.length === 1 ? 'is' : 'are'} emitted before the error, so ${items.length === 1 ? 'it gets' : 'they get'} through. `
            : ''
        }The status is ${status}, ${status >= 500 ? 'at least' : 'below'} 500, so \`catchError\` returns \`${HANDLER_CODE[handler]}\`: ${effect[handler]}.`,
      };
    },
  }).map(tagged('h')),

  // Operators after catchError also process the fallback; operators before it do not.
  ...generatedOutputs({
    family: 'ng-http-states-catch',
    difficulty: 4,
    language: 'typescript',
    hints: [
      'The fallback from `catchError` goes through the operators after it, but not through those before it.',
    ],
    count: 7,
    exclude: CATCH_EXCLUDE,
    params: (r) => ({
      items: Array.from({ length: r.int(1, 2) }, () => r.int(4, 9)),
      k: r.int(2, 5),
      j: r.int(1, 9),
      fallback: r.int(0, 3),
      at: r.int(0, 2),
      status: r.pick([...SERVER, ...CLIENT]),
    }),
    render: ({ items, k, j, fallback, at, status }) => {
      const times = (n: number) => n * k;
      const plus = (n: number) => n + j;
      const value = (n: number) => plus(times(n));
      const fb = at === 0 ? plus(times(fallback)) : at === 1 ? plus(fallback) : fallback;
      const ops = [`map((n) => n * ${k})`, `map((n) => n + ${j})`];
      ops.splice(at, 0, `catchError(() => of(${fallback}))`);
      const out = [...items.map(value), fb].map(String);
      const route =
        at === 0
          ? `goes through both maps: ${fallback} × ${k} + ${j} = ${fb}`
          : at === 1
            ? `skips the first map and only gets + ${j}: ${fallback} + ${j} = ${fb}`
            : `comes after both maps, so it stays ${fallback}`;
      return {
        code: `${HTTP_ERROR}
import { catchError, concat, map, of, throwError } from 'rxjs';

concat(of(${items.join(', ')}), throwError(() => new HttpErrorResponse({ status: ${status} })))
  .pipe(
    ${ops.join(',\n    ')},
  )
  .subscribe((v) => console.log(v));`,
        output: out.join('\n'),
        why: `${items.map((n) => `${n} × ${k} + ${j} = ${value(n)}`).join(', ')}. Then the error reaches \`catchError\`, and its fallback ${fallback} ${route}.`,
      };
    },
  }).map(tagged('m')),

  // ---------------------------------------------------------------- retry
  // retry(n): one attempt plus up to n retries, synchronously.
  ...generatedOutputs({
    family: 'ng-http-states-retry',
    difficulty: 4,
    language: 'typescript',
    hints: ['`retry(n)` makes up to n more attempts after the first one fails.'],
    count: 7,
    exclude: RETRY_EXCLUDE,
    params: (r) => ({
      okAt: r.int(2, 6),
      count: r.int(1, 4),
      status: r.pick(SERVER),
      fallback: r.chance(0.4),
    }),
    render: ({ okAt, count, status, fallback }) => {
      const succeeds = okAt - 1 <= count;
      const attempts = succeeds ? okAt : count + 1;
      const output = succeeds
        ? `ok ${attempts}`
        : fallback
          ? `cached ${attempts}`
          : `error ${status} ${attempts}`;
      return {
        code: `${HTTP_ERROR}
import { ${fallback ? 'catchError, ' : ''}defer, of, retry, throwError } from 'rxjs';

let attempts = 0;
const request$ = defer(() => {
  attempts++;
  return attempts < ${okAt} ? throwError(() => new HttpErrorResponse({ status: ${status} })) : of('ok');
});

request$${fallback ? `.pipe(retry(${count}), catchError(() => of('cached')))` : `.pipe(retry(${count}))`}.subscribe({
  next: (v) => console.log(v, attempts),
  error: (e: HttpErrorResponse) => console.log('error', e.status, attempts),
});`,
        output,
        why: succeeds
          ? `${okAt === 2 ? 'Attempt 1 fails' : okAt === 3 ? 'Attempts 1 and 2 fail' : `Attempts 1 to ${okAt - 1} fail`} and attempt ${okAt} succeeds, which needs ${okAt - 1} ${okAt - 1 === 1 ? 'retry' : 'retries'}: within \`retry(${count})\`, so the subscriber only sees \`ok\` after ${attempts} attempts.`
          : `Success would need ${okAt - 1} retries, but \`retry(${count})\` allows only ${count}: after ${attempts} failed attempts the error ${fallback ? "reaches `catchError`, which supplies `'cached'`" : `reaches the \`error\` callback with status ${status}`}.`,
      };
    },
  }).map(tagged('n')),

  // retry with a delay function: server errors are retried, client errors end it at once.
  ...generatedOutputs({
    family: 'ng-http-states-retry',
    difficulty: 5,
    language: 'typescript',
    hints: ['The `delay` function decides per error: a timer means retry, an error means stop.'],
    count: 7,
    exclude: RETRY_EXCLUDE,
    params: (r) => {
      const statuses = Array.from({ length: r.int(1, 3) }, () =>
        r.chance(0.65) ? r.pick(SERVER) : r.pick(CLIENT),
      );
      return { statuses, count: r.int(1, 3) };
    },
    render: ({ statuses, count }) => {
      let attempts = 0;
      let retries = 0;
      let result: string;
      const notes: string[] = [];
      for (;;) {
        const status = statuses[attempts++];
        if (status === undefined) {
          result = 'ok';
          notes.push(`attempt ${attempts} succeeds`);
          break;
        }
        if (retries >= count) {
          result = `failed ${status}`;
          notes.push(
            `attempt ${attempts} fails with ${status}, and ${count === 1 ? 'the one retry is' : count === 2 ? 'both retries are' : `all ${count} retries are`} used up`,
          );
          break;
        }
        if (status < 500) {
          result = `failed ${status}`;
          notes.push(
            `attempt ${attempts} fails with ${status}, a client error, so \`delay\` returns an error and retrying stops`,
          );
          break;
        }
        retries++;
        notes.push(`attempt ${attempts} fails with ${status}, so it retries after 10 ms`);
      }
      return {
        code: `${HTTP_ERROR}
import { catchError, defer, of, retry, throwError, timer } from 'rxjs';

const statuses = [${statuses.join(', ')}];
let attempts = 0;
const request$ = defer(() => {
  const status = statuses[attempts++];
  return status ? throwError(() => new HttpErrorResponse({ status })) : of('ok');
});

request$
  .pipe(
    retry({
      count: ${count},
      delay: (e: HttpErrorResponse) => (e.status >= 500 ? timer(10) : throwError(() => e)),
    }),
    catchError((e: HttpErrorResponse) => of('failed ' + e.status)),
  )
  .subscribe((v) => console.log(v, attempts));`,
        interesting: attempts >= 2,
        output: `${result} ${attempts}`,
        why: `Each attempt takes the next status from the list (past its end the request succeeds). ${notes
          .map((n) => n.charAt(0).toUpperCase() + n.slice(1))
          .join('. ')}.`,
      };
    },
  }).map(tagged('d')),

  // retry resubscribes from the start: values emitted before the error repeat.
  ...generatedOutputs({
    family: 'ng-http-states-retry',
    difficulty: 5,
    language: 'typescript',
    hints: [
      '`retry` subscribes to the source again from the start, so values emitted before the error come again.',
    ],
    count: 7,
    exclude: RETRY_EXCLUDE,
    params: (r) => {
      const items = r.sample(['page 1', 'header', 'cached', 'row 1', 'draft'], r.int(1, 2));
      return { items, count: r.int(1, 2), okAt: r.int(2, 4) };
    },
    render: ({ items, count, okAt }) => {
      const succeeds = okAt - 1 <= count;
      const attempts = succeeds ? okAt : count + 1;
      const out: string[] = [];
      for (let a = 1; a <= attempts; a++) out.push(...items);
      out.push(succeeds ? `done ${attempts}` : `error ${attempts}`);
      const args = items.map((s) => `'${s}'`).join(', ');
      return {
        code: `${HTTP_ERROR}
import { concat, defer, of, retry, throwError } from 'rxjs';

let attempts = 0;
const request$ = defer(() => {
  attempts++;
  return attempts < ${okAt}
    ? concat(of(${args}), throwError(() => new HttpErrorResponse({ status: 503 })))
    : of(${args});
});

request$.pipe(retry(${count})).subscribe({
  next: (v) => console.log(v),
  error: () => console.log('error', attempts),
  complete: () => console.log('done', attempts),
});`,
        output: out.join('\n'),
        why: `Every attempt emits ${list(items.map((s) => `'${s}'`))} again, because \`retry\` subscribes to the source from the start. ${
          succeeds
            ? `Attempt ${okAt} completes without an error (${okAt - 1} of ${count} ${count === 1 ? 'retry' : 'retries'} used), so the values appear ${attempts} times and then \`done ${attempts}\`.`
            : `${attempts === 2 ? 'Both' : `All ${attempts}`} attempts fail (\`retry(${count})\` allows ${count} ${count === 1 ? 'retry' : 'retries'}), so the values appear ${attempts} times and then the error arrives.`
        }`,
      };
    },
  }).map(tagged('r')),

  // ---------------------------------------------------------------- where catchError sits
  ...generatedOutputs({
    family: 'ng-http-states-catch-placement',
    difficulty: 5,
    language: 'typescript',
    hints: [
      '`catchError` on the outer stream ends it; inside the flattening operator it handles each request on its own.',
    ],
    count: 8,
    exclude: PLACEMENT_EXCLUDE,
    params: (r) => {
      const ids = Array.from({ length: r.int(3, 4) }, (_, i) => i + 1);
      const failing = r.sample(ids.slice(0, -1), r.int(1, 2)).sort((a, b) => a - b);
      return {
        ids,
        failing,
        mode: r.pick(['outer', 'inner', 'innerEmpty'] as const),
        op: r.pick(['switchMap', 'concatMap', 'mergeMap'] as const),
        label: r.pick(['item', 'user', 'order']),
      };
    },
    render: ({ ids, failing, mode, op, label }) => {
      const out: string[] = [];
      for (const id of ids) {
        if (!failing.includes(id)) out.push(`${label} ${id}`);
        else if (mode === 'outer') {
          out.push('failed');
          break;
        } else if (mode === 'inner') out.push(`failed ${id}`);
      }
      const inner =
        mode === 'outer'
          ? `${op}((id) => load(id)),\n    catchError(() => of('failed')),`
          : `${op}((id) => load(id).pipe(catchError(() => ${mode === 'inner' ? "of('failed ' + id)" : 'EMPTY'}))),`;
      const first = failing[0]!;
      const why =
        mode === 'outer'
          ? `The error for id ${first} reaches the outer stream, so \`catchError\` replaces the whole rest of it with \`failed\`: ${list(ids.filter((i) => i > first).map(String))} ${ids.filter((i) => i > first).length === 1 ? 'is' : 'are'} never loaded.`
          : mode === 'inner'
            ? `\`catchError\` inside \`${op}\` handles each request on its own: ${list(failing.map(String))} ${failing.length === 1 ? 'becomes' : 'become'} a \`failed\` line and the outer stream goes on.`
            : `\`catchError\` inside \`${op}\` turns each failed request into \`EMPTY\`, so ${list(failing.map((i) => `id ${i}`))} ${failing.length === 1 ? 'is' : 'are'} silently skipped and the other ids still load.`;
      return {
        code: `${HTTP_ERROR}
import { ${mode === 'innerEmpty' ? 'EMPTY, ' : ''}catchError, from, ${op}, of, throwError } from 'rxjs';

const failing = [${failing.join(', ')}];
const load = (id: number) =>
  failing.includes(id)
    ? throwError(() => new HttpErrorResponse({ status: 500 }))
    : of('${label} ' + id);

from([${ids.join(', ')}])
  .pipe(
    ${inner}
  )
  .subscribe((v) => console.log(v));`,
        output: out.join('\n'),
        why,
      };
    },
  }).map(tagged('p')),

  // Placement decides what a reduce sees: every value, a partial total, or nothing.
  ...generatedOutputs({
    family: 'ng-http-states-catch-placement',
    difficulty: 5,
    language: 'typescript',
    hints: ['An outer `catchError` ends the stream, and operators after it only see its fallback.'],
    count: 7,
    exclude: PLACEMENT_EXCLUDE,
    params: (r) => {
      const ids = Array.from({ length: r.int(3, 4) }, (_, i) => i + 1);
      const failing = r.pick(ids.slice(0, -1));
      const mode = r.pick(['inner', 'before', 'after'] as const);
      // A failure on the first id leaves nothing to add up before it.
      if (mode === 'before' && failing === 1) return undefined;
      return { ids, failing, price: r.int(2, 9), mode };
    },
    render: ({ ids, failing, price, mode }) => {
      const value = (id: number) => id * price;
      const before = ids.filter((i) => i < failing);
      const loads = mode === 'inner' ? ids.length : failing;
      const ok = ids.filter((i) => i !== failing);
      const total =
        mode === 'inner'
          ? ok.reduce((t, i) => t + value(i), 0)
          : mode === 'before'
            ? before.reduce((t, i) => t + value(i), 0)
            : -1;
      const ops =
        mode === 'inner'
          ? [
              'concatMap((id) => load(id).pipe(catchError(() => of(0))))',
              'reduce((t, n) => t + n, 0)',
            ]
          : mode === 'before'
            ? ['concatMap(load)', 'catchError(() => of(0))', 'reduce((t, n) => t + n, 0)']
            : ['concatMap(load)', 'reduce((t, n) => t + n, 0)', 'catchError(() => of(-1))'];
      const sum = (xs: number[]) =>
        xs.length
          ? `${xs.map(value).join(' + ')}${xs.length > 1 ? ` = ${xs.reduce((t, i) => t + value(i), 0)}` : ''}`
          : '0';
      const why =
        mode === 'inner'
          ? `The inner \`catchError\` turns the failed id ${failing} into 0 and the stream goes on: all ${ids.length} ids are loaded and the total is ${sum(ok)}.`
          : mode === 'before'
            ? `Id ${failing} fails after ${failing} loads. \`catchError\` before \`reduce\` ends the stream with a 0, so \`reduce\` completes normally with the values so far: ${sum(before)}.`
            : `Id ${failing} fails after ${failing} ${failing === 1 ? 'load' : 'loads'}. The error passes \`reduce\`, which never emits a total, and \`catchError\` after it supplies -1.`;
      return {
        code: `${HTTP_ERROR}
import { catchError, concatMap, from, of, reduce, throwError } from 'rxjs';

let loads = 0;
const load = (id: number) => {
  loads++;
  return id === ${failing}
    ? throwError(() => new HttpErrorResponse({ status: 500 }))
    : of(id * ${price});
};

from([${ids.join(', ')}])
  .pipe(
    ${ops.join(',\n    ')},
  )
  .subscribe((total) => console.log('total', total, 'loads', loads));`,
        output: `total ${total} loads ${loads}`,
        why,
      };
    },
  }).map(tagged('t')),
];
