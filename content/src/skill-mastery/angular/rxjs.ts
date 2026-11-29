import type { QuestionSource } from '@pracstack/content-model';
import {
  blankFamily,
  choiceFamilyFor,
  compilesFamily,
  logsFamily,
  multiSelectFamily,
  ngCompilesFamily,
  ngTypes,
  outputFamily,
  renderFamily,
  scenarioFamily,
  throwsFamily,
  typeFamily,
} from './builders';
import { pick, signalFamilies } from './families';

const OPS = ['`switchMap`', '`mergeMap`', '`concatMap`', '`exhaustMap`'];
const others = (correct: string) => OPS.filter((o) => o !== correct);

// ---------------------------------------------------------------- Observables, subscriptions and basic operators

export const basics: readonly QuestionSource[] = [
  ...outputFamily(
    'ng-rxjs-basics-lazy',
    1,
    [
      'An observable is a recipe: the function inside runs when someone subscribes, once per subscriber.',
    ],
    [
      {
        key: 'subscribe-order',
        code: `import { Observable } from 'rxjs';

const numbers$ = new Observable<number>((subscriber) => {
  console.log('producer runs');
  subscriber.next(1);
  subscriber.complete();
});
console.log('before');
numbers$.subscribe((n) => console.log(n));
console.log('after');`,
        output: 'before\nproducer runs\n1\nafter',
        why: 'Creating the observable runs nothing. The producer runs when `subscribe` is called, and because it emits synchronously, `1` is printed before `after`.',
      },
      {
        key: 'two-subscribers',
        code: `import { Observable } from 'rxjs';

const numbers$ = new Observable<number>((subscriber) => {
  console.log('producer runs');
  subscriber.next(1);
});
numbers$.subscribe((n) => console.log(n));
numbers$.subscribe((n) => console.log(n));`,
        output: 'producer runs\n1\nproducer runs\n1',
        why: 'This observable is cold: every subscriber gets its own run of the producer. That is why subscribing twice to an `HttpClient` call sends two requests.',
      },
    ],
  ),
  ...outputFamily(
    'ng-rxjs-basics-operators',
    1,
    [
      'Each value travels through the whole pipe, one operator after the other, before the next value starts.',
    ],
    [
      {
        key: 'filter-map',
        code: `import { filter, map, of } from 'rxjs';

of(1, 2, 3, 4)
  .pipe(
    filter((n) => n % 2 === 0),
    map((n) => n * 10),
  )
  .subscribe((n) => console.log(n));`,
        output: '20\n40',
        why: '`filter` lets only the even numbers through, and `map` turns each of them into a new value.',
      },
      {
        key: 'tap-order',
        code: `import { filter, of, tap } from 'rxjs';

of(1, 2, 3)
  .pipe(
    tap((n) => console.log('tap ' + n)),
    filter((n) => n > 1),
  )
  .subscribe((n) => console.log('got ' + n));`,
        output: 'tap 1\ntap 2\ngot 2\ntap 3\ngot 3',
        why: 'Values flow one at a time: `1` is tapped and filtered out, then `2` is tapped and reaches the subscriber, and so on. `tap` sees every value that reaches it.',
      },
      {
        key: 'tap-return',
        code: `import { of, tap } from 'rxjs';

of(1, 2)
  .pipe(tap((n) => n * 100))
  .subscribe((n) => console.log(n));`,
        output: '1\n2',
        why: '`tap` is for side effects such as logging: its return value is ignored and the values pass through unchanged. Use `map` to transform them.',
      },
    ],
  ),
  ...outputFamily(
    'ng-rxjs-basics-sync-async',
    2,
    [
      'An observable emits synchronously if its producer does; a promise always delivers its value later.',
    ],
    [
      {
        key: 'of-vs-promise',
        code: `import { of } from 'rxjs';

of('observable').subscribe((v) => console.log(v));
Promise.resolve('promise').then((v) => console.log(v));
console.log('sync');`,
        output: 'observable\nsync\npromise',
        why: '`of` emits synchronously during `subscribe`. A promise callback always runs in a later microtask, after the current code finishes.',
      },
      {
        key: 'from-promise',
        code: `import { from, of } from 'rxjs';

from(Promise.resolve('a')).subscribe((v) => console.log(v));
of('b').subscribe((v) => console.log(v));
console.log('c');`,
        output: 'b\nc\na',
        why: 'An observable made from a promise emits when the promise resolves, which is never synchronous. `of` emits right away.',
      },
      {
        key: 'promise-eager',
        code: `import { Observable } from 'rxjs';

const p = new Promise<string>((resolve) => {
  console.log('promise starts');
  resolve('p');
});
const o = new Observable<string>((subscriber) => {
  console.log('observable starts');
  subscriber.next('o');
});
console.log('end');`,
        output: 'promise starts\nend',
        why: 'A promise starts its work as soon as it is created. An observable is lazy: without a subscriber, its producer never runs.',
      },
    ],
  ),
  ...outputFamily(
    'ng-rxjs-basics-lifecycle',
    2,
    ['After `complete` or `error`, an observable is finished: nothing else is delivered.'],
    [
      {
        key: 'complete',
        code: `import { Observable } from 'rxjs';

const o = new Observable<number>((s) => {
  s.next(1);
  s.complete();
  s.next(2);
});
o.subscribe({
  next: (n) => console.log('next ' + n),
  complete: () => console.log('complete'),
});`,
        output: 'next 1\ncomplete',
        why: 'Once an observable completes, later `next` calls are ignored. The subscriber gets `1` and then the completion.',
      },
      {
        key: 'error',
        code: `import { Observable } from 'rxjs';

const o = new Observable<number>((s) => {
  s.next(1);
  s.error(new Error('boom'));
  s.next(2);
  s.complete();
});
o.subscribe({
  next: (n) => console.log('next ' + n),
  error: (e: Error) => console.log('error ' + e.message),
  complete: () => console.log('complete'),
});`,
        output: 'next 1\nerror boom',
        why: 'An error ends the observable: no more values and no `complete`. Error and completion are mutually exclusive.',
      },
      {
        key: 'throw-in-map',
        code: `import { map, of } from 'rxjs';

of(1, 2, 3)
  .pipe(
    map((n) => {
      if (n === 2) throw new Error('bad ' + n);
      return n * 10;
    }),
  )
  .subscribe({
    next: (n) => console.log('next ' + n),
    error: (e: Error) => console.log('error ' + e.message),
  });`,
        output: 'next 10\nerror bad 2',
        why: 'An exception inside an operator becomes an error notification. The stream ends there, so `3` is never processed.',
      },
    ],
  ),
  ...blankFamily(
    'ng-rxjs-basics-blank',
    2,
    'One method pushes a new value into a subject; one operator transforms every value.',
    [
      {
        key: 'subject-next',
        prompt: 'Complete the code so the counter service state increases by one.',
        template: `import { BehaviorSubject } from 'rxjs';

const count = new BehaviorSubject<number>(0);
count.{{blank:method}}(count.value + 1);`,
        blanks: { method: ['next'] },
        why: '`next` pushes a new value to a subject, and every current subscriber receives it. `value` reads the current value of a `BehaviorSubject`.',
      },
      {
        key: 'operator',
        prompt: 'Complete the pipe so `names$` emits the user names.',
        template: `import { of, filter, map, tap, type Observable } from 'rxjs';

const names$: Observable<string> = of({ name: 'Ada' }, { name: 'Bob' }).pipe(
  {{blank:op}}((user) => user.name),
);`,
        blanks: { op: ['map'] },
        why: '`map` turns each user into its name, so the result is `Observable<string>`. `tap` would pass the users through unchanged and `filter` expects a condition.',
      },
    ],
  ),
  ...outputFamily(
    'ng-rxjs-basics-subjects',
    3,
    ['Subjects are hot: what a late subscriber sees depends on the kind of subject.'],
    [
      {
        key: 'subject-late',
        code: `import { Subject } from 'rxjs';

const events = new Subject<string>();
events.next('a');
events.subscribe((v) => console.log(v));
events.next('b');`,
        output: 'b',
        why: 'A plain `Subject` does not store anything: `a` was emitted before anyone listened, so it is lost.',
      },
      {
        key: 'behavior-late',
        code: `import { BehaviorSubject } from 'rxjs';

const state = new BehaviorSubject('initial');
state.next('a');
state.subscribe((v) => console.log(v));
state.next('b');`,
        output: 'a\nb',
        why: 'A `BehaviorSubject` always holds a current value and gives it to every new subscriber, which is why services use it for state.',
      },
      {
        key: 'replay',
        code: `import { ReplaySubject } from 'rxjs';

const history = new ReplaySubject<number>(2);
history.next(1);
history.next(2);
history.next(3);
history.subscribe((v) => console.log(v));`,
        output: '2\n3',
        why: '`ReplaySubject(2)` keeps the last two values and replays them to each new subscriber.',
      },
    ],
  ),
  ...scenarioFamily(
    'ng-rxjs-basics-hot-cold',
    3,
    'Ask whether each subscriber starts its own producer (cold) or shares one that is already running (hot).',
    [
      {
        key: 'two-async-pipes',
        scenario:
          "A template shows `{{ (user$ | async)?.name }}` and `{{ (user$ | async)?.email }}`, where `user$ = http.get<User>('/api/user')`. The network tab shows two requests to `/api/user`.",
        question: 'Why?',
        correct:
          'Each `async` pipe subscribes separately, and every subscription to an `HttpClient` observable sends its own request',
        wrong: [
          'The `async` pipe retries every request once to detect stale data',
          'Change detection runs twice in development mode and repeats the request',
          '`HttpClient` sends a preflight request before every `GET`',
        ],
        why: 'HTTP observables are cold. Subscribe once, for example with `@if (user$ | async; as user)`, or share the result with `shareReplay(1)`.',
      },
      {
        key: 'subject-missed',
        scenario:
          'A root service exposes `messages = new Subject<string>()` and emits a welcome message at startup. A component created a moment later subscribes, but never shows the welcome message.',
        question: 'Why?',
        correct:
          'A `Subject` is hot and keeps nothing: subscribers only get values emitted after they subscribe',
        wrong: [
          'A `Subject` only delivers values to its first subscriber',
          'The service must call `messages.complete()` before components can read values',
          'Values from a `Subject` are delivered only during change detection',
        ],
        why: 'Use a `BehaviorSubject` (current value) or `ReplaySubject` (recent values) when late subscribers must see what was already emitted.',
      },
      {
        key: 'forgot-subscribe',
        scenario:
          "You replace `fetch('/api/log', { method: 'POST' })` with `this.http.post('/api/log', entry)` in a click handler, and nothing else. The server no longer receives any log entries.",
        question: 'What is the cause?',
        correct:
          'Nobody subscribes, and an `HttpClient` observable only sends its request when subscribed',
        wrong: [
          '`HttpClient` needs `provideHttpClient()` in every component that uses it',
          'POST requests made with `HttpClient` are queued until the next navigation',
          '`HttpClient` only sends requests from inside an `effect`',
        ],
        why: '`fetch` starts immediately and returns a promise. `HttpClient` returns a cold observable: no subscription, no request.',
      },
    ],
  ),
  ...typeFamily(
    'ng-rxjs-basics-pipe-type',
    3,
    'Each operator decides the value type of the observable it returns.',
    [
      {
        key: 'map',
        code: "import { map, of } from 'rxjs';\nconst ids$ = of(1, 2).pipe(map((n) => 'id-' + n));",
        expression: 'ids$',
        correct: 'Observable<string>',
        wrong: ['Observable<number>', 'string[]', 'Observable<string[]>'],
        why: '`map` changes the type of each value: numbers become strings, so the result is `Observable<string>`. It still emits one value at a time, not an array.',
      },
      {
        key: 'as-observable',
        code: "import { BehaviorSubject } from 'rxjs';\nconst state = new BehaviorSubject<string[]>([]);\nconst state$ = state.asObservable();",
        expression: 'state$',
        correct: 'Observable<string[]>',
        wrong: ['BehaviorSubject<string[]>', 'Subject<string[]>', 'Observable<never[]>'],
        why: '`asObservable()` hides the subject behind a plain `Observable`, so components can subscribe but cannot call `next`. Services expose state this way.',
      },
    ],
    ngTypes,
  ),
  ...outputFamily(
    'ng-rxjs-basics-unsubscribe',
    4,
    ['Unsubscribing stops the stream without completing it; `take` completes it.'],
    [
      {
        key: 'unsubscribe',
        code: `import { interval } from 'rxjs';

const sub = interval(60).subscribe((n) => console.log(n));
setTimeout(() => sub.unsubscribe(), 150);`,
        output: '0\n1',
        why: '`interval(60)` emits `0` at 60 ms and `1` at 120 ms. At 150 ms the subscription ends, so the timer stops before 180 ms. Without the unsubscribe it would run forever.',
      },
      {
        key: 'take',
        code: `import { interval, take } from 'rxjs';

interval(10)
  .pipe(take(3))
  .subscribe({
    next: (n) => console.log(n),
    complete: () => console.log('done'),
  });`,
        output: '0\n1\n2\ndone',
        why: '`take(3)` passes three values, then completes the stream and unsubscribes from `interval`.',
      },
      {
        key: 'finalize',
        code: `import { finalize, interval } from 'rxjs';

const sub = interval(60)
  .pipe(finalize(() => console.log('cleanup')))
  .subscribe({
    next: (n) => console.log(n),
    complete: () => console.log('complete'),
  });
setTimeout(() => sub.unsubscribe(), 150);`,
        output: '0\n1\ncleanup',
        why: 'Unsubscribing does not call the `complete` handler; the stream simply stops. `finalize` runs on completion, error and unsubscribe alike, so it is the place for cleanup.',
      },
    ],
  ),
  ...compilesFamily(
    'ng-rxjs-basics-compiles',
    4,
    'Look at what each type allows: `Observable` only reads, subjects can also push values.',
    [
      {
        key: 'as-observable-next',
        code: "import { BehaviorSubject } from 'rxjs';\nconst state = new BehaviorSubject(0);\nconst state$ = state.asObservable();\nstate$.next(1);",
        compiles: false,
        why: '`asObservable()` returns an `Observable`, which has no `next` method. That is the point: only the service that owns the subject can change the state.',
      },
      {
        key: 'behavior-no-initial',
        code: "import { BehaviorSubject } from 'rxjs';\nconst user = new BehaviorSubject<string>();",
        compiles: false,
        why: 'A `BehaviorSubject` always has a current value, so its constructor requires an initial one. Use `new BehaviorSubject<string | null>(null)` if there is none yet.',
      },
      {
        key: 'subject-void',
        code: "import { Subject } from 'rxjs';\nconst refresh = new Subject<void>();\nrefresh.next();",
        compiles: true,
        why: 'A `Subject<void>` is a signal-like trigger with no payload, so `next()` takes no argument. It is common for "refresh" or "destroy" events.',
      },
    ],
  ),
  ...multiSelectFamily(
    'ng-rxjs-basics-cleanup',
    5,
    'Ask whether the stream ends by itself and whether Angular owns the subscription.',
    [
      {
        key: 'leaks',
        question:
          'In a component that subscribes in its constructor (no `async` pipe, no `takeUntilDestroyed`), which subscriptions keep running after the component is destroyed?',
        options: [
          '`interval(1000).subscribe(...)`',
          '`this.cart.items$.subscribe(...)`, where `items$` comes from a `BehaviorSubject` in a root service',
          "`fromEvent(document, 'keydown').subscribe(...)`",
          '`of([1, 2, 3]).subscribe(...)`',
          '`items$ | async` in the template',
        ],
        correct: [
          '`interval(1000).subscribe(...)`',
          '`this.cart.items$.subscribe(...)`, where `items$` comes from a `BehaviorSubject` in a root service',
          "`fromEvent(document, 'keydown').subscribe(...)`",
        ],
        why: 'Streams that never complete keep their subscribers (and the component) alive. `of` completes synchronously, and the `async` pipe unsubscribes when the view is destroyed.',
      },
      {
        key: 'contract',
        question: 'Which statements about observables are true?',
        options: [
          'After an error, an observable delivers no more values',
          'An observable can complete without emitting any value',
          'Unsubscribing does not call the `complete` handler',
          'Every observable emits at least one value',
          'After an error, an observable resumes with its next value',
        ],
        correct: [
          'After an error, an observable delivers no more values',
          'An observable can complete without emitting any value',
          'Unsubscribing does not call the `complete` handler',
        ],
        why: 'An observable emits zero or more values, then optionally ends with either `complete` or `error`. Unsubscribing just stops delivery; to recover from errors you need `catchError` or `retry`.',
      },
    ],
  ),
];

// ---------------------------------------------------------------- switchMap, mergeMap, concatMap and exhaustMap

export const flattening: readonly QuestionSource[] = [
  ...choiceFamilyFor(
    'ng-rxjs-flattening-why',
    1,
    'Think about what `map` returns when its function returns an observable.',
    [
      {
        key: 'map-nested',
        question:
          "What does `ids$.pipe(map((id) => this.http.get<User>('/api/users/' + id)))` emit when `ids$` emits an id?",
        correct:
          'An observable for that id, not a user: its request is only sent if someone subscribes to it',
        wrong: [
          'The user object returned by the server for that id',
          'An array of all users once every request has finished',
          'Nothing: `map` cannot return an observable, so it is a compile error',
        ],
        why: '`map` wraps whatever its function returns, so you get an observable of observables. A flattening operator such as `switchMap` subscribes to the inner observable and emits its values.',
      },
      {
        key: 'definition',
        question: 'What does a flattening operator such as `switchMap` do?',
        correct:
          "Maps each value to an inner observable, subscribes to it and emits the inner observable's values",
        wrong: [
          'Flattens nested arrays inside each emitted value into one array',
          'Combines the latest values of several independent observables into an array',
          'Converts an observable into a promise of its last value',
        ],
        why: 'All four flattening operators subscribe to inner observables; they only differ in what they do when a new value arrives while an inner observable is still running.',
      },
    ],
  ),
  ...scenarioFamily(
    'ng-rxjs-flattening-choose',
    2,
    'Ask what should happen to the running request when a new value arrives: cancel it, run both, wait, or ignore the new value.',
    [
      {
        key: 'double-click',
        scenario:
          'A "Place order" button emits on a `Subject`, and each emission sends a POST request. Some users double-click, and the shop receives duplicate orders.',
        question: 'Which operator should map clicks to the request?',
        correct: '`exhaustMap`',
        wrong: others('`exhaustMap`'),
        why: '`exhaustMap` ignores new clicks while a request is running, so a double click places one order. `concatMap` would still send both, one after the other.',
      },
      {
        key: 'search',
        scenario:
          'A search box sends a request for every term. Only the results for the latest term matter, and older responses must never overwrite newer ones.',
        question: 'Which operator should map terms to requests?',
        correct: '`switchMap`',
        wrong: others('`switchMap`'),
        why: '`switchMap` unsubscribes from the previous request when a new term arrives, which cancels it, so a slow old response cannot replace the latest results.',
      },
      {
        key: 'autosave',
        scenario:
          'An editor autosaves every change with a PUT request. Every change must be saved, and the server must receive them in the order they were made.',
        question: 'Which operator should map changes to requests?',
        correct: '`concatMap`',
        wrong: others('`concatMap`'),
        why: '`concatMap` queues the saves and starts the next one only when the previous one has completed: nothing is dropped and the order is kept.',
      },
      {
        key: 'uploads',
        scenario:
          'A user selects ten files and each file is uploaded with its own request. Uploads are independent, and they should run at the same time to finish quickly.',
        question: 'Which operator should map files to upload requests?',
        correct: '`mergeMap`',
        wrong: others('`mergeMap`'),
        why: '`mergeMap` subscribes to every inner observable immediately, so the uploads run in parallel. A second argument (for example `mergeMap(upload, 3)`) limits how many run at once.',
      },
    ],
  ),
  ...typeFamily(
    'ng-rxjs-flattening-type',
    2,
    'A flattening operator unwraps the inner observable (or promise); `map` does not.',
    [
      {
        key: 'map',
        code: "import { map, of } from 'rxjs';\nconst users$ = of(1).pipe(map((id) => of({ id })));",
        expression: 'users$',
        correct: 'Observable<Observable<{ id: number }>>',
        wrong: ['Observable<{ id: number }>', 'Observable<number>', 'Observable<{ id: number }[]>'],
        why: '`map` returns whatever the function returns, here an observable, so you get an observable of observables. Nothing subscribes to the inner one.',
      },
      {
        key: 'switch-map',
        code: "import { of, switchMap } from 'rxjs';\nconst users$ = of(1).pipe(switchMap((id) => of({ id })));",
        expression: 'users$',
        correct: 'Observable<{ id: number }>',
        wrong: ['Observable<Observable<{ id: number }>>', 'Observable<number>', '{ id: number }'],
        why: '`switchMap` subscribes to the inner observable and emits its values, so the nesting disappears.',
      },
      {
        key: 'promise',
        code: "import { of, switchMap } from 'rxjs';\nconst lengths$ = of('ada').pipe(switchMap((name) => Promise.resolve(name.length)));",
        expression: 'lengths$',
        correct: 'Observable<number>',
        wrong: ['Observable<Promise<number>>', 'Promise<number>', 'Observable<string>'],
        why: 'Flattening operators accept any observable input, including promises and arrays, and emit the resolved values.',
      },
    ],
    ngTypes,
  ),
  ...scenarioFamily(
    'ng-rxjs-flattening-nested',
    3,
    'A subscribe inside a subscribe callback creates subscriptions nobody manages.',
    [
      {
        key: 'stale-order',
        scenario:
          'A user selects order 1 and then quickly order 2. The details panel ends up showing order 1, because its request is slower.',
        code: {
          language: 'typescript',
          source: `import { Subject, delay, of } from 'rxjs';

const selectedId = new Subject<number>();
const loadOrder = (id: number) => of('order ' + id).pipe(delay(id === 1 ? 200 : 50));

selectedId.subscribe((id) => {
  loadOrder(id).subscribe((order) => console.log(order));
});`,
        },
        question: 'What is the best fix?',
        correct:
          'Replace the nested subscribe with `selectedId.pipe(switchMap(loadOrder))`, which cancels the request for order 1',
        wrong: [
          'Add `distinctUntilChanged()` before the outer `subscribe`',
          'Replace the nested subscribe with `mergeMap(loadOrder)`, which runs one request at a time',
          'Call `selectedId.complete()` after every selection',
        ],
        why: 'Nested subscriptions run independently, so the slowest response wins. `switchMap` drops the outdated inner subscription. `mergeMap` runs requests in parallel and has the same race.',
      },
      {
        key: 'inner-leak',
        scenario:
          'A component subscribes to `route.paramMap` and, inside the callback, subscribes to `interval(5000)` to poll the record for that id. In `ngOnDestroy` it unsubscribes from the `paramMap` subscription.',
        question: 'What happens to the polling after the component is destroyed?',
        correct:
          'It keeps running: unsubscribing the outer subscription does not reach subscriptions created in its callback',
        wrong: [
          'It stops, because it was created inside the outer subscription',
          'It completes, because `interval` completes when its parent unsubscribes',
          'It stops, because Angular unsubscribes everything created in a component',
        ],
        why: 'Each `subscribe` call returns an independent subscription. With `paramMap.pipe(switchMap(() => interval(5000)), ...)` one subscription owns everything, so one unsubscribe (or `takeUntilDestroyed`) stops it all.',
      },
    ],
  ),
  ...blankFamily(
    'ng-rxjs-flattening-blank',
    3,
    'Decide whether new values should cancel, run alongside, queue behind, or be ignored while a save runs.',
    [
      {
        key: 'submit',
        prompt: 'Complete the code so extra clicks are ignored while a save is still running.',
        template: `import { Subject, concatMap, exhaustMap, map, mergeMap, switchMap, timer } from 'rxjs';

const submits = new Subject<void>();
const save = () => timer(100).pipe(map(() => 'saved'));

submits.pipe({{blank:op}}(() => save())).subscribe((r) => console.log(r));`,
        blanks: { op: ['exhaustMap'] },
        why: '`exhaustMap` ignores source values while its inner observable is active, which is exactly the "submit once" behavior.',
      },
      {
        key: 'queue',
        prompt: 'Complete the code so every edit is saved, one after another, in the order made.',
        template: `import { Subject, concatMap, exhaustMap, map, mergeMap, switchMap, timer } from 'rxjs';

const edits = new Subject<string>();
const save = (text: string) => timer(100).pipe(map(() => 'saved ' + text));

edits.pipe({{blank:op}}((text) => save(text))).subscribe((r) => console.log(r));`,
        blanks: { op: ['concatMap'] },
        why: '`concatMap` buffers new edits and subscribes to the next save only after the current one completes, so no edit is lost and the order is kept.',
      },
    ],
  ),
  ...outputFamily(
    'ng-rxjs-flattening-timing',
    3,
    [
      'Clicks arrive at 0 ms and 50 ms. Request 0 takes 120 ms, request 1 takes 30 ms. Trace what the operator does when the second click arrives.',
    ],
    (
      [
        [
          'switch',
          'switchMap',
          'response 1',
          'At 50 ms `switchMap` unsubscribes from request 0 and starts request 1, which finishes at 80 ms. Request 0 never responds.',
        ],
        [
          'merge',
          'mergeMap',
          'response 1\nresponse 0',
          '`mergeMap` runs both requests at once: request 1 finishes at 80 ms, request 0 at 120 ms, so responses arrive out of order.',
        ],
        [
          'concat',
          'concatMap',
          'response 0\nresponse 1',
          '`concatMap` waits for request 0 (done at 120 ms) before starting request 1 (done at 150 ms), so the order is kept.',
        ],
        [
          'exhaust',
          'exhaustMap',
          'response 0',
          'At 50 ms request 0 is still running, so `exhaustMap` ignores the second click entirely.',
        ],
      ] as const
    ).map(([key, op, output, why]) => ({
      key,
      code: `import { map, ${op}, take, timer } from 'rxjs';

const clicks$ = timer(0, 50).pipe(take(2)); // clicks 0 and 1
const request = (n: number) =>
  timer(n === 0 ? 120 : 30).pipe(map(() => 'response ' + n));

clicks$.pipe(${op}((n) => request(n))).subscribe((r) => console.log(r));`,
      output,
      why,
    })),
  ),
  ...outputFamily(
    'ng-rxjs-flattening-concurrency',
    4,
    [
      'The second argument of `mergeMap` limits how many inner observables run at once; values beyond the limit wait in a queue.',
    ],
    [
      {
        key: 'limit-one',
        code: `import { map, mergeMap, of, timer } from 'rxjs';

of(60, 20)
  .pipe(mergeMap((ms) => timer(ms).pipe(map(() => ms)), 1))
  .subscribe((ms) => console.log(ms));`,
        output: '60\n20',
        why: 'With a limit of 1, `mergeMap` behaves like `concatMap`: `20` waits until the 60 ms timer completes.',
      },
      {
        key: 'limit-two',
        code: `import { map, mergeMap, of, timer } from 'rxjs';

of(200, 40, 20)
  .pipe(mergeMap((ms) => timer(ms).pipe(map(() => ms)), 2))
  .subscribe((ms) => console.log(ms));`,
        output: '40\n20\n200',
        why: '`200` and `40` start at once. At 40 ms the second slot frees up and `20` starts, finishing at 60 ms, long before `200` finishes.',
      },
      {
        key: 'switch-sync',
        code: `import { map, of, switchMap, timer } from 'rxjs';

of(60, 20)
  .pipe(switchMap((ms) => timer(ms).pipe(map(() => ms))))
  .subscribe((ms) => console.log(ms));`,
        output: '20',
        why: '`of` emits both values synchronously, so `switchMap` cancels the 60 ms timer immediately and only the last inner observable survives.',
      },
    ],
  ),
  ...scenarioFamily(
    'ng-rxjs-flattening-writes',
    4,
    'Canceling a subscription stops the browser from waiting; it does not undo work the server already started.',
    [
      {
        key: 'switch-post',
        scenario:
          'A "Save" button uses `switchMap` to send the form with a POST request. A user clicks twice quickly, and the network tab shows the first request as "(canceled)".',
        question: 'What happened to the first save on the server?',
        correct:
          'It may still have been processed: canceling only stops the browser from waiting for the response',
        wrong: [
          'The server rolled it back because the request was canceled',
          'It was never sent, because `switchMap` waits for the previous request',
          'The server merged it with the second request',
        ],
        why: 'Unsubscribing aborts the request on the client side only. For writes, prefer `exhaustMap` (ignore repeats) or `concatMap` (queue them), not `switchMap`.',
      },
      {
        key: 'switch-delete',
        scenario:
          "A list deletes rows with `deletes$.pipe(switchMap((id) => this.http.delete('/api/rows/' + id)))`. A user deletes three rows quickly; sometimes only the last delete reaches the server and the first rows come back after a reload.",
        question: 'What is the best fix?',
        correct: 'Use `mergeMap` (or `concatMap`) so every delete request runs to completion',
        wrong: [
          'Use `exhaustMap`, so each delete waits for the previous one',
          'Add `debounceTime(300)` before `switchMap`',
          'Add `shareReplay(1)` after `switchMap`',
        ],
        why: 'Each delete is an independent command that must happen. `switchMap` cancels earlier ones, `exhaustMap` drops them and `debounceTime` would skip quick deletes too.',
      },
    ],
  ),
  ...multiSelectFamily(
    'ng-rxjs-flattening-guarantees',
    4,
    'For each operator, ask what happens to a value that arrives while an inner observable is still running.',
    [
      {
        key: 'order',
        question:
          'Which operators guarantee that every save runs and reaches the server in the order the user made it?',
        options: [
          '`concatMap`',
          '`mergeMap(save, 1)`',
          '`mergeMap`',
          '`switchMap`',
          '`exhaustMap`',
        ],
        correct: ['`concatMap`', '`mergeMap(save, 1)`'],
        why: '`concatMap` and `mergeMap` with a concurrency of 1 queue values and run one inner observable at a time. Plain `mergeMap` runs them in parallel; `switchMap` cancels and `exhaustMap` drops.',
      },
      {
        key: 'drop',
        question: 'Which operators can lose work when values arrive quickly?',
        options: ['`switchMap`', '`exhaustMap`', '`concatMap`', '`mergeMap`'],
        correct: ['`switchMap`', '`exhaustMap`'],
        why: '`switchMap` cancels the running inner observable and `exhaustMap` ignores new values. `concatMap` and `mergeMap` eventually handle every value.',
      },
    ],
  ),
  ...outputFamily(
    'ng-rxjs-flattening-traces',
    5,
    [
      'Write down a timeline: when each value arrives, which inner observables are running, and when each one emits.',
    ],
    [
      {
        key: 'exhaust-after',
        code: `import { Subject, exhaustMap, map, timer } from 'rxjs';

const clicks = new Subject<string>();
clicks
  .pipe(exhaustMap((c) => timer(50).pipe(map(() => c))))
  .subscribe((c) => console.log(c));

clicks.next('a');
clicks.next('b');
setTimeout(() => clicks.next('c'), 80);`,
        output: 'a\nc',
        why: '`b` arrives while the inner timer for `a` is running and is ignored. At 80 ms `a` has finished (at 50 ms), so `c` is handled.',
      },
      {
        key: 'switch-late',
        code: `import { Subject, map, switchMap, timer } from 'rxjs';

const terms = new Subject<string>();
terms
  .pipe(switchMap((t) => timer(100).pipe(map(() => t))))
  .subscribe((t) => console.log(t));

terms.next('a');
setTimeout(() => terms.next('b'), 40);
setTimeout(() => terms.next('c'), 200);`,
        output: 'b\nc',
        why: '`b` at 40 ms cancels `a` (due at 100 ms) and emits at 140 ms. `c` arrives after `b` has finished, so nothing is canceled and it emits at 300 ms.',
      },
      {
        key: 'concat-inner',
        code: `import { concatMap, map, of, take, timer } from 'rxjs';

of('a', 'b')
  .pipe(concatMap((x) => timer(0, 20).pipe(take(2), map((i) => x + i))))
  .subscribe((v) => console.log(v));`,
        output: 'a0\na1\nb0\nb1',
        why: '`concatMap` emits all values of the first inner observable and waits for it to complete before subscribing to the second, so the values never interleave.',
      },
    ],
  ),
];

// ---------------------------------------------------------------- Search and user input streams

const SEARCH_CODE = (
  inner: string,
  outer: string,
) => `import { EMPTY, Subject, catchError, of, switchMap, throwError } from 'rxjs';

const search = (q: string) =>
  q === 'bad' ? throwError(() => new Error('500')) : of('results ' + q);

const terms = new Subject<string>();
terms
  .pipe(
    switchMap((q) => search(q)${inner}),${outer}
  )
  .subscribe((r) => console.log(r));

terms.next('ng');
terms.next('bad');
terms.next('rx');`;

const LANGUAGES_CODE = (
  operators: string,
  extraImport = '',
) => `import { Component } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { map${extraImport} } from 'rxjs';

const LANGUAGES = ['Angular', 'React', 'Svelte', 'Vue'];

@Component({
  selector: 'app-search',
  imports: [ReactiveFormsModule],
  template: \`
    <input [formControl]="query" />
    <ul>
      @for (name of results(); track name) {
        <li>{{ name }}</li>
      } @empty {
        <li>No matches</li>
      }
    </ul>
  \`,
})
export class App {
  readonly query = new FormControl('', { nonNullable: true });
  readonly results = toSignal(
    this.query.valueChanges.pipe(${operators}
      map((q) => LANGUAGES.filter((l) => l.toLowerCase().includes(q.toLowerCase()))),
    ),
    { initialValue: LANGUAGES },
  );
}`;

export const search: readonly QuestionSource[] = [
  ...choiceFamilyFor(
    'ng-rxjs-search-purpose',
    1,
    'Picture someone typing "angular" into a search box: which keystrokes should reach the server?',
    [
      {
        key: 'debounce',
        question: 'In a search box pipeline, what does `debounceTime(300)` do?',
        correct: 'Waits until the user has stopped typing for 300 ms, then emits the latest term',
        wrong: [
          'Emits at most one term every 300 ms while the user keeps typing',
          'Delays every term by 300 ms but still emits all of them',
          'Cancels the HTTP request when it takes longer than 300 ms',
        ],
        why: 'Each new term restarts the 300 ms wait, so a burst of keystrokes produces one term. Emitting regularly during typing is what `throttleTime` does.',
      },
      {
        key: 'distinct',
        question: 'In a search box pipeline, what does `distinctUntilChanged()` prevent?',
        correct: 'Emitting a term equal to the term emitted just before it',
        wrong: [
          'Emitting any term that was ever emitted before',
          'Emitting a term shorter than the previous one',
          'Emitting a term while a request is still running',
        ],
        why: 'It compares each value with the previous one only. Typing "ng", adding a letter and deleting it within the debounce window yields "ng" again, and no duplicate request is sent.',
      },
    ],
  ),
  ...outputFamily(
    'ng-rxjs-search-distinct',
    2,
    ['`distinctUntilChanged` compares each value with the previous one using `===`.'],
    [
      {
        key: 'consecutive',
        code: `import { distinctUntilChanged, of } from 'rxjs';

of('ng', 'ng', 'rx', 'ng')
  .pipe(distinctUntilChanged())
  .subscribe((q) => console.log(q));`,
        output: 'ng\nrx\nng',
        why: 'Only consecutive duplicates are dropped. The last `ng` differs from the `rx` before it, so it passes.',
      },
      {
        key: 'objects',
        code: `import { distinctUntilChanged, of } from 'rxjs';

of({ q: 'ng' }, { q: 'ng' })
  .pipe(distinctUntilChanged())
  .subscribe((f) => console.log(f.q));`,
        output: 'ng\nng',
        why: 'Two different objects are never `===`, even with the same content. Pass a comparator, for example `distinctUntilChanged((a, b) => a.q === b.q)`.',
      },
      {
        key: 'normalize',
        code: `import { distinctUntilChanged, map, of } from 'rxjs';

of('ng', 'ng ', 'NG')
  .pipe(
    map((q) => q.trim().toLowerCase()),
    distinctUntilChanged(),
  )
  .subscribe((q) => console.log(q));`,
        output: 'ng',
        why: 'Normalizing before the comparison turns all three into `ng`, so only the first passes. Without the `map`, all three would be sent to the server.',
      },
    ],
  ),
  ...typeFamily(
    'ng-rxjs-search-value-changes',
    2,
    'A typed `FormControl` can be reset, and by default reset sets it to `null`.',
    [
      {
        key: 'nullable',
        code: "import { FormControl } from '@angular/forms';\nconst query = new FormControl('');",
        expression: 'query.valueChanges',
        correct: 'Observable<string | null>',
        wrong: ['Observable<string>', 'Observable<any>', 'Subject<string | null>'],
        why: 'A default `FormControl` includes `null` in its value type because `reset()` sets it to `null`. Your search pipeline has to handle `null` terms.',
      },
      {
        key: 'non-nullable',
        code: "import { FormControl } from '@angular/forms';\nconst query = new FormControl('', { nonNullable: true });",
        expression: 'query.valueChanges',
        correct: 'Observable<string>',
        wrong: ['Observable<string | null>', 'Observable<any>', "Observable<''>"],
        why: '`nonNullable: true` makes `reset()` return to the initial value, so `null` disappears from the type and `q.length` works without checks.',
      },
    ],
    ngTypes,
  ),
  ...outputFamily(
    'ng-rxjs-search-debounce',
    3,
    ['`debounceTime(50)` emits a value only after 50 ms pass without a newer value.'],
    [
      {
        key: 'burst',
        code: `import { Subject, debounceTime } from 'rxjs';

const terms = new Subject<string>();
terms.pipe(debounceTime(50)).subscribe((q) => console.log(q));

terms.next('a');
terms.next('an');
terms.next('ang');`,
        output: 'ang',
        why: 'All three terms arrive in the same instant; each restarts the wait, so only the last one is emitted after 50 ms.',
      },
      {
        key: 'pause',
        code: `import { Subject, debounceTime } from 'rxjs';

const terms = new Subject<string>();
terms.pipe(debounceTime(50)).subscribe((q) => console.log(q));

terms.next('a');
setTimeout(() => terms.next('ab'), 100);`,
        output: 'a\nab',
        why: 'The user paused for longer than 50 ms after `a`, so `a` is emitted at 50 ms, and `ab` later at 150 ms.',
      },
      {
        key: 'retyped',
        code: `import { Subject, debounceTime, distinctUntilChanged } from 'rxjs';

const terms = new Subject<string>();
terms
  .pipe(debounceTime(50), distinctUntilChanged())
  .subscribe((q) => console.log(q));

terms.next('ng');
setTimeout(() => {
  terms.next('ngx');
  terms.next('ng');
}, 100);`,
        output: 'ng',
        why: '`ng` is emitted at 50 ms. The burst at 100 ms debounces to `ng` again, which `distinctUntilChanged` drops because it equals the last emitted term.',
      },
    ],
  ),
  ...outputFamily(
    'ng-rxjs-search-min-length',
    3,
    ['Each operator only sees what the operators before it let through.'],
    [
      {
        key: 'filter-first',
        code: `import { distinctUntilChanged, filter, of } from 'rxjs';

of('ang', 'an', 'ang')
  .pipe(
    filter((q) => q.length >= 3),
    distinctUntilChanged(),
  )
  .subscribe((q) => console.log(q));`,
        output: 'ang',
        why: '`filter` removes `an`, so `distinctUntilChanged` sees `ang` twice in a row and drops the second.',
      },
      {
        key: 'distinct-first',
        code: `import { distinctUntilChanged, filter, of } from 'rxjs';

of('ang', 'an', 'ang')
  .pipe(
    distinctUntilChanged(),
    filter((q) => q.length >= 3),
  )
  .subscribe((q) => console.log(q));`,
        output: 'ang\nang',
        why: '`distinctUntilChanged` sees `ang`, `an`, `ang`, all different from their predecessor, and `filter` then removes `an`. The same search is sent twice.',
      },
    ],
  ),
  ...scenarioFamily(
    'ng-rxjs-search-bugs',
    3,
    'Match each symptom to the operator that is missing or wrong in the pipeline.',
    [
      {
        key: 'out-of-order',
        scenario:
          'A typeahead sometimes shows results for "ang" although the box says "angular". The pipeline is `debounceTime(300), distinctUntilChanged(), mergeMap((q) => this.api.search(q))`.',
        question: 'What is the fix?',
        correct:
          'Replace `mergeMap` with `switchMap`, so an older request is canceled when a newer term arrives',
        wrong: [
          'Increase the debounce time to 1000 ms',
          'Replace `mergeMap` with `concatMap`, so responses arrive faster',
          'Move `distinctUntilChanged()` after `mergeMap`',
        ],
        why: 'With `mergeMap`, a slow response for an old term can arrive last and overwrite newer results. A longer debounce only makes the race rarer.',
      },
      {
        key: 'dies-after-error',
        scenario:
          'After the API returns one 500 error, the search box stops working until the page is reloaded. The pipeline ends with `switchMap((q) => this.api.search(q)), catchError(() => of([]))`.',
        question: 'What is the fix?',
        correct:
          'Move `catchError` inside `switchMap`, onto `this.api.search(q)`, so only that inner request fails',
        wrong: [
          'Add `retry()` before `switchMap`',
          'Replace `catchError` with `tap({ error: () => {} })`',
          'Subscribe again in the error handler of `subscribe`',
        ],
        why: 'An error that reaches the outer stream ends it; `catchError` there replaces the whole stream with `of([])`, which completes. Caught on the inner observable, the error only ends that one request.',
      },
      {
        key: 'every-keystroke',
        scenario:
          'The API team reports that typing "angular" sends seven requests. The pipeline is `distinctUntilChanged(), switchMap((q) => this.api.search(q))`.',
        question: 'What is missing?',
        correct: '`debounceTime(300)` at the start, so requests wait until the user pauses',
        wrong: [
          '`take(1)` at the start, so only one request is sent',
          '`exhaustMap` instead of `switchMap`',
          '`shareReplay(1)` after `switchMap`',
        ],
        why: '`switchMap` cancels outdated responses on the client, but the requests are still sent. Debouncing stops most of them from being sent at all.',
      },
      {
        key: 'short-terms',
        scenario:
          'Searching for a single letter makes the API return thousands of rows and the page freezes. Product wants searches only from three characters on.',
        question: 'Where does the rule belong?',
        correct: '`filter((q) => q.length >= 3)` after `debounceTime` and before `switchMap`',
        wrong: [
          '`filter((q) => q.length >= 3)` after `switchMap`, on the results',
          '`take(3)` before `switchMap`',
          '`skip(3)` before `debounceTime`',
        ],
        why: 'Filtering before `switchMap` stops short terms from ever creating a request. Filtering after it would still send the expensive request.',
      },
    ],
  ),
  ...blankFamily(
    'ng-rxjs-search-blank',
    3,
    'One operator waits for a pause in typing; another one turns an error into a fallback value.',
    [
      {
        key: 'wait',
        prompt:
          'Complete the typeahead so a request is only made after the user pauses for 300 ms.',
        template: `import { FormControl } from '@angular/forms';
import { debounceTime, distinctUntilChanged, filter, switchMap, of, type Observable } from 'rxjs';

const searchApi = (q: string): Observable<string[]> => of([q]);
const query = new FormControl('', { nonNullable: true });

const results$ = query.valueChanges.pipe(
  {{blank:wait}}(300),
  distinctUntilChanged(),
  filter((q) => q.length >= 2),
  switchMap((q) => searchApi(q)),
);`,
        blanks: { wait: ['debounceTime'] },
        why: '`debounceTime(300)` emits the latest term once 300 ms have passed without typing.',
      },
      {
        key: 'recover',
        prompt:
          'Complete the typeahead so a failed request shows no results and later searches keep working.',
        template: `import { FormControl } from '@angular/forms';
import { catchError, debounceTime, switchMap, of, type Observable } from 'rxjs';

const searchApi = (q: string): Observable<string[]> => of([q]);
const query = new FormControl('', { nonNullable: true });

const results$: Observable<string[]> = query.valueChanges.pipe(
  debounceTime(300),
  switchMap((q) => searchApi(q).pipe({{blank:recover}}(() => of([])))),
);`,
        blanks: { recover: ['catchError'] },
        why: '`catchError` on the inner request replaces the failure with an empty list, and the outer stream never sees the error.',
      },
    ],
  ),
  ...outputFamily(
    'ng-rxjs-search-catch',
    4,
    [
      'An error that reaches the outer stream ends it; an error caught on the inner observable only ends that request.',
    ],
    [
      {
        key: 'outside',
        code: SEARCH_CODE('', "\n    catchError((e: Error) => of('error ' + e.message)),"),
        output: 'results ng\nerror 500',
        why: 'The error escapes `switchMap` and ends the stream. `catchError` replaces it with one value and completes, so `rx` is never searched.',
      },
      {
        key: 'inside',
        code: SEARCH_CODE(".pipe(catchError((e: Error) => of('error ' + e.message)))", ''),
        output: 'results ng\nerror 500\nresults rx',
        why: 'The error is caught on the inner observable, so only that search fails; the outer stream stays alive and `rx` is searched.',
      },
      {
        key: 'empty',
        code: SEARCH_CODE('.pipe(catchError(() => EMPTY))', ''),
        output: 'results ng\nresults rx',
        why: '`EMPTY` completes without a value, so the failed search shows nothing and the stream keeps going.',
      },
    ],
  ),
  ...renderFamily(
    'ng-rxjs-search-render',
    4,
    'The list shows the signal: its initial value until the pipeline emits, then the latest filtered list.',
    [
      {
        key: 'match',
        code: LANGUAGES_CODE(''),
        actions: [{ input: 'input', value: 'e' }],
        correct: 'React Svelte Vue',
        wrong: ['Angular React Svelte Vue', 'React', 'No matches'],
        why: 'Typing emits on `valueChanges`; the `map` keeps the names containing "e", and `toSignal` hands the new list to the template.',
      },
      {
        key: 'empty',
        code: LANGUAGES_CODE(''),
        actions: [{ input: 'input', value: 'x' }],
        correct: 'No matches',
        wrong: [
          'Angular React Svelte Vue',
          'No matches Angular React Svelte Vue',
          'React Svelte Vue',
        ],
        why: 'Nothing contains "x", so the list is empty and the `@empty` block renders.',
      },
      {
        key: 'min-length',
        code: LANGUAGES_CODE('\n      filter((q) => q.length >= 2),', ', filter'),
        actions: [{ input: 'input', value: 'v' }],
        correct: 'Angular React Svelte Vue',
        wrong: ['Vue', 'No matches', 'Svelte Vue'],
        why: '`filter` blocks the one-letter term, so the pipeline emits nothing and the signal keeps its initial value, the full list.',
      },
    ],
  ),
  ...multiSelectFamily(
    'ng-rxjs-search-facts',
    4,
    'Separate what happens in the browser from what happens on the server.',
    [
      {
        key: 'switch-map',
        question:
          'A typeahead uses `debounceTime(300), switchMap((q) => this.http.get(...))`. Which statements are true?',
        options: [
          'When a new term arrives, the running request is canceled in the browser',
          'An older response can no longer overwrite the results of a newer term',
          'An unhandled error from one request ends the whole search stream',
          'The server never receives a request that was later canceled',
          'Typing the same term twice in a row never sends a second request',
        ],
        correct: [
          'When a new term arrives, the running request is canceled in the browser',
          'An older response can no longer overwrite the results of a newer term',
          'An unhandled error from one request ends the whole search stream',
        ],
        why: 'Canceling happens on the client; the server may have already received the request. Preventing repeats of the same term is the job of `distinctUntilChanged`.',
      },
      {
        key: 'pipeline',
        question:
          'Which belong in a production typeahead that searches a slow API from a text box?',
        options: [
          '`debounceTime` to wait for a pause in typing',
          '`switchMap` to drop outdated requests',
          '`catchError` on the inner request',
          '`concatMap` so every keystroke is searched in order',
          '`forkJoin` to wait until the user has finished typing',
        ],
        correct: [
          '`debounceTime` to wait for a pause in typing',
          '`switchMap` to drop outdated requests',
          '`catchError` on the inner request',
        ],
        why: 'Searching every keystroke in order wastes requests on terms nobody wants anymore, and `valueChanges` never completes, so `forkJoin` would never emit.',
      },
    ],
  ),
  ...outputFamily(
    'ng-rxjs-search-timeline',
    5,
    [
      'Draw a timeline: when the debounced term is emitted, when its request starts and ends, and what arrives in between.',
    ],
    [
      {
        key: 'cancel-in-flight',
        code: `import { Subject, debounceTime, map, switchMap, timer } from 'rxjs';

const terms = new Subject<string>();
terms
  .pipe(
    debounceTime(20),
    switchMap((q) => timer(100).pipe(map(() => 'results ' + q))),
  )
  .subscribe((r) => console.log(r));

terms.next('a');
setTimeout(() => terms.next('ab'), 50);`,
        output: 'results ab',
        why: '`a` is emitted at 20 ms and its request would finish at 120 ms, but `ab` is emitted at 70 ms and `switchMap` cancels the request for `a`.',
      },
      {
        key: 'both',
        code: `import { Subject, debounceTime, map, switchMap, timer } from 'rxjs';

const terms = new Subject<string>();
terms
  .pipe(
    debounceTime(20),
    switchMap((q) => timer(100).pipe(map(() => 'results ' + q))),
  )
  .subscribe((r) => console.log(r));

terms.next('a');
setTimeout(() => terms.next('ab'), 150);`,
        output: 'results a\nresults ab',
        why: 'The request for `a` finishes at 120 ms, before `ab` arrives, so there is nothing to cancel and both results are shown.',
      },
      {
        key: 'same-term',
        code: `import { Subject, debounceTime, distinctUntilChanged, map, switchMap, timer } from 'rxjs';

const terms = new Subject<string>();
terms
  .pipe(
    debounceTime(20),
    distinctUntilChanged(),
    switchMap((q) => timer(100).pipe(map(() => 'results ' + q))),
  )
  .subscribe((r) => console.log(r));

terms.next('a');
setTimeout(() => terms.next('ab'), 50);
setTimeout(() => terms.next('a'), 60);`,
        output: 'results a',
        why: '`ab` is replaced by `a` within the debounce window, so `a` is emitted again at 80 ms and `distinctUntilChanged` drops it. The first request for `a` is never canceled and finishes at 120 ms.',
      },
    ],
  ),
];

// ---------------------------------------------------------------- Combining streams and the async pipe

const asyncApp = (
  template: string,
  body: string,
  imports = '',
) => `import { Component } from '@angular/core';
import { AsyncPipe } from '@angular/common';
import { ${imports} } from 'rxjs';

@Component({
  selector: 'app-profile',
  imports: [AsyncPipe],
  template: \`
    ${template}
  \`,
})
export class App {
  ${body}
}`;

export const combining: readonly QuestionSource[] = [
  ...outputFamily(
    'ng-rxjs-combining-start-with',
    1,
    [
      '`startWith` emits its value first, as soon as you subscribe, then passes on the source values.',
    ],
    [
      {
        key: 'loading',
        code: `import { of, startWith } from 'rxjs';

of('data')
  .pipe(startWith('loading'))
  .subscribe((v) => console.log(v));`,
        output: 'loading\ndata',
        why: '`startWith` puts a value in front of the source, useful for an initial "loading" state.',
      },
      {
        key: 'filter',
        code: `import { Subject, startWith } from 'rxjs';

const filter$ = new Subject<string>();
filter$.pipe(startWith('all')).subscribe((f) => console.log(f));
filter$.next('active');`,
        output: 'all\nactive',
        why: 'The subject has emitted nothing yet, but `startWith` gives subscribers a default right away; later values follow.',
      },
    ],
  ),
  ...renderFamily(
    'ng-rxjs-combining-async-render',
    2,
    'The `async` pipe returns `null` until the observable emits, then its latest value.',
    [
      {
        key: 'object',
        code: asyncApp(
          '@if (user$ | async; as user) {\n      <p>{{ user.name }}</p>\n    } @else {\n      <p>Loading</p>\n    }',
          "readonly user$ = of({ name: 'Ada' });",
          'of',
        ),
        correct: 'Ada',
        wrong: ['Loading', 'Loading Ada', '[object Object]'],
        why: '`of` emits synchronously when the pipe subscribes, so the first render already has the user, and `as user` names the value for the block.',
      },
      {
        key: 'never',
        code: asyncApp(
          '@if (user$ | async; as user) {\n      <p>{{ user.name }}</p>\n    } @else {\n      <p>Loading</p>\n    }',
          'readonly user$: Observable<{ name: string }> = NEVER;',
          'NEVER, type Observable',
        ),
        correct: 'Loading',
        wrong: ['Loading Ada', 'null', 'undefined'],
        why: 'Until the observable emits, `async` returns `null`, so the `@else` branch renders. A slow HTTP request looks like this until it responds.',
      },
      {
        key: 'list',
        code: asyncApp(
          '@for (item of items$ | async; track item) {\n      <li>{{ item }}</li>\n    }',
          "readonly items$ = new BehaviorSubject(['tea', 'coffee']);",
          'BehaviorSubject',
        ),
        correct: 'tea coffee',
        wrong: ['tea,coffee', 'coffee', 'null'],
        why: 'A `BehaviorSubject` emits its current value on subscription, and `@for` renders one item per element.',
      },
    ],
  ),
  ...typeFamily(
    'ng-rxjs-combining-type',
    2,
    'Combination operators keep the shape you pass in: an array becomes a tuple, an object stays an object.',
    [
      {
        key: 'combine-latest',
        code: "import { combineLatest, of } from 'rxjs';\nconst pair$ = combineLatest([of(1), of('a')]);",
        expression: 'pair$',
        correct: 'Observable<[number, string]>',
        wrong: [
          'Observable<(string | number)[]>',
          '[number, string]',
          'Observable<[Observable<number>, Observable<string>]>',
        ],
        why: 'An array of observables gives a tuple of their values, so each position keeps its own type.',
      },
      {
        key: 'fork-join-object',
        code: "import { forkJoin, of } from 'rxjs';\nconst page$ = forkJoin({ user: of('ada'), count: of(3) });",
        expression: 'page$',
        correct: 'Observable<{ user: string; count: number }>',
        wrong: [
          'Observable<[string, number]>',
          '{ user: Observable<string>; count: Observable<number> }',
          'Observable<{ user: string } | { count: number }>',
        ],
        why: 'With an object of observables, `forkJoin` emits an object with the same keys, which reads better than tuple positions when loading several things for one page.',
      },
    ],
    ngTypes,
  ),
  ...outputFamily(
    'ng-rxjs-combining-combine-latest',
    3,
    [
      '`combineLatest` waits until every source has emitted once, then emits whenever any source emits.',
    ],
    [
      {
        key: 'filters',
        code: `import { BehaviorSubject, combineLatest } from 'rxjs';

const page$ = new BehaviorSubject(1);
const sort$ = new BehaviorSubject('name');
combineLatest([page$, sort$]).subscribe(([p, s]) => console.log('page ' + p + ' by ' + s));

page$.next(2);
sort$.next('price');`,
        output: 'page 1 by name\npage 2 by name\npage 2 by price',
        why: 'Both subjects have a value, so it emits immediately, then again each time either changes, with the latest value of the other.',
      },
      {
        key: 'sync-first',
        code: `import { combineLatest, of } from 'rxjs';

combineLatest([of(1, 2), of('a', 'b')]).subscribe(([n, s]) => console.log(n + s));`,
        output: '2a\n2b',
        why: 'The sources are subscribed in order. `of(1, 2)` emits both values synchronously before the second source starts, so only its latest value, `2`, is combined.',
      },
      {
        key: 'empty',
        code: `import { EMPTY, combineLatest, of } from 'rxjs';

combineLatest([of(1), EMPTY]).subscribe({
  next: () => console.log('value'),
  complete: () => console.log('done'),
});`,
        output: 'done',
        why: 'One source completes without ever emitting, so a combination is impossible: `combineLatest` completes without a value. A source that never emits would make it wait forever.',
      },
    ],
  ),
  ...outputFamily(
    'ng-rxjs-combining-fork-join',
    3,
    ['`forkJoin` waits until every source completes, then emits the last value of each, once.'],
    [
      {
        key: 'last-values',
        code: `import { forkJoin, map, of, timer } from 'rxjs';

forkJoin([of(1, 2, 3), timer(30).pipe(map(() => 'x'))]).subscribe(([n, s]) =>
  console.log(n + ' ' + s),
);`,
        output: '3 x',
        why: '`forkJoin` ignores intermediate values: it emits once, after the timer completes, with the last value of each source.',
      },
      {
        key: 'error',
        code: `import { forkJoin, of, throwError } from 'rxjs';

forkJoin([of('user'), throwError(() => new Error('404'))]).subscribe({
  next: () => console.log('loaded'),
  error: (e: Error) => console.log('error ' + e.message),
});`,
        output: 'error 404',
        why: 'If any source fails, `forkJoin` fails right away and the results of the others are lost.',
      },
      {
        key: 'catch-inside',
        code: `import { catchError, forkJoin, of, throwError } from 'rxjs';

forkJoin([
  of('user'),
  throwError(() => new Error('404')).pipe(catchError(() => of('none'))),
]).subscribe(([a, b]) => console.log(a + ' ' + b));`,
        output: 'user none',
        why: 'Catching the error on the one request that may fail turns it into a fallback value, so the page can still load what succeeded.',
      },
    ],
  ),
  ...scenarioFamily(
    'ng-rxjs-combining-choose',
    3,
    'Ask whether the sources complete, and which source should trigger an emission.',
    [
      {
        key: 'dashboard',
        scenario:
          'A dashboard needs the user profile, the settings and the permissions from three HTTP endpoints before it can show anything. Each request responds once.',
        question: 'Which operator fits best?',
        correct: '`forkJoin`',
        wrong: ['`merge`', '`race`', '`withLatestFrom`'],
        why: '`forkJoin` runs the requests in parallel and emits once with all three results. `merge` would emit each result on its own and `race` only the fastest.',
      },
      {
        key: 'filters',
        scenario:
          'A product list must be recomputed whenever the search term or the selected category changes. Both are `BehaviorSubject`s in a service.',
        question: 'Which operator fits best?',
        correct: '`combineLatest`',
        wrong: ['`forkJoin`', '`withLatestFrom`', '`race`'],
        why: '`combineLatest` emits when either source changes, with the latest value of both. `forkJoin` waits for completion, which subjects in a service never do.',
      },
      {
        key: 'value-changes',
        scenario:
          "A component uses `forkJoin([this.form.valueChanges, this.http.get('/api/options')])` to combine form edits with the options. It never emits.",
        question: 'Why?',
        correct:
          '`valueChanges` never completes, and `forkJoin` waits for every source to complete',
        wrong: [
          '`forkJoin` needs at least three sources',
          '`valueChanges` only emits inside the template',
          '`forkJoin` cancels the HTTP request when the form changes',
        ],
        why: 'Use `combineLatest` for streams that keep emitting, or `withLatestFrom` if only one of them should trigger.',
      },
    ],
  ),
  ...outputFamily(
    'ng-rxjs-combining-with-latest',
    4,
    ['With `withLatestFrom`, only the source triggers emissions; the other stream is just read.'],
    [
      {
        key: 'sample',
        code: `import { BehaviorSubject, Subject, withLatestFrom } from 'rxjs';

const clicks = new Subject<string>();
const user = new BehaviorSubject('ada');
clicks.pipe(withLatestFrom(user)).subscribe(([c, u]) => console.log(c + ' ' + u));

clicks.next('save');
user.next('bob');
clicks.next('delete');`,
        output: 'save ada\ndelete bob',
        why: 'Changing `user` does not emit; each click is combined with the user value at that moment.',
      },
      {
        key: 'no-value-yet',
        code: `import { Subject, withLatestFrom } from 'rxjs';

const clicks = new Subject<string>();
const user = new Subject<string>();
clicks.pipe(withLatestFrom(user)).subscribe(([c, u]) => console.log(c + ' ' + u));

clicks.next('a');
user.next('ada');
clicks.next('b');`,
        output: 'b ada',
        why: 'The first click arrives before `user` has any value, so it is dropped silently, a common bug when the other stream is a plain `Subject`.',
      },
      {
        key: 'combine-latest',
        code: `import { BehaviorSubject, Subject, combineLatest } from 'rxjs';

const clicks = new Subject<string>();
const user = new BehaviorSubject('ada');
combineLatest([clicks, user]).subscribe(([c, u]) => console.log(c + ' ' + u));

clicks.next('save');
user.next('bob');
clicks.next('delete');`,
        output: 'save ada\nsave bob\ndelete bob',
        why: 'Unlike `withLatestFrom`, `combineLatest` also emits when `user` changes, repeating the last click, which would trigger the save a second time.',
      },
    ],
  ),
  ...renderFamily(
    'ng-rxjs-combining-async-falsy',
    4,
    '`@if` checks whether the value is truthy, not whether the observable has emitted.',
    [
      {
        key: 'zero',
        code: asyncApp(
          '@if (count$ | async; as count) {\n      <p>{{ count }} items</p>\n    } @else {\n      <p>Loading</p>\n    }',
          'readonly count$ = of(0);',
          'of',
        ),
        correct: 'Loading',
        wrong: ['0 items', 'items', 'Loading 0 items'],
        why: 'The pipe returns `0`, which is falsy, so `@else` renders although the data has arrived. Wrap such values in an object or compare with `null` explicitly.',
      },
      {
        key: 'let',
        code: asyncApp(
          "@let count = count$ | async;\n    <p>{{ count ?? 'Loading' }} items</p>",
          'readonly count$ = of(0);',
          'of',
        ),
        correct: '0 items',
        wrong: ['Loading items', 'items', 'Loading'],
        why: '`@let` stores the latest value, and `??` only replaces `null` or `undefined`, so `0` is shown.',
      },
    ],
  ),
  ...ngCompilesFamily(
    'ng-rxjs-combining-async-compile',
    4,
    'The template compiler checks pipe imports and that `async` may return `null`.',
    [
      {
        key: 'no-import',
        code: `import { Component } from '@angular/core';
import { of } from 'rxjs';

@Component({
  selector: 'app-title',
  template: '<h1>{{ title$ | async }}</h1>',
})
export class Title {
  readonly title$ = of('Orders');
}`,
        compiles: false,
        why: 'A standalone component must import every pipe its template uses: add `AsyncPipe` to `imports`.',
      },
      {
        key: 'as-alias',
        code: `import { Component } from '@angular/core';
import { AsyncPipe } from '@angular/common';
import { of } from 'rxjs';

@Component({
  selector: 'app-user',
  imports: [AsyncPipe],
  template: '@if (user$ | async; as user) { <p>{{ user.name }}</p> }',
})
export class User {
  readonly user$ = of({ name: 'Ada' });
}`,
        compiles: true,
        why: 'Inside the `@if` block, `user` is narrowed to the non-null value, so `user.name` type-checks.',
      },
      {
        key: 'possibly-null',
        code: `import { Component } from '@angular/core';
import { AsyncPipe } from '@angular/common';
import { of } from 'rxjs';

@Component({
  selector: 'app-user',
  imports: [AsyncPipe],
  template: '<p>{{ (user$ | async).name }}</p>',
})
export class User {
  readonly user$ = of({ name: 'Ada' });
}`,
        compiles: false,
        why: '`async` returns `T | null` because there is no value before the first emission, so with strict templates `.name` is an error. Use `?.` or an `@if ... as` block.',
      },
    ],
  ),
  ...multiSelectFamily(
    'ng-rxjs-combining-facts',
    5,
    'Think about subscriptions: who creates them, how many, and when they end.',
    [
      {
        key: 'async-pipe',
        question: 'Which statements about the `async` pipe are true?',
        options: [
          'It subscribes when the view renders and unsubscribes when the view is destroyed',
          'Each use of `| async` in a template creates its own subscription',
          'It returns `null` until the observable emits its first value',
          'It shares one subscription per observable across all components',
          'It waits for the observable to complete before rendering',
        ],
        correct: [
          'It subscribes when the view renders and unsubscribes when the view is destroyed',
          'Each use of `| async` in a template creates its own subscription',
          'It returns `null` until the observable emits its first value',
        ],
        why: 'Every `| async` is an independent subscriber, so a cold HTTP observable used twice sends two requests. It renders each new value and marks the view for checking.',
      },
      {
        key: 'fork-join',
        question: 'Which statements about `forkJoin` are true?',
        options: [
          'It emits at most once',
          'It fails as soon as one of its sources fails',
          'It completes without emitting if a source completes without a value',
          'It emits every time one of its sources emits',
          'It emits as soon as each source has emitted once',
        ],
        correct: [
          'It emits at most once',
          'It fails as soon as one of its sources fails',
          'It completes without emitting if a source completes without a value',
        ],
        why: '`forkJoin` needs the last value of every source after all complete; a source without a value means there is nothing to emit. Emitting on every change is `combineLatest`.',
      },
    ],
  ),
  ...outputFamily(
    'ng-rxjs-combining-glitch',
    5,
    [
      'When one source feeds two inputs of `combineLatest`, each change arrives as two separate emissions.',
    ],
    [
      {
        key: 'derived',
        code: `import { BehaviorSubject, combineLatest, map } from 'rxjs';

const price = new BehaviorSubject(1);
const tax = price.pipe(map((p) => p * 10));
combineLatest([price, tax]).subscribe(([p, t]) => console.log(p + ' ' + t));

price.next(2);`,
        output: '1 10\n2 10\n2 20',
        why: '`price` notifies its subscribers in order: first `combineLatest` gets `2` while `tax` is still `10` (an inconsistent pair), then `tax` updates. Computed signals do not have this glitch.',
      },
      {
        key: 'same-source',
        code: `import { BehaviorSubject, combineLatest } from 'rxjs';

const a = new BehaviorSubject(1);
combineLatest([a, a]).subscribe(([x, y]) => console.log(x + y));

a.next(5);`,
        output: '2\n6\n10',
        why: 'Each input of `combineLatest` is its own subscription. `next(5)` updates the first input (5 + 1), then the second (5 + 5).',
      },
    ],
  ),
];

// ---------------------------------------------------------------- Signals and observables together

export const interop: readonly QuestionSource[] = [
  /** The first Angular questions (ids frozen) stay with the skill that teaches them. */
  ...pick(signalFamilies, 'ng-to-signal'),
  ...choiceFamilyFor(
    'ng-rxjs-interop-choose',
    1,
    'Signals hold state you read now; observables describe events over time.',
    [
      {
        key: 'local-state',
        question:
          'A component tracks whether a panel is expanded and shows it in the template. What is the simplest fit?',
        correct: 'A signal: `expanded = signal(false)`',
        wrong: [
          'A `BehaviorSubject` read with the `async` pipe',
          'An observable created with `interval`',
          'A `Subject` subscribed in `ngOnInit`',
        ],
        why: 'Simple synchronous state is what signals are for: read it with `expanded()`, change it with `set` or `update`, no subscriptions to manage.',
      },
      {
        key: 'events',
        question:
          'A search must wait until the user stops typing for 300 ms and drop outdated requests. What fits best?',
        correct:
          'An observable pipeline with `debounceTime` and `switchMap`, turned into a signal for the template if needed',
        wrong: [
          'A `computed` signal that calls the search API',
          'A `linkedSignal` whose computation waits 300 ms',
          'A plain signal updated in the `(input)` handler',
        ],
        why: 'Timing and cancellation are where RxJS shines. `toSignal` can then hand the results to the template.',
      },
    ],
  ),
  ...renderFamily(
    'ng-rxjs-interop-to-signal-render',
    2,
    '`toSignal` subscribes right away; the signal holds the initial value until the observable emits.',
    [
      {
        key: 'initial',
        code: `import { Component } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { of } from 'rxjs';

@Component({
  selector: 'app-drinks',
  template: \`
    @for (drink of drinks(); track drink) {
      <li>{{ drink }}</li>
    } @empty {
      <li>None</li>
    }
  \`,
})
export class App {
  readonly drinks = toSignal(of(['tea', 'coffee']), { initialValue: [] });
}`,
        correct: 'tea coffee',
        wrong: ['None', 'None tea coffee', 'tea,coffee'],
        why: '`of` emits synchronously when `toSignal` subscribes, so the signal already holds the list at the first render.',
      },
      {
        key: 'never',
        code: `import { Component } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NEVER, type Observable } from 'rxjs';

@Component({
  selector: 'app-status',
  template: '<p>{{ status() }}</p>',
})
export class App {
  private readonly status$: Observable<string> = NEVER;
  readonly status = toSignal(this.status$, { initialValue: 'Loading' });
}`,
        correct: 'Loading',
        wrong: ['Loading...', 'undefined', 'null'],
        why: 'The observable has not emitted, so the signal holds its `initialValue`.',
      },
      {
        key: 'service',
        code: `import { Component, Injectable, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { BehaviorSubject } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class UserStore {
  private readonly user = new BehaviorSubject('guest');
  readonly user$ = this.user.asObservable();
}

@Component({
  selector: 'app-greeting',
  template: '<p>Hello {{ user() }}</p>',
})
export class App {
  readonly user = toSignal(inject(UserStore).user$, { requireSync: true });
}`,
        correct: 'Hello guest',
        wrong: ['Hello', 'Hello undefined', 'Hello null'],
        why: 'A `BehaviorSubject` emits its current value synchronously on subscription, which is exactly what `requireSync` needs; the signal type has no `undefined`.',
      },
    ],
  ),
  ...blankFamily(
    'ng-rxjs-interop-take-until-destroyed',
    2,
    'Angular has an operator that completes a stream when the component is destroyed; outside the constructor it needs to be told which component.',
    [
      {
        key: 'constructor',
        prompt: 'Complete the code so the timer stops when the component is destroyed.',
        template: `import { Component, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { interval } from 'rxjs';

@Component({ selector: 'app-clock', template: '{{ ticks() }}' })
export class Clock {
  readonly ticks = signal(0);
  constructor() {
    interval(1000)
      .pipe({{blank:op}}())
      .subscribe(() => this.ticks.update((n) => n + 1));
  }
}`,
        blanks: { op: ['takeUntilDestroyed'] },
        why: 'In the constructor (an injection context) `takeUntilDestroyed()` finds the component’s `DestroyRef` itself and completes the stream on destroy.',
      },
      {
        key: 'on-init',
        prompt:
          'Complete the code so the timer started in `ngOnInit` stops when the component is destroyed.',
        template: `import { Component, DestroyRef, inject, signal, type OnInit } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { interval } from 'rxjs';

@Component({ selector: 'app-clock', template: '{{ ticks() }}' })
export class Clock implements OnInit {
  private readonly destroyRef = inject(DestroyRef);
  readonly ticks = signal(0);
  ngOnInit() {
    interval(1000)
      .pipe(takeUntilDestroyed(this.{{blank:ref}}))
      .subscribe(() => this.ticks.update((n) => n + 1));
  }
}`,
        blanks: { ref: ['destroyRef'] },
        why: '`ngOnInit` is not an injection context, so pass the `DestroyRef` injected in a field.',
      },
    ],
  ),
  ...typeFamily(
    'ng-rxjs-interop-rx-resource-type',
    3,
    'A resource has no value while it loads, unless you give it a default.',
    [
      {
        key: 'no-default',
        code: `import { signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { of } from 'rxjs';
const userId = signal(1);
const user = rxResource({
  params: () => userId(),
  stream: ({ params }) => of('user ' + params),
});`,
        expression: 'user.value',
        correct: 'WritableSignal<string | undefined>',
        wrong: ['WritableSignal<string>', 'Observable<string>', 'Signal<Observable<string>>'],
        why: '`rxResource` (stable since Angular 22) exposes the latest value as a signal; before the first value arrives it is `undefined`. Its `value` is writable, for local overrides.',
      },
      {
        key: 'default',
        code: `import { signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { of } from 'rxjs';
const userId = signal(1);
const user = rxResource({
  params: () => userId(),
  stream: ({ params }) => of('user ' + params),
  defaultValue: '',
});`,
        expression: 'user.value',
        correct: 'WritableSignal<string>',
        wrong: [
          'WritableSignal<string | undefined>',
          'Signal<string | null>',
          'Observable<string>',
        ],
        why: '`defaultValue` is used while loading (and on error), so `undefined` disappears from the type.',
      },
    ],
    ngTypes,
  ),
  ...scenarioFamily(
    'ng-rxjs-interop-scenarios',
    3,
    'Look for the tool that ties the subscription to the component and cancels outdated work.',
    [
      {
        key: 'leak',
        scenario:
          'A component subscribes in its constructor: `this.store.items$.subscribe((items) => this.count.set(items.length))`, where `items$` comes from a root service. After opening and leaving the page ten times, one store change runs the callback ten times.',
        question: 'What is the best fix?',
        correct:
          'Add `takeUntilDestroyed()` before `subscribe`, or replace the subscription with `toSignal`',
        wrong: [
          'Move the `subscribe` call from the constructor to `ngOnInit`',
          'Add `shareReplay(1)` to `items$` in the service',
          'Add `distinctUntilChanged()` before `subscribe`',
        ],
        why: 'The root service outlives every component, so each destroyed component left a live subscription behind. Both fixes end the subscription with the component.',
      },
      {
        key: 'effect-subscribe',
        scenario:
          "A component loads a user with `effect(() => this.http.get<User>('/api/users/' + this.id()).subscribe((u) => this.user.set(u)))`. When the id changes quickly, an older user sometimes replaces the newer one.",
        question: 'What is the best fix?',
        correct: 'Load the user with `rxResource`, using `() => this.id()` as its `params`',
        wrong: [
          'Wrap the `subscribe` call in `untracked`',
          'Replace `effect` with `computed`',
          'Add `takeUntilDestroyed()` to the HTTP call',
        ],
        why: '`rxResource` unsubscribes from the previous stream when `params` change, so an outdated response is dropped, and it exposes loading and error states as signals.',
      },
      {
        key: 'route-param',
        scenario:
          'A component must react to its `:id` route parameter as a signal, and the route can change from `/items/1` to `/items/2` without the component being recreated.',
        question: 'Which field declaration works?',
        correct:
          "`readonly id = toSignal(inject(ActivatedRoute).paramMap.pipe(map((p) => p.get('id'))))`",
        wrong: [
          "`readonly id = signal(inject(ActivatedRoute).snapshot.paramMap.get('id'))`",
          '`readonly id = computed(() => inject(ActivatedRoute).paramMap)`',
          '`readonly id = toObservable(inject(ActivatedRoute).paramMap)`',
        ],
        why: '`paramMap` emits on every navigation, and `toSignal` keeps the signal up to date. The snapshot is read only once, so it misses later changes. (Router input binding is another option.)',
      },
    ],
  ),
  ...throwsFamily(
    'ng-rxjs-interop-injection-context',
    3,
    'These helpers find the component through dependency injection, which is only available while the class is being created.',
    [
      {
        key: 'to-signal-on-init',
        code: `import { Component, type OnInit, type Signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { of } from 'rxjs';

@Component({ selector: 'app-root', template: '{{ value?.() }}' })
export class App implements OnInit {
  value?: Signal<number | undefined>;
  ngOnInit() {
    this.value = toSignal(of(1));
  }
}`,
        component: 'App',
        error: 'NG0203',
        correct:
          'It fails with NG0203: `toSignal` must be called in an injection context, such as a field initializer',
        wrong: [
          'It renders `1`',
          'It renders nothing, because `ngOnInit` runs after the first render',
          'It fails with NG0100, because `value` changed after it was checked',
        ],
        why: '`toSignal` injects `DestroyRef` to unsubscribe later. Declare it as a field, or pass `{ injector }` when it must be created later.',
      },
      {
        key: 'to-observable-click',
        code: `import { Component, signal } from '@angular/core';
import { toObservable } from '@angular/core/rxjs-interop';

@Component({ selector: 'app-root', template: '<button (click)="watch()">Watch</button>' })
export class App {
  readonly count = signal(0);
  watch() {
    toObservable(this.count).subscribe((n) => console.log(n));
  }
}`,
        actions: [{ click: 'button' }],
        component: 'App',
        error: 'NG0203',
        correct:
          'Clicking fails with NG0203: `toObservable` must be called in an injection context',
        wrong: [
          'Clicking logs `0`',
          'Clicking logs nothing until `count` changes',
          'It is a compile error, because `toObservable` is only allowed as a field initializer',
        ],
        why: '`toObservable` creates an effect, which needs an injector. Create the observable in a field and subscribe to it in the handler, or pass `{ injector }`.',
      },
      {
        key: 'take-until-destroyed-on-init',
        code: `import { Component, type OnInit } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { interval } from 'rxjs';

@Component({ selector: 'app-root', template: 'Polling' })
export class App implements OnInit {
  ngOnInit() {
    interval(1000).pipe(takeUntilDestroyed()).subscribe();
  }
}`,
        component: 'App',
        error: 'NG0203',
        correct:
          'It fails with NG0203: without an argument, `takeUntilDestroyed` must run in an injection context',
        wrong: [
          'It renders `Polling` and stops the timer on destroy',
          'It renders `Polling` but the timer never stops',
          'It is a compile error, because `ngOnInit` cannot use operators',
        ],
        why: 'Without an argument the operator injects `DestroyRef`. In `ngOnInit`, pass one injected in a field: `takeUntilDestroyed(this.destroyRef)`.',
      },
    ],
  ),
  ...logsFamily(
    'ng-rxjs-interop-to-observable',
    4,
    '`toObservable` pushes values from an effect, which runs later, not on every `set`.',
    [
      {
        key: 'batched',
        code: `import { Component, signal } from '@angular/core';
import { toObservable } from '@angular/core/rxjs-interop';

@Component({ selector: 'app-root', template: '{{ count() }}' })
export class App {
  readonly count = signal(0);
  constructor() {
    toObservable(this.count).subscribe((v) => console.log('obs ' + v));
    this.count.set(1);
    this.count.set(2);
    console.log('sync');
  }
}`,
        component: 'App',
        correct: 'sync, obs 2',
        wrong: ['obs 0, obs 1, obs 2, sync', 'obs 0, sync, obs 2', 'sync, obs 0, obs 1, obs 2'],
        why: 'Nothing is emitted synchronously. When the effect behind `toObservable` first runs, the signal is already `2`, so intermediate values are never seen.',
      },
      {
        key: 'click',
        code: `import { Component, signal } from '@angular/core';
import { toObservable } from '@angular/core/rxjs-interop';

@Component({ selector: 'app-root', template: '<button (click)="addTwo()">+2</button>' })
export class App {
  readonly count = signal(0);
  constructor() {
    toObservable(this.count).subscribe((v) => console.log('count ' + v));
  }
  addTwo() {
    this.count.update((n) => n + 1);
    this.count.update((n) => n + 1);
  }
}`,
        component: 'App',
        actions: [{ click: 'button' }],
        correct: 'count 0, count 2',
        wrong: ['count 0, count 1, count 2', 'count 2', 'count 1, count 2'],
        why: 'The first run of the effect emits `0`. Both updates in the click handler happen before the effect runs again, so the observable emits `2` once.',
      },
    ],
  ),
  ...throwsFamily(
    'ng-rxjs-interop-require-sync',
    4,
    '`requireSync` is a promise you make: the observable has a value the moment `toSignal` subscribes.',
    [
      {
        key: 'timer',
        code: `import { Component } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { timer } from 'rxjs';

@Component({ selector: 'app-root', template: '{{ value() }}' })
export class App {
  readonly value = toSignal(timer(10), { requireSync: true });
}`,
        component: 'App',
        error: 'NG0601',
        correct:
          'It fails with NG0601: the observable did not emit synchronously when `toSignal` subscribed',
        wrong: [
          'It renders `0` after 10 ms',
          'It renders nothing at first and `0` after 10 ms',
          'It renders `undefined`, then `0`',
        ],
        why: '`timer` emits later, so there is no value for the signal to start with. Use `initialValue` for asynchronous sources.',
      },
      {
        key: 'subject',
        code: `import { Component } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { Subject } from 'rxjs';

@Component({ selector: 'app-root', template: '{{ value() }}' })
export class App {
  private readonly updates = new Subject<string>();
  readonly value = toSignal(this.updates, { requireSync: true });
}`,
        component: 'App',
        error: 'NG0601',
        correct:
          'It fails with NG0601: a plain `Subject` has no value to emit when `toSignal` subscribes',
        wrong: [
          'It renders an empty string until the first `next`',
          'It renders `undefined` until the first `next`',
          'It is a compile error, because `requireSync` only accepts a `BehaviorSubject`',
        ],
        why: 'A `Subject` stores nothing. A `BehaviorSubject` would satisfy `requireSync`, because it emits its current value immediately.',
      },
    ],
  ),
  ...renderFamily(
    'ng-rxjs-interop-rx-resource',
    4,
    'A resource exposes its state as signals: `status()`, `hasValue()`, `value()` and `error()`.',
    [
      {
        key: 'params-change',
        code: `import { Component, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { of } from 'rxjs';

@Component({
  selector: 'app-user',
  template: \`
    <button (click)="id.set(2)">Next</button>
    @if (user.hasValue()) {
      <p>{{ user.value() }}</p>
    } @else {
      <p>Loading</p>
    }
  \`,
})
export class App {
  readonly id = signal(1);
  readonly user = rxResource({
    params: () => this.id(),
    stream: ({ params }) => of('user ' + params),
  });
}`,
        actions: [{ click: 'button' }],
        correct: 'Next user 2',
        wrong: ['Next user 1', 'Next Loading', 'Next user 1 user 2'],
        why: 'Changing `id` changes `params`, so the resource subscribes to a new stream and shows its value once it has loaded.',
      },
      {
        key: 'error',
        code: `import { Component } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { throwError } from 'rxjs';

@Component({ selector: 'app-user', template: '<p>{{ user.status() }}</p>' })
export class App {
  readonly user = rxResource<string, number>({
    params: () => 1,
    stream: () => throwError(() => new Error('404')),
  });
}`,
        correct: 'error',
        wrong: ['loading', 'idle', '404'],
        why: 'A failed stream puts the resource in the `error` status and `error()` holds the error. Reading `value()` in that state would throw, so check `hasValue()` or `status()` first.',
      },
      {
        key: 'idle',
        code: `import { Component, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { of } from 'rxjs';

@Component({ selector: 'app-user', template: '<p>{{ user.status() }}</p>' })
export class App {
  readonly id = signal<number | undefined>(undefined);
  readonly user = rxResource({
    params: () => this.id(),
    stream: ({ params }) => of('user ' + params),
  });
}`,
        correct: 'idle',
        wrong: ['loading', 'resolved', 'error'],
        why: 'When `params` returns `undefined`, the resource does not call `stream` at all and stays `idle`, a handy way to wait until an id is selected.',
      },
    ],
  ),
  ...multiSelectFamily(
    'ng-rxjs-interop-facts',
    5,
    'Think about when each helper subscribes, when it stops, and how values are delivered.',
    [
      {
        key: 'to-signal',
        question: 'Which statements about `toSignal` are true?',
        options: [
          'It subscribes immediately when `toSignal` is called, not when the signal is first read',
          'It unsubscribes automatically when its component (or injector) is destroyed',
          'If the observable errors, reading the signal throws that error',
          'It subscribes again every time the signal is read in a template',
          'It can be called in any method, such as a click handler, without extra options',
        ],
        correct: [
          'It subscribes immediately when `toSignal` is called, not when the signal is first read',
          'It unsubscribes automatically when its component (or injector) is destroyed',
          'If the observable errors, reading the signal throws that error',
        ],
        why: 'One subscription lives as long as the injection context it was created in. Errors are rethrown when the signal is read, so catch them in the pipe if the UI should keep working.',
      },
      {
        key: 'to-observable',
        question: 'Which statements about `toObservable` and `takeUntilDestroyed` are true?',
        options: [
          'Several synchronous `set` calls can result in a single emission from `toObservable`',
          '`takeUntilDestroyed()` without arguments must be called in an injection context',
          '`takeUntilDestroyed` completes the stream when the component is destroyed',
          '`toObservable` emits each new value synchronously inside `set`',
          '`takeUntilDestroyed` belongs at the start of the pipe, before `switchMap`',
        ],
        correct: [
          'Several synchronous `set` calls can result in a single emission from `toObservable`',
          '`takeUntilDestroyed()` without arguments must be called in an injection context',
          '`takeUntilDestroyed` completes the stream when the component is destroyed',
        ],
        why: '`toObservable` emits from an effect, so it sees only the value at the time the effect runs. Put `takeUntilDestroyed` last, otherwise inner subscriptions created after it can outlive the component.',
      },
    ],
  ),
];
