import type { LessonSource } from '@pracstack/content-model';
import { doc, fragment, ts } from '../helpers';

export const reactivityLessons: readonly LessonSource[] = [
  // ------------------------------------------------------------------ ng-signals
  {
    skillId: 'ng-signals',
    version: 1,
    versions: 'Angular 20 and later (signals are the default way to hold state)',
    summary:
      'Signals hold a value and tell Angular when it changes; computed signals derive new values from them, so the screen and your code always agree.',
    objectives: [
      'Create a writable signal, read it by calling it, and change it with `set` and `update`.',
      'Derive values with `computed` and explain when the calculation runs.',
      'Predict which signals a `computed` depends on, including conditional reads.',
      'Expose state from a class as a read-only signal with `asReadonly`.',
      'Recognize when a value should be derived instead of stored.',
    ],
    introduction: [
      {
        kind: 'paragraph',
        text: 'A signal is a wrapper around a value. You read it by calling it like a function, and you change it through its own methods. Because every read and every write goes through the signal, Angular always knows who uses a value and when it changed: templates, `computed` values and effects that read a signal are updated when it changes.',
      },
      {
        kind: 'code',
        caption: 'Create, read, write and derive.',
        code: ts(
          `import { computed, signal } from '@angular/core';

const celsius = signal(20);
const fahrenheit = computed(() => (celsius() * 9) / 5 + 32);

console.log(fahrenheit());
celsius.set(25);
console.log(fahrenheit());
celsius.update((c) => c - 5);
console.log(celsius(), fahrenheit());`,
          '68\n77\n20 68',
        ),
      },
      {
        kind: 'paragraph',
        text: '`signal(20)` returns a `WritableSignal<number>`. `set` replaces the value; `update` receives the current value and returns the next one, which is handy when the new value depends on the old. `computed` returns a read-only `Signal`: you never set it, it follows the signals it reads.',
      },
      {
        kind: 'note',
        tone: 'tip',
        text: 'In a template you also call the signal: `{{ total() }}`. Calling a signal in a template is cheap and is exactly how the template subscribes to it.',
      },
    ],
    concepts: [
      {
        term: 'Writable and read-only signals',
        text: '`signal(value)` returns a `WritableSignal<T>` with `set`, `update` and `asReadonly`. `computed(fn)` and `asReadonly()` return a `Signal<T>`, which can only be read. The types make it clear who is allowed to change a value.',
      },
      {
        term: 'Only real changes count',
        text: 'A signal compares the new value with the old one using `Object.is`. Setting the value it already holds is not a change, so nothing that depends on it is recalculated or re-rendered.',
      },
      {
        term: 'Computed values are lazy and memoized',
        text: 'A `computed` does nothing when it is created. It calculates on the first read, caches the result, and returns the cache until one of its dependencies changes. A change only marks it stale; the next read recalculates once, however many writes happened in between.',
      },
      {
        term: 'Dynamic dependencies',
        text: 'The dependencies of a `computed` are the signals it actually read during its last run. A signal read only inside a branch that did not run is not a dependency until that branch runs.',
      },
      {
        term: 'Pure derivations',
        text: 'A `computed` must only calculate. Writing a signal inside it is an error (NG0600), and two computed values that read each other form a cycle, which Angular also reports as an error.',
      },
    ],
    syntax: [
      {
        title: 'Signal basics',
        code: fragment(
          'typescript',
          `const count = signal(0);                 // WritableSignal<number>
const items = signal<string[]>([]);       // explicit type when the start value is too narrow
count();                                  // read
count.set(5);                             // replace
count.update((n) => n + 1);               // derive the next value from the current one
const doubled = computed(() => count() * 2); // Signal<number>, read-only
const view = count.asReadonly();          // Signal<number>, same value, no set or update`,
        ),
      },
    ],
    examples: [
      {
        title: 'Lazy, cached and recalculated once',
        goal: 'Count how often a computed value really runs.',
        code: ts(
          `import { computed, signal } from '@angular/core';

let runs = 0;
const words = signal(['tea', 'coffee']);
const longest = computed(() => {
  runs++;
  return words().reduce((a, b) => (b.length > a.length ? b : a), '');
});

console.log('runs before reading:', runs);
longest();
longest();
console.log('runs after two reads:', runs);
words.set(['tea', 'espresso']);
words.set(['tea', 'hot chocolate']);
console.log(longest(), runs);`,
          'runs before reading: 0\nruns after two reads: 1\nhot chocolate 2',
        ),
        steps: [
          'Creating `longest` runs nothing, so `runs` is still 0.',
          'The first read calculates and caches; the second read returns the cached value.',
          'Each `set` only marks `longest` as stale. Nothing is calculated until the next read.',
          'That read runs the function once, with the latest list: two runs in total.',
        ],
      },
      {
        title: 'Dependencies change with the branch taken',
        goal: 'See that a signal read only in a branch that did not run is not a dependency.',
        code: ts(
          `import { computed, signal } from '@angular/core';

let runs = 0;
const useNickname = signal(false);
const nickname = signal('Bo');
const fullName = signal('Robert Stone');
const display = computed(() => {
  runs++;
  return useNickname() ? nickname() : fullName();
});

display();
nickname.set('Bobby');
display();
console.log('runs:', runs);

useNickname.set(true);
console.log(display());
nickname.set('Rob');
console.log(display(), 'runs:', runs);`,
          'runs: 1\nBobby\nRob runs: 3',
        ),
        steps: [
          'The first run reads `useNickname` and `fullName`, so those are the only dependencies.',
          'Changing `nickname` does not affect `display`: the second read uses the cache, and `runs` stays 1.',
          'Switching `useNickname` reruns it; now the branch reads `nickname`, which becomes a dependency.',
          'So the later change to `nickname` triggers a third run.',
        ],
      },
      {
        title: 'A store that controls its own writes',
        goal: 'Share state through a service without letting every caller change it directly.',
        code: ts(
          `import { Injectable, computed, signal } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class PlaylistStore {
  private readonly songs = signal<readonly string[]>([]);

  readonly all = this.songs.asReadonly();
  readonly count = computed(() => this.songs().length);

  add(title: string): void {
    this.songs.update((list) => [...list, title]);
  }
}

const store = new PlaylistStore();
store.add('Blue in Green');
store.add('So What');
console.log(store.count(), store.all().join(' / '));`,
          '2 Blue in Green / So What',
        ),
        steps: [
          'The writable signal is `private`, so only the store’s methods can call `set` or `update`.',
          '`asReadonly()` exposes the same signal as a `Signal<readonly string[]>`: callers see every change but cannot write.',
          '`count` is a `computed`, so no method can forget to keep it in sync.',
          'Components inject the store, read `store.all()` in templates, and call `store.add(...)` to change it.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Using the signal instead of its value',
        text: 'A signal is a function. Comparing or calculating with `price` instead of `price()` is a type error in TypeScript, and in a template `{{ price }}` does not show the value (the compiler warns about a signal that is not called). Always call it to read.',
        wrong: fragment('typescript', 'const withTax = price * 1.2; // error: price is a function'),
        right: fragment('typescript', 'const withTax = computed(() => price() * 1.2);'),
      },
      {
        title: 'Storing a value that could be derived',
        text: 'Keeping a `total` signal next to `items` and calling `total.set(...)` in every method works until one method forgets. Anything calculable from other signals belongs in a `computed`, which cannot get out of sync.',
      },
      {
        title: 'Thinking `readonly` protects a signal',
        text: '`readonly count = signal(0)` only stops reassigning the field; anyone can still call `count.set(...)`. Keep the writable signal private and expose `asReadonly()` or a `computed`.',
      },
      {
        title: 'Side effects inside `computed`',
        text: 'Logging, counting reads, saving or writing another signal inside a `computed` is wrong: it runs lazily, maybe never, maybe once for many changes, and signal writes there throw NG0600. Keep `computed` pure and put side effects in event handlers or effects.',
      },
    ],
    api: [
      {
        name: 'signal',
        signature: 'signal<T>(initial: T, options?: { equal?, debugName? }): WritableSignal<T>',
        summary: 'Creates a writable signal holding `initial`.',
      },
      {
        name: 'set / update',
        signature: 'sig.set(value): void   sig.update((current) => next): void',
        summary:
          'Replace the value, or compute it from the current one. Equal values (by `Object.is` or `equal`) are ignored.',
      },
      {
        name: 'asReadonly',
        signature: 'sig.asReadonly(): Signal<T>',
        summary: 'A read-only view of the same signal, not a copy: it shows every later write.',
      },
      {
        name: 'computed',
        signature: 'computed<T>(fn: () => T, options?: { equal?, debugName? }): Signal<T>',
        summary: 'A lazy, memoized value derived from the signals `fn` reads.',
      },
      {
        name: 'isSignal',
        signature: 'isSignal(value): value is Signal<unknown>',
        summary: 'Checks at run time whether a value is a signal.',
      },
    ],
    patterns: [
      {
        title: 'Component state as signals',
        text: 'Keep a component’s changing values in signals and derive everything else with `computed`. The template reads them, event handlers write them, and Angular updates exactly the views that read a changed signal.',
      },
      {
        title: 'Private writable, public read-only',
        text: 'Services that share state expose `Signal` values and methods that change them. Every change goes through a method you can log, validate and test.',
      },
    ],
    docs: [
      doc('Angular: Signals', 'https://angular.dev/guide/signals'),
      doc('Angular API: signal', 'https://angular.dev/api/core/signal'),
      doc('Angular API: computed', 'https://angular.dev/api/core/computed'),
    ],
  },

  // ------------------------------------------------------------------ ng-signal-immutability
  {
    skillId: 'ng-signal-immutability',
    version: 1,
    versions: 'Angular 20 and later',
    summary:
      'Signals notice a change only when they are given a different value, so objects and arrays in signals are replaced, never changed in place.',
    objectives: [
      'Explain why mutating an array or object held in a signal does not notify anything.',
      'Update arrays and nested objects immutably with spread, `map` and `filter`.',
      'Use a custom `equal` function on a signal or computed, and recognize when it drops writes.',
      'Use read-only types so the compiler rejects in-place mutation.',
    ],
    introduction: [
      {
        kind: 'paragraph',
        text: 'When you write a signal, it compares the old and the new value with `Object.is`. For numbers and strings that compares the values. For objects and arrays it compares references: the same array, even with new items pushed into it, is equal to itself. So `list().push(x)` changes the data but not the signal, and nothing that depends on it is told.',
      },
      {
        kind: 'code',
        caption: 'The data changed, the signal did not.',
        code: ts(
          `import { computed, signal } from '@angular/core';

const scores = signal([70, 85]);
const best = computed(() => Math.max(...scores()));

console.log(best());
scores().push(99);
console.log(best());
scores.set([...scores()]);
console.log(best());`,
          '85\n85\n99',
        ),
      },
      {
        kind: 'paragraph',
        text: 'After `push` the array really contains 99, but `best` still returns its cached 85: the signal holds the same reference, so it never marked `best` as stale. Storing a new array (here a copy) is a change, and `best` recalculates.',
      },
      {
        kind: 'note',
        tone: 'warning',
        text: 'In-place mutation sometimes appears to work, because something else (a click in the same component, for example) refreshed a view that re-reads the array. A `computed`, an effect or an `OnPush` child will still miss it. Treat it as a bug even when the screen looks right.',
      },
    ],
    concepts: [
      {
        term: 'Reference equality',
        text: 'By default a signal treats a write as a change when `Object.is(old, new)` is false. A new object with the same content is a change; the same object with different content is not. `Object.is` also treats `NaN` as equal to itself.',
      },
      {
        term: 'Immutable updates',
        text: 'Build a new value instead of changing the old one: spread (`[...list, item]`, `{ ...obj, field }`), `map`, `filter` and `slice` return new arrays. `push`, `splice`, `sort`, `reverse` and `Object.assign(obj, ...)` change the existing value and return it.',
      },
      {
        term: 'Copy every level you change',
        text: 'For nested data, create a new object at each level on the path to the change and reuse the untouched parts. Copying only the outer object and then mutating an inner one still changes data that the old value shares.',
      },
      {
        term: 'Custom equality',
        text: '`signal(value, { equal })` and `computed(fn, { equal })` replace `Object.is`. When `equal` returns `true`, the write is discarded completely, and for a computed, consumers are not notified. Use it to skip work when a new value is truly equivalent, never to ignore fields that matter.',
      },
      {
        term: 'Read-only types',
        text: 'Typing state as `readonly T[]` or with `readonly` properties makes `push` and property assignment compile errors, so the compiler guides you to an immutable update.',
      },
    ],
    syntax: [
      {
        title: 'Common immutable updates',
        code: fragment(
          'typescript',
          `list.update((l) => [...l, item]);                          // add
list.update((l) => l.filter((x) => x.id !== id));          // remove
list.update((l) => l.map((x) => (x.id === id ? { ...x, done: true } : x))); // change one
list.update((l) => [...l].sort(byName));                   // sort a copy
user.update((u) => ({ ...u, address: { ...u.address, city } })); // nested field`,
        ),
      },
    ],
    examples: [
      {
        title: 'Changing a nested field',
        goal: 'Change the editor font size in a settings object without mutating, and keep the rest.',
        code: ts(
          `import { computed, signal } from '@angular/core';

interface Settings {
  readonly theme: string;
  readonly editor: { readonly fontSize: number; readonly wordWrap: boolean };
}

const settings = signal<Settings>({ theme: 'dark', editor: { fontSize: 14, wordWrap: true } });
const fontLabel = computed(() => settings().editor.fontSize + 'px');
const before = settings();

settings.update((s) => ({ ...s, editor: { ...s.editor, fontSize: 16 } }));

console.log(fontLabel(), settings().editor.wordWrap, settings().theme);
console.log('old value untouched:', before.editor.fontSize);`,
          '16px true dark\nold value untouched: 14',
        ),
        steps: [
          'The outer object and the `editor` object are both new, so the signal sees a new reference.',
          '`...s.editor` copies `wordWrap` before `fontSize` is overwritten; `...s` keeps `theme`.',
          'The previous value is never changed, which is what makes comparing by reference safe.',
          'The `readonly` properties mean that `s.editor.fontSize = 16` would not even compile.',
        ],
      },
      {
        title: 'Stopping needless work with `equal` on a computed',
        goal: 'Recalculate an expensive view only when the list of open ticket ids really changes.',
        code: ts(
          `import { computed, signal } from '@angular/core';

interface Ticket {
  readonly id: number;
  readonly open: boolean;
}

const sameIds = (a: readonly number[], b: readonly number[]) =>
  a.length === b.length && a.every((id, i) => id === b[i]);

const tickets = signal<readonly Ticket[]>([
  { id: 1, open: true },
  { id: 2, open: false },
]);
const openIds = computed(() => tickets().filter((t) => t.open).map((t) => t.id), {
  equal: sameIds,
});
let draws = 0;
const board = computed(() => {
  draws++;
  return 'open: ' + openIds().join(',');
});

board();
tickets.set([
  { id: 1, open: true },
  { id: 2, open: false },
]);
board();
tickets.update((list) => [...list, { id: 3, open: true }]);
console.log(board(), 'draws:', draws);`,
          'open: 1,3 draws: 2',
        ),
        steps: [
          'Every `set` stores a new array, so `openIds` recalculates and produces a new array each time.',
          'Its `equal` compares the ids. After the first `set` the result is `[1]` again, so `openIds` keeps its old value and does not notify `board`.',
          'Adding an open ticket gives `[1, 3]`, a real change, so `board` runs a second time.',
          'Without `equal`, every new array would count as a change and `board` would run three times.',
        ],
      },
      {
        title: 'Letting the compiler reject mutation',
        goal: 'Make in-place changes to a list a compile error.',
        code: ts(`import { signal } from '@angular/core';

interface Track {
  readonly title: string;
  readonly plays: number;
}

export const tracks = signal<readonly Track[]>([{ title: 'Intro', plays: 0 }]);

export function play(title: string): void {
  // tracks().push(...) and track.plays++ would not compile.
  tracks.update((list) =>
    list.map((t) => (t.title === title ? { ...t, plays: t.plays + 1 } : t)),
  );
}`),
        steps: [
          '`readonly Track[]` has no `push`, `splice` or `sort`, so mutation is caught at build time.',
          '`readonly` properties make `t.plays++` an error too.',
          '`map` returns a new array with a new object only for the changed track; the other tracks are reused.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Mutating and then writing the same reference',
        text: 'An updater that changes the array and returns it, such as `update((l) => { l.push(x); return l; })`, hands the signal the same reference. `Object.is` says equal, so the write is ignored. Return a new array.',
        wrong: fragment(
          'typescript',
          'cart.update((items) => { items.push(item); return items; });',
        ),
        right: fragment('typescript', 'cart.update((items) => [...items, item]);'),
      },
      {
        title: 'Methods that work in place',
        text: '`sort`, `reverse`, `splice`, `fill` and `Object.assign(target, ...)` change the value they are called on. Copy first (`[...list].sort()`) or use a method that returns a new value, such as `filter`, `map` or `slice`.',
      },
      {
        title: 'Copying only the outer object',
        text: '`{ ...settings }` creates a new outer object, but its `editor` is still the old object. Assigning `copy.editor.fontSize = 16` then changes the previous value as well. Copy each level on the path to the change.',
      },
      {
        title: 'An `equal` that ignores data',
        text: 'An `equal` that compares only ids reports an edited record as equal to the old one, and the signal keeps the old record: the edit is lost, not just unannounced. Compare every field that consumers display or use, or keep the default.',
      },
    ],
    api: [
      {
        name: 'equal option',
        signature: 'signal(value, { equal: (a, b) => boolean })  computed(fn, { equal })',
        summary:
          'Decides whether a new value is a change. Defaults to `Object.is`; `true` means the new value is dropped.',
      },
      {
        name: 'Object.is',
        signature: 'Object.is(a, b): boolean',
        summary:
          'The default comparison: same reference for objects, same value for primitives, `NaN` equal to `NaN`.',
      },
    ],
    patterns: [
      {
        title: 'Small update helpers',
        text: 'Stores often wrap the common updates in methods (`add`, `remove`, `rename`) that each return new data. Components never see the writable signal, so in-place mutation cannot sneak in from a template or another service.',
      },
      {
        title: 'Equality at the boundary',
        text: 'When a poll or a socket delivers fresh objects that are often identical, compare them once, in an `equal` on the signal or on the first `computed`, so that the rest of the graph and the views below stay quiet.',
      },
    ],
    docs: [
      doc('Angular: Signals', 'https://angular.dev/guide/signals'),
      doc('Angular API: signal', 'https://angular.dev/api/core/signal'),
      doc('Angular API: ValueEqualityFn', 'https://angular.dev/api/core/ValueEqualityFn'),
    ],
  },

  // ------------------------------------------------------------------ ng-effects
  {
    skillId: 'ng-effects',
    version: 1,
    versions: 'Angular 20 and later (effects stable; signal writes allowed by default)',
    summary:
      'An effect runs code whenever the signals it reads change, for side effects outside the signal graph such as storage, logging or non-Angular libraries.',
    objectives: [
      'Decide whether a job belongs in an `effect`, a `computed` or an event handler.',
      'Predict when an effect runs: once at the start, then after changes, batched and scheduled.',
      'Create effects in an injection context, or pass an `injector` when that is not possible.',
      'Release resources with the `onCleanup` callback.',
      'Read signals without tracking them using `untracked`.',
    ],
    introduction: [
      {
        kind: 'paragraph',
        text: 'An effect is a function that Angular runs once to learn which signals it reads, and again whenever one of them changes. It returns nothing useful: its whole point is to do something outside the signal world, such as writing to `localStorage`, sending an analytics event or updating a chart library that knows nothing about Angular.',
      },
      {
        kind: 'code',
        caption: 'An effect in a component, observed with the real framework.',
        code: ts(
          `import { Component, effect, signal } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';

@Component({ selector: 'app-root', template: '' })
class Thermostat {
  readonly target = signal(20);

  constructor() {
    effect(() => console.log('heating to', this.target()));
    console.log('constructed');
  }
}

document.body.innerHTML = '<app-root></app-root>';
const app = await bootstrapApplication(Thermostat);
const thermostat = app.components[0].instance as Thermostat;

thermostat.target.set(21);
thermostat.target.set(22);
console.log('writes done');
await app.whenStable();

thermostat.target.set(22);
await app.whenStable();
app.destroy();`,
          'constructed\nheating to 20\nwrites done\nheating to 22',
        ),
      },
      {
        kind: 'paragraph',
        text: 'Creating the effect does not run it. It runs for the first time during the first change detection, after the constructor. The two writes happen before Angular gets a chance to run it again, so it runs once and sees only 22. Setting 22 again is not a change, so nothing is scheduled.',
      },
      {
        kind: 'note',
        tone: 'tip',
        text: 'If the job is "calculate a value from other signals", use `computed`. If it is "do something when the user clicks", do it in the click handler. Effects are for keeping something outside Angular in sync with signals.',
      },
    ],
    concepts: [
      {
        term: 'Scheduled, not synchronous',
        text: 'A write only marks an effect as dirty. Angular runs dirty effects later, as part of its update cycle, so several writes in one handler lead to one run with the latest values. Effects created in components run during change detection, after the constructor and `ngOnInit`.',
      },
      {
        term: 'Injection context',
        text: '`effect()` must know which injector owns it, so it is created in a constructor or field initializer. Elsewhere (in `ngOnInit`, in a handler, at the top level of a module) it fails with NG0203, unless you pass `{ injector }`. An effect created in a component is destroyed with that component.',
      },
      {
        term: 'Cleanup',
        text: 'The effect function receives an `onCleanup` registrar. The registered callback runs before the next run and when the effect is destroyed, which is where you stop timers or close connections the previous run opened. A function returned from the effect is ignored.',
        code: ts(`import { Component, effect, input } from '@angular/core';

@Component({ selector: 'app-clock', template: '' })
export class Clock {
  readonly intervalMs = input(1000);

  constructor() {
    effect((onCleanup) => {
      const id = setInterval(() => console.log('tick'), this.intervalMs());
      onCleanup(() => clearInterval(id));
    });
  }
}`),
      },
      {
        term: 'Tracked and untracked reads',
        text: 'Every signal read while the effect runs becomes a dependency, including reads inside functions it calls. Wrap reads that should not trigger a rerun in `untracked(() => ...)`.',
      },
      {
        term: 'Writing signals in effects',
        text: 'Since Angular 19 an effect may write signals without any option; `allowSignalWrites` is deprecated and no longer needed. Allowed does not mean recommended: an effect that copies one signal into another is usually a `computed` or a `linkedSignal`.',
      },
    ],
    syntax: [
      {
        title: 'Effect shapes',
        code: fragment(
          'typescript',
          `constructor() {
  effect(() => save(this.draft()));                        // simple side effect
  effect((onCleanup) => { start(); onCleanup(stop); });    // with cleanup
  effect(() => log(this.page(), untracked(this.user)));    // page tracked, user not
}
later() {
  effect(() => sync(this.data()), { injector: this.injector }); // outside the constructor
}`,
        ),
      },
    ],
    examples: [
      {
        title: 'Cleanup before each rerun and on destroy',
        goal: 'Watch one channel at a time, and stop watching when the channel changes or the component goes away.',
        code: ts(
          `import { Component, effect, signal } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';

@Component({ selector: 'app-root', template: '' })
class Monitor {
  readonly channel = signal('alerts');

  constructor() {
    effect((onCleanup) => {
      const name = this.channel();
      console.log('watch', name);
      onCleanup(() => console.log('unwatch', name));
    });
  }
}

document.body.innerHTML = '<app-root></app-root>';
const app = await bootstrapApplication(Monitor);
const monitor = app.components[0].instance as Monitor;
monitor.channel.set('builds');
await app.whenStable();
app.destroy();`,
          'watch alerts\nunwatch alerts\nwatch builds\nunwatch builds',
        ),
        steps: [
          'The first run watches `alerts` and registers a cleanup that remembers that name.',
          'When `channel` changes, Angular calls the previous cleanup before running the effect again.',
          'Destroying the application destroys the component and its effect, which runs the last cleanup.',
          'Capture the values you need for cleanup in local variables, as `name` does here.',
        ],
      },
      {
        title: 'Only the signals you mean',
        goal: 'Log a search for analytics when the query changes, including the current filter, without rerunning when only the filter changes.',
        code: ts(
          `import { Component, effect, signal, untracked } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';

@Component({ selector: 'app-root', template: '' })
class Search {
  readonly query = signal('lamp');
  readonly filter = signal('all');

  constructor() {
    effect(() => {
      const q = this.query();
      untracked(() => this.report(q));
    });
  }

  private report(q: string): void {
    console.log('search', q, 'in', this.filter());
  }
}

document.body.innerHTML = '<app-root></app-root>';
const app = await bootstrapApplication(Search);
const search = app.components[0].instance as Search;
search.filter.set('lighting');
await app.whenStable();
search.query.set('desk lamp');
await app.whenStable();
app.destroy();`,
          'search lamp in all\nsearch desk lamp in lighting',
        ),
        steps: [
          '`query` is read directly, so it is a dependency.',
          '`report` reads `filter`. Without `untracked`, that read would make `filter` a dependency as well, even though it happens inside another method.',
          'So changing `filter` alone logs nothing, and the next query change logs the current filter.',
        ],
      },
      {
        title: 'Starting an effect later',
        goal: 'Begin syncing to storage only after the user opts in.',
        code: ts(`import { Component, Injector, effect, inject, signal } from '@angular/core';

@Component({
  selector: 'app-notes',
  template: '<button (click)="enableAutosave()">Autosave</button>',
})
export class Notes {
  private readonly injector = inject(Injector);
  readonly text = signal('');

  enableAutosave(): void {
    effect(() => localStorage.setItem('notes', this.text()), { injector: this.injector });
  }
}`),
        steps: [
          'A click handler is not an injection context, so a bare `effect()` there would fail with NG0203.',
          '`inject(Injector)` in a field initializer captures the component’s injector while it is being constructed.',
          'Passing it as `injector` ties the effect to the component: it is destroyed with it.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Using an effect to derive state',
        text: 'An effect that sets `total` whenever `items` changes creates a second source of truth that lags behind and needs an extra update pass. Derive it with `computed`, or with `linkedSignal` when the user must also be able to change it.',
        wrong: fragment('typescript', 'effect(() => this.total.set(sum(this.items())));'),
        right: fragment('typescript', 'readonly total = computed(() => sum(this.items()));'),
      },
      {
        title: 'Creating an effect in `ngOnInit` or a handler',
        text: 'Lifecycle hooks and event handlers run outside the injection context, so `effect()` throws NG0203. Create effects in the constructor or a field initializer, or pass an `injector` saved earlier.',
      },
      {
        title: 'Returning a cleanup function',
        text: 'Some other frameworks use the returned function for cleanup; Angular ignores it. Use the `onCleanup` parameter.',
      },
      {
        title: 'Expecting one run per write',
        text: 'Effects are batched. Code that depends on seeing every intermediate value (for example an undo history) should record values where they are written, not in an effect.',
      },
      {
        title: 'Hidden dependencies',
        text: 'Calling a helper inside an effect also tracks every signal that helper reads. When only some signals should trigger the effect, read the others in `untracked`.',
      },
    ],
    api: [
      {
        name: 'effect',
        signature:
          'effect((onCleanup) => void, options?: { injector?, manualCleanup?, debugName? }): EffectRef',
        summary:
          'Schedules the function to run once, then again whenever a signal it read has changed.',
      },
      {
        name: 'EffectRef.destroy',
        signature: 'ref.destroy(): void',
        summary: 'Stops an effect early; needed only for effects created with `manualCleanup`.',
      },
      {
        name: 'untracked',
        signature: 'untracked<T>(fn: () => T): T',
        summary: 'Runs `fn` and reads signals inside it without making them dependencies.',
      },
      {
        name: 'runInInjectionContext',
        signature: 'runInInjectionContext(injector, fn)',
        summary: 'Runs `fn` as if it were in an injection context, so `effect` and `inject` work.',
      },
    ],
    patterns: [
      {
        title: 'Persisting state',
        text: 'An effect that writes a signal’s value to `localStorage` keeps storage in sync wherever the value is changed from. Read the stored value once when creating the signal.',
      },
      {
        title: 'Bridging non-Angular libraries',
        text: 'Charts, maps and editors that are not signal-aware are updated from an effect (or `afterRenderEffect` when they need the rendered DOM), with `onCleanup` disposing what the previous run created.',
      },
    ],
    docs: [
      doc('Angular: Effects', 'https://angular.dev/guide/signals/effect'),
      doc('Angular API: effect', 'https://angular.dev/api/core/effect'),
      doc('Angular API: untracked', 'https://angular.dev/api/core/untracked'),
    ],
  },

  // ------------------------------------------------------------------ ng-linked-signal-resource
  {
    skillId: 'ng-linked-signal-resource',
    version: 1,
    versions: 'Angular 22 and later (`resource` stable since 22; `linkedSignal` since 20)',
    summary:
      '`linkedSignal` is writable state that resets when a source changes, and `resource` loads asynchronous data into signals with its status, error and cancellation built in.',
    objectives: [
      'Choose between `computed`, `linkedSignal`, `resource` and an effect for a piece of state.',
      'Create a `linkedSignal` in its short form and with `source` and `computation`.',
      'Load data with `resource`, using `params` and an async `loader`.',
      'Follow a resource through its statuses and read `value`, `error` and `isLoading` safely.',
      'Cancel outdated requests with `abortSignal`, and refresh with `reload`.',
    ],
    introduction: [
      {
        kind: 'paragraph',
        text: 'Two kinds of state are awkward with only `signal` and `computed`. The first is a value the user may change, but that should start over when something else changes, such as the selected shipping option when the destination country changes. The second is a value that arrives asynchronously, such as a record loaded for the current id. `linkedSignal` handles the first, `resource` the second.',
      },
      {
        kind: 'code',
        caption: 'A linkedSignal keeps local choices until its source changes.',
        code: ts(
          `import { linkedSignal, signal } from '@angular/core';

const options = signal(['standard', 'express']);
const shipping = linkedSignal(() => options()[0]);

console.log(shipping());
shipping.set('express');
console.log(shipping());
options.set(['pickup', 'courier']);
console.log(shipping());`,
          'standard\nexpress\npickup',
        ),
      },
      {
        kind: 'paragraph',
        text: '`shipping` behaves like a `computed` that you can also `set`. The user’s choice stays until `options` changes; then the computation runs again and the value starts over.',
      },
      {
        kind: 'paragraph',
        text: 'A `resource` takes a reactive `params` function and an async `loader`. Whenever the params change, the loader runs with them. The result is exposed as signals: `value()`, `status()`, `error()` and `isLoading()`, which a template can read like any other signal.',
      },
    ],
    concepts: [
      {
        term: 'linkedSignal short form',
        text: '`linkedSignal(() => expr)` is writable like `signal` and recomputed like `computed`: every signal read in `expr` is a source, and a real change of a source discards local writes.',
      },
      {
        term: 'linkedSignal with source and computation',
        text: 'The long form separates what to watch from how to compute: `source` is tracked, and `computation(source, previous)` receives the new source value plus the previous source and value. That lets you keep a choice when it is still valid.',
      },
      {
        term: 'resource params and loader',
        text: '`params` is reactive: it reruns when the signals it reads change, and if it returns `undefined` the loader does not run and the status is `idle`. The `loader` receives `{ params, abortSignal, previous }` and returns a promise of the value.',
      },
      {
        term: 'Statuses',
        text: 'A resource is `idle` (no params), `loading` (first load or new params), `resolved`, `error`, `reloading` (after `reload()`, keeping the old value) or `local` (after you `set` its value yourself). `isLoading()` is true while `loading` or `reloading`.',
      },
      {
        term: 'Value types',
        text: 'Before a load finishes there is no value, so `value()` is typed `T | undefined`. `hasValue()` narrows it, and a `defaultValue` removes `undefined` from the type. In the `error` status, reading `value()` throws, so check `hasValue()` or the status first.',
      },
      {
        term: 'Cancellation',
        text: 'When params change or the resource is destroyed, the running load is abandoned and its `abortSignal` is aborted. Its result is never stored, so a slow old response cannot replace the value for the current params. Pass `abortSignal` to `fetch` to cancel the request itself.',
      },
    ],
    syntax: [
      {
        title: 'linkedSignal and resource',
        code: fragment(
          'typescript',
          `qty = linkedSignal(() => this.product().minQty);       // short form

size = linkedSignal({
  source: this.sizes,
  computation: (sizes, previous) =>
    previous && sizes.includes(previous.value) ? previous.value : sizes[0],
});

user = resource({
  params: () => this.userId(),                     // undefined: idle, no load
  loader: ({ params, abortSignal }) =>
    fetch('/api/users/' + params, { signal: abortSignal }).then((r) => r.json()),
  defaultValue: null,                              // optional
});`,
        ),
      },
    ],
    examples: [
      {
        title: 'Keeping a choice while it is still valid',
        goal: 'Keep the selected seat class when the new flight still offers it, else fall back to the first one.',
        code: ts(
          `import { linkedSignal, signal } from '@angular/core';

const classes = signal(['economy', 'business']);
const seat = linkedSignal<string[], string>({
  source: classes,
  computation: (available, previous) =>
    previous && available.includes(previous.value) ? previous.value : available[0],
});

seat.set('business');
classes.set(['economy', 'premium', 'business']);
console.log(seat());
classes.set(['economy']);
console.log(seat());`,
          'business\neconomy',
        ),
        steps: [
          '`source` is the signal to watch; `computation` decides the value whenever it changes.',
          '`previous.value` is the current value of `seat`, including the user’s `set`.',
          'The second flight still offers business, so the choice is kept; the third does not, so the computation falls back.',
        ],
      },
      {
        title: 'A resource through its statuses',
        goal: 'Load a book for the selected id and watch status and value change.',
        code: ts(
          `import { Component, resource, signal } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';

@Component({ selector: 'app-root', template: '' })
class BookPage {
  readonly bookId = signal<number | undefined>(undefined);
  readonly book = resource({
    params: () => this.bookId(),
    loader: async ({ params }) => {
      await new Promise((resolve) => setTimeout(resolve, 10));
      if (params < 0) throw new Error('No book ' + params);
      return 'Book #' + params;
    },
  });
}

document.body.innerHTML = '<app-root></app-root>';
const app = await bootstrapApplication(BookPage);
const page = app.components[0].instance as BookPage;
await app.whenStable();
console.log(page.book.status());

page.bookId.set(7);
await app.whenStable();
console.log(page.book.status(), page.book.value());

page.bookId.set(-1);
await app.whenStable();
console.log(page.book.status(), page.book.error()?.message, page.book.hasValue());
app.destroy();`,
          'idle\nresolved Book #7\nerror No book -1 false',
        ),
        steps: [
          'While `params` returns `undefined`, the loader does not run and the status is `idle`.',
          'Setting an id changes the params, so the loader runs; the status is `loading` until it resolves.',
          'Inside the loader `params` is a `number`: the `undefined` case never reaches it.',
          'A rejected loader leads to `error`, with the error in `error()` and no value.',
        ],
      },
      {
        title: 'Reload versus a local change',
        goal: 'See how `reload()` and `set()` affect the status and value.',
        code: ts(
          `import { Component, resource } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';

let version = 0;

@Component({ selector: 'app-root', template: '' })
class Feed {
  readonly headline = resource({
    loader: async () => {
      await new Promise((resolve) => setTimeout(resolve, 10));
      version++;
      return 'edition ' + version;
    },
  });
}

document.body.innerHTML = '<app-root></app-root>';
const app = await bootstrapApplication(Feed);
const feed = app.components[0].instance as Feed;
await app.whenStable();
console.log(feed.headline.status(), feed.headline.value());

feed.headline.reload();
console.log(feed.headline.status(), feed.headline.value());
await app.whenStable();
console.log(feed.headline.status(), feed.headline.value());

feed.headline.set('my own headline');
console.log(feed.headline.status(), feed.headline.value());
app.destroy();`,
          'resolved edition 1\nreloading edition 1\nresolved edition 2\nlocal my own headline',
        ),
        steps: [
          'Without `params`, the loader runs once when the resource is created.',
          '`reload()` runs it again for the same params: the status is `reloading`, and the previous value stays visible meanwhile.',
          'A params change would instead show `loading` and clear the value, because the old value belongs to other params.',
          '`set` replaces the value locally without calling the loader; the status becomes `local`.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'A `computed` for state the user changes',
        text: 'A `computed` cannot be set, so a selection that should reset from a list but also respond to clicks does not fit. An effect that writes a signal works but lags and hides the relationship. Use `linkedSignal`.',
      },
      {
        title: 'Using `resource` for actions',
        text: 'A resource loads whenever its params change and abandons outdated loads. That is exactly right for reads and wrong for saving, paying or sending: a POST could run on every edit or be cancelled halfway. Call the server from the event handler for actions.',
      },
      {
        title: 'Reading `value()` without checking',
        text: '`value()` is `undefined` before the first load and throws in the `error` status. Guard with `hasValue()` (or an `@if` on it in the template), check `status()`, or give a `defaultValue`.',
        wrong: fragment('html', '<p>{{ book.value().title }}</p>'),
        right: fragment(
          'html',
          `@if (book.hasValue()) {
  <p>{{ book.value().title }}</p>
} @else if (book.error()) {
  <p>Could not load the book.</p>
}`,
        ),
      },
      {
        title: 'Old option names',
        text: 'The experimental `resource` of Angular 19 called the reactive option `request` and passed `request` to the loader. In the stable API both are named `params`. Code using `request` no longer compiles.',
      },
    ],
    api: [
      {
        name: 'linkedSignal',
        signature: 'linkedSignal(() => value)  linkedSignal({ source, computation, equal? })',
        summary: 'A `WritableSignal` whose value is recomputed whenever its source changes.',
      },
      {
        name: 'resource',
        signature:
          'resource({ params?, loader, defaultValue?, equal?, injector? }): ResourceRef<T>',
        summary: 'Loads a value with an async `loader` whenever `params` changes.',
      },
      {
        name: 'Resource signals',
        signature: 'value()  status()  error()  isLoading()  hasValue()',
        summary: 'The loaded value, the current status, the last error and loading flags.',
      },
      {
        name: 'Resource methods',
        signature: 'reload(): boolean  set(value)  update(fn)  destroy()',
        summary: 'Load again for the same params, replace the value locally, or stop the resource.',
      },
      {
        name: 'httpResource and rxResource',
        signature: "httpResource(() => '/api/items')  rxResource({ params, stream })",
        summary:
          'Variants built on `HttpClient` (from `@angular/common/http`) and on observables (from `@angular/core/rxjs-interop`).',
      },
    ],
    patterns: [
      {
        title: 'Editable copy of an input',
        text: 'A form component receives a record as an input and edits a `linkedSignal` copy of it. Edits stay local until saved, and when the parent passes a different record, the draft starts over automatically.',
      },
      {
        title: 'Detail pages',
        text: 'A detail page derives the id from a route input and loads the record with a resource whose `params` read that id. Navigating to another id cancels the previous load, and the template shows a spinner, the record or an error from the status signals.',
      },
    ],
    docs: [
      doc(
        'Angular: Dependent state with linkedSignal',
        'https://angular.dev/guide/signals/linked-signal',
      ),
      doc('Angular: Async reactivity with resources', 'https://angular.dev/guide/signals/resource'),
      doc('Angular API: resource', 'https://angular.dev/api/core/resource'),
    ],
  },

  // ------------------------------------------------------------------ ng-component-io
  {
    skillId: 'ng-component-io',
    version: 1,
    versions: 'Angular 20 and later (signal inputs and `output()`)',
    summary:
      'Inputs carry data from a parent into a component and outputs carry events back out, which is how components talk to each other in a template.',
    objectives: [
      'Declare optional, defaulted and required inputs with `input()` and `input.required()`.',
      'Convert attribute strings with `booleanAttribute` and `numberAttribute`, and rename a binding with `alias`.',
      'Emit typed events with `output()` and handle them with `$event` in the parent.',
      'Derive values from inputs with `computed` instead of copying them.',
      'Explain when an input has its value, and why reading a required input too early fails.',
    ],
    introduction: [
      {
        kind: 'paragraph',
        text: 'A component is configured by its parent through inputs and reports what happened through outputs. Data flows down: the parent binds `[stars]="plot()"`, and the child reads `stars()`. Events flow up: the child calls `rate.emit(7)`, and the parent’s `(rate)="onRate($event)"` runs with `$event` set to 7.',
      },
      {
        kind: 'code',
        caption: 'A child with three inputs and an output, and a parent that uses it.',
        code: ts(
          `import { Component, input, numberAttribute, output, signal } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';

@Component({
  selector: 'app-rating',
  template: \`<span>{{ label() }} {{ stars() }}/{{ max() }}</span>
    <button (click)="rate.emit(stars() + 1)">+</button>\`,
})
class Rating {
  readonly label = input.required<string>();
  readonly stars = input(0);
  readonly max = input(5, { transform: numberAttribute });
  readonly rate = output<number>();
}

@Component({
  selector: 'app-root',
  imports: [Rating],
  template: '<app-rating label="Plot" [stars]="plot()" max="10" (rate)="onRate($event)" />',
})
class App {
  readonly plot = signal(6);
  onRate(value: number): void {
    console.log('rated', value);
    this.plot.set(value);
  }
}

document.body.innerHTML = '<app-root></app-root>';
const app = await bootstrapApplication(App);
console.log(document.querySelector('span')?.textContent);
document.querySelector('button')?.click();
await app.whenStable();
console.log(document.querySelector('span')?.textContent);`,
          'Plot 6/10\nrated 7\nPlot 7/10',
        ),
      },
      {
        kind: 'paragraph',
        text: '`label` is a static attribute, so the child receives the string `Plot`. `[stars]` evaluates `plot()` in the parent. `max="10"` is also a string, and the `numberAttribute` transform turns it into the number 10. The child never changes `stars` itself: it emits, the parent updates its own signal, and the new value flows back down.',
      },
    ],
    concepts: [
      {
        term: 'Input types',
        text: '`input<string>()` is an `InputSignal<string | undefined>`: nothing guarantees a binding. `input(0)` has a default and the type `InputSignal<number>`. `input.required<string>()` has no default, and the template compiler reports any usage of the component that does not bind it.',
      },
      {
        term: 'Inputs are read-only',
        text: 'An `InputSignal` has no `set`: the parent owns the value. If the child must change it too, use `model()`; for a local, editable copy use `linkedSignal`.',
      },
      {
        term: 'Transforms and aliases',
        text: '`transform` converts the bound value before the child sees it: `booleanAttribute` turns a bare attribute (`<app-x disabled />`, which passes `""`) into `true`, and `numberAttribute` parses strings. `alias` gives the binding a different public name from the field.',
      },
      {
        term: 'Outputs',
        text: '`output<T>()` returns an `OutputEmitterRef<T>`. `emit(value)` is type-checked against `T`, and in the parent `$event` has type `T`. Outputs are not signals and do not use RxJS.',
      },
      {
        term: 'When inputs get their values',
        text: 'Angular creates the component first and applies bindings afterwards, before the first check of its view. In the constructor and field initializers, inputs still hold their defaults, and a required input has no value at all: reading it there throws NG0950.',
      },
    ],
    syntax: [
      {
        title: 'Declaring inputs and outputs',
        code: fragment(
          'typescript',
          `readonly title = input<string>();                                  // string | undefined
readonly size = input(16);                                          // number, default 16
readonly id = input.required<number>();                             // must be bound
readonly compact = input(false, { transform: booleanAttribute });   // <app-x compact />
readonly ariaLabel = input('', { alias: 'label' });                 // bound as [label]
readonly closed = output<void>();                                   // closed.emit()
readonly picked = output<number>();                                 // picked.emit(3)`,
        ),
      },
      {
        title: 'Binding them in the parent',
        code: fragment(
          'html',
          '<app-x title="Static text" [size]="fontSize()" [id]="item.id" compact (picked)="choose($event)" />',
        ),
      },
    ],
    examples: [
      {
        title: 'A flag attribute',
        goal: 'Let parents write `<app-alert dismissible />` and receive a real boolean.',
        code: ts(
          `import { Component, booleanAttribute, input } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';

@Component({
  selector: 'app-alert',
  template: '<p>{{ text() }}{{ dismissible() ? " [x]" : "" }}</p>',
})
class Alert {
  readonly text = input('');
  readonly dismissible = input(false, { transform: booleanAttribute });
}

@Component({
  selector: 'app-root',
  imports: [Alert],
  template: '<app-alert text="Saved" dismissible /><app-alert text="Offline" />',
})
class App {}

document.body.innerHTML = '<app-root></app-root>';
await bootstrapApplication(App);
document.querySelectorAll('p').forEach((p) => console.log(p.textContent));`,
          'Saved [x]\nOffline',
        ),
        steps: [
          'A bare attribute passes the empty string. Without a transform, binding `""` to a `boolean` input would be a type error.',
          '`booleanAttribute` treats any present value except `"false"` as `true`.',
          'The second alert does not mention `dismissible`, so the input keeps its default `false`.',
        ],
      },
      {
        title: 'Deriving from an input',
        goal: 'Show a formatted price that stays correct when the parent changes the amount.',
        code: ts(`import { Component, computed, input } from '@angular/core';

@Component({
  selector: 'app-price',
  template: '<span>{{ formatted() }}</span>',
})
export class Price {
  readonly cents = input.required<number>();
  readonly currency = input('EUR');

  protected readonly formatted = computed(
    () => (this.cents() / 100).toFixed(2) + ' ' + this.currency(),
  );
}`),
        steps: [
          'Inputs are signals, so a `computed` that reads them updates whenever either binding changes.',
          'Creating the `computed` in a field initializer is fine: it reads `cents()` only later, when the template asks for `formatted()`.',
          'No `ngOnChanges` and no copy of the input is needed, so nothing can go stale.',
        ],
      },
      {
        title: 'Events the parent accumulates',
        goal: 'Let a child report each scanned item while the parent owns the running total.',
        code: ts(`import { Component, output, signal } from '@angular/core';

@Component({
  selector: 'app-scanner',
  template: '<button (click)="scanned.emit(4)">Scan</button>',
})
export class Scanner {
  readonly scanned = output<number>();
}

@Component({
  selector: 'app-checkout',
  imports: [Scanner],
  template: '<app-scanner (scanned)="add($event)" /><p>Items: {{ count() }}</p>',
})
export class Checkout {
  protected readonly count = signal(0);

  protected add(quantity: number): void {
    this.count.update((c) => c + quantity);
  }
}`),
        steps: [
          '`output<number>()` makes `$event` a `number` in the parent, so `add` type-checks.',
          'The child only says what happened; the parent decides what that means for its state.',
          'The parent must import `Scanner` to use `<app-scanner>` in its template.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Reading inputs in the constructor',
        text: 'Inputs are applied after construction. A default input still shows its default there, and a required input throws NG0950 (the compiler reports such a read in a field initializer). Read inputs in a `computed`, the template, or `ngOnInit`.',
        wrong: fragment(
          'typescript',
          'readonly heading = this.title().toUpperCase(); // title is input.required',
        ),
        right: fragment(
          'typescript',
          'readonly heading = computed(() => this.title().toUpperCase());',
        ),
      },
      {
        title: 'Trying to set an input',
        text: '`this.size.set(20)` does not compile: `InputSignal` has no `set`. Decide who owns the value: a `model()` if both sides change it, a `linkedSignal` for a local copy.',
      },
      {
        title: 'Expecting a string attribute to be a number',
        text: '`size="20"` passes the string `"20"`. Use `[size]="20"` to pass a number, or add `transform: numberAttribute` so the attribute form works too. Text that is not a number becomes `NaN`, not the default.',
      },
      {
        title: 'Binding a name the child does not declare',
        text: 'Strict templates reject `[tilte]` on a component without such an input (and no matching DOM property). Check the spelling and the `alias`: the public name is the alias, not the field.',
      },
    ],
    api: [
      {
        name: 'input / input.required',
        signature: 'input<T>(default?, { alias?, transform? })  input.required<T>(options?)',
        summary: 'Declares a signal input the parent binds with `[name]` or a static attribute.',
      },
      {
        name: 'output',
        signature: 'output<T>({ alias? }): OutputEmitterRef<T>',
        summary: 'Declares an event the parent handles with `(name)`; emit with `emit(value)`.',
      },
      {
        name: 'booleanAttribute / numberAttribute',
        signature: 'input(false, { transform: booleanAttribute })',
        summary: 'Ready-made transforms for flag attributes and numeric attributes.',
      },
      {
        name: '@Input / @Output',
        signature: '@Input() name = "";  @Output() saved = new EventEmitter<string>();',
        summary:
          'The older decorator API. Parents bind it the same way; new code uses `input()` and `output()`.',
      },
    ],
    patterns: [
      {
        title: 'Required for identity, defaults for appearance',
        text: 'Make the data a component cannot work without (`product`, `userId`) required, and give styling or behavior options (`size`, `compact`) sensible defaults. Parents then only write what differs.',
      },
      {
        title: 'Migrating decorators',
        text: 'Replacing `@Input()` with `input()` and `@Output()` with `output()` changes only the child: reads become calls (`this.price()`), `ngOnChanges` logic becomes `computed`, and parent templates stay as they are.',
      },
    ],
    docs: [
      doc(
        'Angular: Accepting data with input properties',
        'https://angular.dev/guide/components/inputs',
      ),
      doc('Angular: Custom events with outputs', 'https://angular.dev/guide/components/outputs'),
      doc('Angular API: input', 'https://angular.dev/api/core/input'),
    ],
  },

  // ------------------------------------------------------------------ ng-model-inputs
  {
    skillId: 'ng-model-inputs',
    version: 1,
    versions: 'Angular 20 and later',
    summary:
      'A model input is a value that both the parent and the child can change, bound in both directions with the `[( )]` syntax.',
    objectives: [
      'Declare a model input with `model()` and `model.required()`.',
      'Bind it two ways with `[(name)]`, and write the long form with `nameChange`.',
      'Predict when a model emits its change event.',
      'Choose between `model()`, an input plus an output, and a local draft.',
    ],
    introduction: [
      {
        kind: 'paragraph',
        text: 'Some values are shared by a parent and a child: the page of a pager, the open state of a panel, the value of a custom control. `model()` declares such a value. For the child it is a writable signal. For the parent it is an input named after the field plus an output with `Change` appended, which `[(page)]="current"` binds together.',
      },
      {
        kind: 'code',
        caption: 'Both sides stay in sync.',
        code: ts(
          `import { Component, model, signal } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';

@Component({
  selector: 'app-pager',
  template: '<button (click)="page.update((p) => p + 1)">Next</button>',
})
class Pager {
  readonly page = model(1);
}

@Component({
  selector: 'app-root',
  imports: [Pager],
  template: '<app-pager [(page)]="current" /><p>Page {{ current() }}</p>',
})
class App {
  readonly current = signal(3);
}

document.body.innerHTML = '<app-root></app-root>';
const app = await bootstrapApplication(App);
document.querySelector('button')?.click();
document.querySelector('button')?.click();
await app.whenStable();
console.log(document.querySelector('p')?.textContent);`,
          'Page 5',
        ),
      },
      {
        kind: 'paragraph',
        text: 'The pager starts from the parent’s 3, not its own default 1. Each `update` changes the model and emits `pageChange`, and because the parent bound `[(page)]` to a writable signal, Angular writes each new value into `current`.',
      },
      {
        kind: 'note',
        tone: 'tip',
        text: 'Pass the signal itself, `[(page)]="current"`, not `current()`. Angular reads it for the input and calls `current.set(...)` for the output.',
      },
    ],
    concepts: [
      {
        term: 'Input plus `Change` output',
        text: '`page = model(1)` creates the input `page` and the output `pageChange`. A parent may bind both with `[(page)]`, only the input with `[page]`, or only listen with `(pageChange)`.',
      },
      {
        term: 'What emits',
        text: 'The output fires only when the child itself writes a different value with `set` or `update`. When the parent changes the bound value, the model follows without emitting, and writing the value the model already holds emits nothing.',
      },
      {
        term: 'Types',
        text: '`model<string>()` is a `ModelSignal<string | undefined>`; `model(0)` is a `ModelSignal<number>`; `model.required<boolean>()` is a `ModelSignal<boolean>` that the parent must bind. Models accept `alias`, but no `transform`: a transformed value could not be written back unchanged.',
      },
      {
        term: 'Two-way binding targets',
        text: '`[( )]` needs something writable of the right type: a `WritableSignal` (including another model) or a plain field. A `computed`, a signal call such as `count()`, or a signal of a different type does not compile.',
      },
    ],
    syntax: [
      {
        title: 'Declaring and binding',
        code: fragment(
          'typescript',
          `// child
readonly open = model(false);                 // input "open", output "openChange"
readonly value = model.required<string>();    // the parent must bind it
toggle() { this.open.update((o) => !o); }     // writes emit openChange

// parent template
<app-panel [(open)]="panelOpen" />                                  // two-way
<app-panel [open]="panelOpen()" (openChange)="onOpenChange($event)" /> // long form`,
        ),
      },
    ],
    examples: [
      {
        title: 'The long form, with a check',
        goal: 'Accept the child’s changes only when they pass a rule in the parent.',
        code: ts(
          `import { Component, model, signal } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';

@Component({
  selector: 'app-volume',
  template: '<button (click)="level.update((l) => l + 4)">Louder ({{ level() }})</button>',
})
class Volume {
  readonly level = model(0);
}

@Component({
  selector: 'app-root',
  imports: [Volume],
  template: '<app-volume [level]="volume()" (levelChange)="onLevel($event)" />',
})
class App {
  readonly volume = signal(6);

  onLevel(next: number): void {
    console.log('child wants', next);
    if (next <= 10) this.volume.set(next);
  }
}

document.body.innerHTML = '<app-root></app-root>';
const app = await bootstrapApplication(App);
const root = app.components[0].instance as App;
for (let i = 0; i < 2; i++) {
  document.querySelector('button')?.click();
  await app.whenStable();
}
console.log('parent has', root.volume(), '/ button shows', document.querySelector('button')?.textContent);`,
          'child wants 10\nchild wants 14\nparent has 10 / button shows Louder (14)',
        ),
        steps: [
          '`[level]` and `(levelChange)` are the two halves that `[(level)]` would write for you.',
          'Each click updates the model, which emits the new value as `$event`.',
          'The parent accepts 10 but ignores 14. The child’s model still holds 14: the parent’s value did not change, so nothing flowed back down.',
          'So when a parent may reject changes, an `input` plus an `output` (with the child showing only what the parent passes) is the clearer design.',
        ],
      },
      {
        title: 'Parent writes do not echo back',
        goal: 'Show that only the child’s own writes are reported.',
        code: ts(
          `import { Component, model, signal } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';

@Component({
  selector: 'app-tabs',
  template: '<button (click)="index.set(2)">Third</button>',
})
class Tabs {
  readonly index = model(0);
}

@Component({
  selector: 'app-root',
  imports: [Tabs],
  template: '<app-tabs [(index)]="tab" (indexChange)="log($event)" />',
})
class App {
  readonly tab = signal(0);
  log(value: number): void {
    console.log('indexChange', value);
  }
}

document.body.innerHTML = '<app-root></app-root>';
const app = await bootstrapApplication(App);
const root = app.components[0].instance as App;
root.tab.set(1);
await app.whenStable();
document.querySelector('button')?.click();
await app.whenStable();
document.querySelector('button')?.click();
await app.whenStable();
console.log('tab is', root.tab());`,
          'indexChange 2\ntab is 2',
        ),
        steps: [
          'Setting the parent’s `tab` to 1 updates the child’s model through the input, without emitting.',
          'The first click writes 2, a change, so `indexChange` fires: both `[(index)]` and the extra listener receive it.',
          'The second click writes 2 again; the value is unchanged, so nothing is emitted.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Binding a model one way by accident',
        text: 'With only `[page]="current()"`, the child’s writes stay inside the child and the parent keeps its old value: two sources of truth that disagree. Use `[(page)]`, or handle `(pageChange)` yourself.',
      },
      {
        title: 'Binding a value or a computed',
        text: '`[(page)]="current()"` passes a number, which Angular cannot write back to, and a `computed` has no `set`. Bind a writable signal or a field.',
        wrong: fragment('html', '<app-pager [(page)]="current()" />'),
        right: fragment('html', '<app-pager [(page)]="current" />'),
      },
      {
        title: 'A model when the parent should decide',
        text: 'A model pushes every change to the parent immediately. For an editor whose result should only be applied on Save, take an `input`, keep a `linkedSignal` draft, and emit the result through an `output`.',
      },
      {
        title: 'Changing a required model in the constructor',
        text: '`model.required()` has no value until the parent’s binding arrives, so `update` in the constructor throws. Change it in response to user actions, or in `ngOnInit` when a starting adjustment is needed.',
      },
    ],
    api: [
      {
        name: 'model',
        signature: 'model<T>(default?, { alias? }): ModelSignal<T>',
        summary: 'A writable input; its writes are emitted as the `<name>Change` output.',
      },
      {
        name: 'model.required',
        signature: 'model.required<T>(options?): ModelSignal<T>',
        summary: 'A model the parent must bind; reading it before the binding arrives throws.',
      },
      {
        name: 'Two-way binding',
        signature: '[(name)]="writableSignalOrField"',
        summary:
          'Shorthand for `[name]="x"` plus `(nameChange)` that writes the new value into `x`.',
      },
    ],
    patterns: [
      {
        title: 'Custom form controls',
        text: 'Signal Forms (`@angular/forms/signals`) bind custom controls through a `value` model: a component that implements `FormValueControl<T>` works with `[formField]`. Older reactive and template-driven forms use `ControlValueAccessor` instead.',
      },
      {
        title: 'Open state of overlays',
        text: 'Dialogs, drawers and dropdowns expose `open = model(false)`. The parent can open one with a binding, and the component can close itself (Escape, backdrop click) while the parent stays informed.',
      },
    ],
    docs: [
      doc(
        'Angular: Two-way binding with model inputs',
        'https://angular.dev/guide/components/inputs#model-inputs',
      ),
      doc('Angular: Two-way binding', 'https://angular.dev/guide/templates/two-way-binding'),
      doc('Angular API: model', 'https://angular.dev/api/core/model'),
    ],
  },

  // ------------------------------------------------------------------ ng-content-projection
  {
    skillId: 'ng-content-projection',
    version: 1,
    versions: 'Angular 18 and later (fallback content); examples use Angular 22',
    summary:
      'Content projection lets a parent pass markup into a component, which decides where it appears, so frames like cards, dialogs and layouts stay reusable.',
    objectives: [
      'Project content with `<ng-content />` and choose slots with `select`.',
      'Predict which slot each projected node lands in, and what happens to unmatched nodes.',
      'Provide fallback content for empty slots.',
      'Use `ngProjectAs` to route a group of nodes into a slot without a wrapper.',
      'Explain why projected content belongs to the parent, and when a template is needed instead.',
    ],
    introduction: [
      {
        kind: 'paragraph',
        text: 'Inputs pass data and outputs pass events. Projection passes markup: whatever the parent writes between `<app-panel>` and `</app-panel>` is placed where the panel’s template has `<ng-content />`. Without any `<ng-content>`, that markup is simply not rendered.',
      },
      {
        kind: 'code',
        caption: 'A panel with a title slot, a default slot and a footer with fallback content.',
        code: ts(
          `import { Component } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';

@Component({
  selector: 'app-panel',
  template: \`<header><ng-content select="[panel-title]">Untitled</ng-content></header>
    <main><ng-content /></main>
    <footer><ng-content select="[panel-actions]">No actions</ng-content></footer>\`,
})
class Panel {}

@Component({
  selector: 'app-root',
  imports: [Panel],
  template: \`<app-panel>
      <p>Disk usage is high.</p>
      <h3 panel-title>Storage</h3>
      <p>Archive old logs.</p>
    </app-panel>
    <app-panel><p>All good.</p></app-panel>\`,
})
class App {}

document.body.innerHTML = '<app-root></app-root>';
await bootstrapApplication(App);
const clean = (slot: Element) =>
  slot.children.length
    ? Array.from(slot.children, (child) => child.textContent).join(' ')
    : (slot.textContent ?? '').trim();
document
  .querySelectorAll('app-panel')
  .forEach((panel) => console.log(Array.from(panel.children).map(clean).join(' | ')));`,
          'Storage | Disk usage is high. Archive old logs. | No actions\nUntitled | All good. | No actions',
        ),
      },
      {
        kind: 'paragraph',
        text: 'The parent wrote the title after the first paragraph, but the panel’s template decides the order: the header slot comes first. Everything that matches no `select` goes to the default slot, in its original order. Slots that receive nothing show their fallback content.',
      },
    ],
    concepts: [
      {
        term: 'Slots and selectors',
        text: '`<ng-content select="...">` takes a CSS selector: an element name, an attribute such as `[panel-title]`, or a class. Each top-level projected node goes to the first slot it matches; the rest go to the default `<ng-content />`. With no default slot, unmatched nodes are dropped.',
      },
      {
        term: 'Top-level nodes only',
        text: 'Selectors are matched against the nodes the parent wrote directly between the tags, not against elements nested inside them. A marked `<span>` inside a `<div>` goes wherever the `<div>` goes.',
      },
      {
        term: '`ngProjectAs`',
        text: 'An `<ng-container ngProjectAs="[panel-title]">` matches that selector as if it had the attribute, and projects its children without adding an element. It is the way to send several nodes, or plain text, to one slot.',
      },
      {
        term: 'Fallback content',
        text: 'Markup inside `<ng-content>` (since Angular 18) is shown only when nothing is projected into that slot. Each slot has its own fallback.',
      },
      {
        term: 'Projected content belongs to the parent',
        text: 'Projected markup is part of the parent’s template: its expressions see the parent’s fields, the parent must import the components it uses, and the parent creates them, even if the child never displays its `<ng-content>` or wraps it in `@if`.',
      },
    ],
    syntax: [
      {
        title: 'Child and parent',
        code: fragment(
          'html',
          `<!-- child template -->
<ng-content select="[card-title]">Untitled</ng-content>   <!-- named slot with fallback -->
<ng-content />                                             <!-- default slot -->

<!-- parent template -->
<app-card>
  <h2 card-title>Invoices</h2>
  <ng-container ngProjectAs="[card-title]">Total: {{ total() }}</ng-container>
  <p>Body text</p>
</app-card>`,
        ),
      },
    ],
    examples: [
      {
        title: 'Plain text into a named slot',
        goal: 'Send text and an icon to a title slot without wrapping them in an extra element.',
        code: ts(
          `import { Component } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';

@Component({
  selector: 'app-dialog',
  template: '<h2><ng-content select="[dialog-title]" /></h2><section><ng-content /></section>',
})
class Dialog {}

@Component({
  selector: 'app-root',
  imports: [Dialog],
  template: \`<app-dialog>
      <ng-container ngProjectAs="[dialog-title]"><b>!</b> Delete {{ count }} files?</ng-container>
      This cannot be undone.
    </app-dialog>\`,
})
class App {
  count = 3;
}

document.body.innerHTML = '<app-root></app-root>';
await bootstrapApplication(App);
console.log(document.querySelector('h2')?.innerHTML.replace(/<!--.*?-->/g, '').trim());
console.log(document.querySelector('section')?.textContent?.trim());`,
          '<b>!</b> Delete 3 files?\nThis cannot be undone.',
        ),
        steps: [
          '`ngProjectAs` makes the `<ng-container>` match `[dialog-title]`, so its whole content moves to the heading.',
          'The container itself renders no element: the heading holds just the `<b>` and the text.',
          '`{{ count }}` is evaluated against `App`, the component that wrote the markup, not against `Dialog`.',
          'The loose text matches no selector, so it lands in the default slot.',
        ],
      },
      {
        title: 'Repeating markup with a template',
        goal: 'Let the parent define how each row of a list looks, with access to the row’s item.',
        code: ts(
          `import { NgTemplateOutlet } from '@angular/common';
import { Component, TemplateRef, contentChild, input } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';

@Component({
  selector: 'app-list',
  imports: [NgTemplateOutlet],
  template: \`<ul>
    @for (item of items(); track item) {
      <li><ng-container [ngTemplateOutlet]="row() ?? null" [ngTemplateOutletContext]="{ $implicit: item }" /></li>
    }
  </ul>\`,
})
class List {
  readonly items = input<string[]>([]);
  readonly row = contentChild(TemplateRef);
}

@Component({
  selector: 'app-root',
  imports: [List],
  template: \`<app-list [items]="fruits">
    <ng-template let-fruit>{{ marker }} {{ fruit }}</ng-template>
  </app-list>\`,
})
class App {
  marker = '*';
  fruits = ['apple', 'pear'];
}

document.body.innerHTML = '<app-root></app-root>';
await bootstrapApplication(App);
document.querySelectorAll('li').forEach((li) => console.log(li.textContent?.trim()));`,
          '* apple\n* pear',
        ),
        steps: [
          '`<ng-content>` projects nodes that exist once; putting it inside `@for` would not repeat them.',
          'An `<ng-template>` is a recipe instead: the list finds it with `contentChild(TemplateRef)` and stamps it out per item.',
          'The context object passes the item as `$implicit`, which `let-fruit` receives.',
          'The template still belongs to `App`, so `marker` comes from the parent.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Expecting `@if` to make projected content lazy',
        text: 'Projected components are created by the parent when the parent renders, whether or not the child shows its `<ng-content>`. Hiding a slot with `@if` hides the nodes but does not delay their creation. For lazy content, pass an `<ng-template>` or use `@defer` in the parent.',
      },
      {
        title: 'Using child fields in projected markup',
        text: 'Projected markup is compiled with the parent, so it cannot see the child’s fields. When the child needs to hand values to the parent’s markup (the current row, for example), use a template with a context.',
      },
      {
        title: 'Importing the projected component in the wrong place',
        text: 'If the parent writes `<app-badge>` inside `<app-card>`, the parent must import `Badge`. Importing it in `Card` does not help, because `Card`’s template never mentions it.',
      },
      {
        title: 'Marking nested elements',
        text: 'A slot attribute on an element nested inside a wrapper is ignored: only top-level nodes are matched. Put the attribute on the top-level node, or use an `<ng-container ngProjectAs>` around the group.',
      },
    ],
    api: [
      {
        name: '<ng-content>',
        signature: '<ng-content select="css-selector">fallback</ng-content>',
        summary: 'Marks where projected nodes appear; without `select` it is the default slot.',
      },
      {
        name: 'ngProjectAs',
        signature: '<ng-container ngProjectAs="[slot]">...</ng-container>',
        summary: 'Makes a node match a slot selector it would not match by itself.',
      },
      {
        name: 'NgTemplateOutlet',
        signature: '<ng-container [ngTemplateOutlet]="tpl" [ngTemplateOutletContext]="ctx" />',
        summary: 'Renders a template, any number of times, with a context of values.',
      },
    ],
    patterns: [
      {
        title: 'Composition instead of flags',
        text: 'A card with `[card-header]`, default and `[card-footer]` slots replaces inputs like `showHeader`, `headerText` and `footerLink`. Each screen projects exactly the parts it needs.',
      },
      {
        title: 'Layout shells',
        text: 'Page layouts project a toolbar, a sidebar and the main content into named slots, so features reuse the same frame while owning everything inside it.',
      },
    ],
    docs: [
      doc(
        'Angular: Content projection with ng-content',
        'https://angular.dev/guide/components/content-projection',
      ),
      doc('Angular API: NgTemplateOutlet', 'https://angular.dev/api/common/NgTemplateOutlet'),
    ],
  },

  // ------------------------------------------------------------------ ng-queries
  {
    skillId: 'ng-queries',
    version: 1,
    versions: 'Angular 20 and later (signal queries)',
    summary:
      'Queries give a component signals that hold elements, components or directives from its own template or from projected content, for the rare jobs that need direct access.',
    objectives: [
      'Choose between `viewChild`, `viewChildren`, `contentChild` and `contentChildren`.',
      'Query by template reference name or by type, and change the result with `read`.',
      'Predict a query’s type, including `undefined` and `.required`.',
      'Explain when a query has its result and react to changes with `effect`.',
      'Recognize when inputs and outputs are a better fit than a query.',
    ],
    introduction: [
      {
        kind: 'paragraph',
        text: 'Sometimes a component must touch what it renders: focus an input, scroll a list, call `play()` on a video player component. Queries find those things. View queries search the component’s own template; content queries search the content a parent projects into it. Each query is a signal that Angular updates as elements appear and disappear.',
      },
      {
        kind: 'code',
        caption: 'A query on a conditional element, from construction to after a click.',
        code: ts(
          `import { Component, ElementRef, effect, signal, viewChild } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';

@Component({
  selector: 'app-root',
  template: \`<button (click)="open.set(true)">Search</button>
    @if (open()) {
      <input #field value="lamps" />
    }\`,
})
class SearchBar {
  readonly open = signal(false);
  readonly field = viewChild<ElementRef<HTMLInputElement>>('field');

  constructor() {
    console.log('constructor:', this.field());
    effect(() => console.log('field:', this.field()?.nativeElement.value ?? 'none'));
  }
}

document.body.innerHTML = '<app-root></app-root>';
const app = await bootstrapApplication(SearchBar);
document.querySelector('button')?.click();
await app.whenStable();`,
          'constructor: undefined\nfield: none\nfield: lamps',
        ),
      },
      {
        kind: 'paragraph',
        text: 'In the constructor no view exists, so the query is `undefined`. While `open` is false the `@if` renders nothing, so it stays `undefined`. Once the click renders the input, the query signal changes and the effect runs again with the element.',
      },
    ],
    concepts: [
      {
        term: 'View versus content',
        text: '`viewChild` and `viewChildren` look in the component’s template. `contentChild` and `contentChildren` look in the markup the parent wrote between the component’s tags. A projected element is never in the view of the component that displays it.',
      },
      {
        term: 'Locators and `read`',
        text: 'A query finds a template reference name (`#field`, queried as `"field"`) or a component or directive class. By default you get the component instance or, for a plain element, its `ElementRef`. `read` asks for something else at the same place: `ElementRef`, `ViewContainerRef`, `TemplateRef` or a directive on it.',
      },
      {
        term: 'Result types',
        text: '`viewChild(Chart)` is `Signal<Chart | undefined>`. `viewChild.required(Chart)` is `Signal<Chart>`. Plural queries are `Signal<readonly T[]>`, an empty array when nothing matches, never `undefined`.',
      },
      {
        term: 'Timing',
        text: 'Queries are filled while the view is created and updated on each change detection. They are empty in the constructor; in event handlers, effects and `afterNextRender` the rendered elements are there. A required query that has no match when read throws NG0951.',
      },
      {
        term: 'Descendants in content queries',
        text: '`contentChildren` matches only top-level projected nodes by default. Pass `{ descendants: true }` to also find matches nested inside other projected elements.',
      },
    ],
    syntax: [
      {
        title: 'The four queries',
        code: fragment(
          'typescript',
          `readonly box = viewChild<ElementRef<HTMLDivElement>>('box');       // Signal<ElementRef | undefined>
readonly chart = viewChild.required(Chart);                           // Signal<Chart>
readonly rows = viewChildren(Row);                                    // Signal<readonly Row[]>
readonly host = viewChild(Chart, { read: ElementRef });               // the chart's element
readonly header = contentChild(PanelHeader);                          // projected by the parent
readonly items = contentChildren(MenuItem, { descendants: true });    // nested matches too`,
        ),
      },
    ],
    examples: [
      {
        title: 'Collecting projected children',
        goal: 'Let an accordion count the sections its parent projects, including one inside a wrapper.',
        code: ts(
          `import { Component, contentChildren, input } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';

@Component({ selector: 'app-section', template: '<h4>{{ title() }}</h4>' })
class Section {
  readonly title = input('');
}

@Component({
  selector: 'app-accordion',
  template: '<ng-content /><p>{{ direct().length }} direct, {{ all().length }} in total</p>',
})
class Accordion {
  readonly direct = contentChildren(Section);
  readonly all = contentChildren(Section, { descendants: true });
}

@Component({
  selector: 'app-root',
  imports: [Accordion, Section],
  template: \`<app-accordion>
      <app-section title="Shipping" />
      <app-section title="Returns" />
      <div><app-section title="Warranty" /></div>
    </app-accordion>\`,
})
class App {}

document.body.innerHTML = '<app-root></app-root>';
await bootstrapApplication(App);
console.log(document.querySelector('p')?.textContent);`,
          '2 direct, 3 in total',
        ),
        steps: [
          'The sections are written in `App`’s template, between the accordion’s tags, so they are the accordion’s content: `viewChildren` would find none.',
          'By default only top-level projected nodes count, so the section inside the `<div>` is missed.',
          '`descendants: true` searches inside projected elements as well.',
        ],
      },
      {
        title: 'Calling a child component’s method',
        goal: 'Restart a timer component from a parent button.',
        code: ts(`import { Component, signal, viewChild } from '@angular/core';

@Component({ selector: 'app-timer', template: '{{ seconds() }}s' })
export class Timer {
  readonly seconds = signal(30);
  restart(): void {
    this.seconds.set(30);
  }
}

@Component({
  selector: 'app-quiz',
  imports: [Timer],
  template: '<app-timer /><button (click)="next()">Next question</button>',
})
export class Quiz {
  private readonly timer = viewChild.required(Timer);

  next(): void {
    this.timer().restart();
  }
}`),
        steps: [
          'Querying by class returns the `Timer` instance, so its public methods are available.',
          'The timer is always in the template, so `.required` is safe and removes `undefined` from the type.',
          'The query is read in a click handler, after the view exists.',
          'This suits commands such as restart, focus or play. Data the timer displays should still come from inputs.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Reading a query in the constructor or `ngOnInit`',
        text: 'The constructor runs before any view exists, and elements inside `@if` or `@for` are created only while the view is checked, after `ngOnInit`. React to the query signal in an `effect` or `afterNextRender`, or read it in an event handler.',
      },
      {
        title: '`.required` on something conditional',
        text: 'The compiler cannot know whether an `@if` will render, so it accepts `viewChild.required` there, but reading it while the element is absent throws NG0951. The same applies to required content queries when the parent projects nothing. Use an optional query and `?.`.',
      },
      {
        title: 'Using `viewChildren` for projected elements',
        text: 'Elements between the component’s tags belong to the parent’s template. A view query never sees them, however they are displayed. Use `contentChildren`.',
      },
      {
        title: 'Using queries as a data channel',
        text: 'Pushing data into a child with `child().setUser(...)` and reading its state back hides the data flow and couples the parent to the child’s internals. Use inputs, outputs and models for data; keep queries for imperative DOM and component APIs.',
      },
    ],
    api: [
      {
        name: 'viewChild / viewChildren',
        signature: 'viewChild<T>(locator, { read? })  viewChildren<T>(locator, { read? })',
        summary: 'Query the component’s own template; one result or a read-only array.',
      },
      {
        name: 'contentChild / contentChildren',
        signature: 'contentChild(locator, { read?, descendants? })  contentChildren(...)',
        summary: 'Query the content projected by the parent.',
      },
      {
        name: '.required',
        signature: 'viewChild.required(locator)  contentChild.required(locator)',
        summary: 'Removes `undefined` from the type; throws NG0951 if read without a match.',
      },
      {
        name: '@ViewChild / @ContentChildren',
        signature: "@ViewChild('box') box!: ElementRef;",
        summary:
          'The older decorator queries: plain properties (and `QueryList`), filled before `ngAfterViewInit` or `ngAfterContentInit`.',
      },
    ],
    patterns: [
      {
        title: 'Focus management',
        text: 'Dialogs and inline editors query their first field and focus it from an `effect` or `afterNextRender` when they open. The query signal follows the `@if`, so the code runs each time the field appears.',
      },
      {
        title: 'Compound components',
        text: 'Tabs, menus and accordions query their projected items with `contentChildren` to count them, label them or move keyboard focus between them, while parents compose the items freely.',
      },
    ],
    docs: [
      doc(
        'Angular: Referencing component children with queries',
        'https://angular.dev/guide/components/queries',
      ),
      doc('Angular API: viewChild', 'https://angular.dev/api/core/viewChild'),
      doc('Angular API: contentChildren', 'https://angular.dev/api/core/contentChildren'),
    ],
  },

  // ------------------------------------------------------------------ ng-component-design
  {
    skillId: 'ng-component-design',
    version: 1,
    versions: 'Angular 20 and later',
    summary:
      'Reusable components get their data from inputs, report through outputs, keep one owner for every value, and leave application concerns to container components.',
    objectives: [
      'Split a feature into container and presentational components.',
      'Design inputs and outputs that are typed, granular and hard to misuse.',
      'Keep a single source of truth instead of copying inputs into local state.',
      'Bind classes, attributes and listeners on the host element with `host` metadata.',
      'Replace growing lists of flags with content projection.',
    ],
    introduction: [
      {
        kind: 'paragraph',
        text: 'A presentational component shows what its inputs say and reports user actions through outputs. It does not inject stores, call HTTP or navigate. A container component does those things: it gets data from services, passes it down, and handles the outputs. Presentational components can then be reused anywhere, tested with plain inputs, and changed without touching the application logic.',
      },
      {
        kind: 'code',
        caption: 'Data down, events up, one owner.',
        code: ts(
          `import { Component, computed, input, output, signal } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';

interface Book {
  readonly id: number;
  readonly title: string;
  readonly copies: number;
}

@Component({
  selector: 'app-book-row',
  host: { '[class.sold-out]': 'book().copies === 0' },
  template: '{{ label() }} <button (click)="borrow.emit(book().id)">Borrow</button>',
})
class BookRow {
  readonly book = input.required<Book>();
  readonly borrow = output<number>();
  protected readonly label = computed(() => this.book().title + ' (' + this.book().copies + ')');
}

@Component({
  selector: 'app-root',
  imports: [BookRow],
  template: \`@for (b of books(); track b.id) {
    <app-book-row [book]="b" (borrow)="onBorrow($event)" />
  }\`,
})
class Library {
  readonly books = signal<readonly Book[]>([
    { id: 1, title: 'Dune', copies: 1 },
    { id: 2, title: 'Emma', copies: 2 },
  ]);

  onBorrow(id: number): void {
    this.books.update((list) => list.map((b) => (b.id === id ? { ...b, copies: b.copies - 1 } : b)));
  }
}

document.body.innerHTML = '<app-root></app-root>';
const app = await bootstrapApplication(Library);
document.querySelector('button')?.click();
await app.whenStable();
document
  .querySelectorAll('app-book-row')
  .forEach((row) => console.log(row.textContent?.replace('Borrow', '').trim(), row.className));`,
          'Dune (0) sold-out\nEmma (2)',
        ),
      },
      {
        kind: 'paragraph',
        text: '`BookRow` knows nothing about where books come from or what borrowing means. It emits an id; the container updates the state it owns with a new object, the new value flows back down through the input, and the row re-renders, including the `sold-out` class bound on its own host element.',
      },
    ],
    concepts: [
      {
        term: 'Presentational and container components',
        text: 'Presentational components depend only on inputs and emit outputs. Containers inject services, load data (for example with `httpResource`), handle routing, and wire presentational children together.',
      },
      {
        term: 'One source of truth',
        text: 'Every value has exactly one owner. A child that copies an input into its own signal in `ngOnInit` keeps a stale copy when the parent changes it. Derive with `computed`; if the child must edit locally, use a `linkedSignal` that resets from the input; if both sides own it, use a `model`.',
      },
      {
        term: 'Host bindings',
        text: 'The `host` property binds properties, attributes, classes, styles and listeners on the component’s own element, with template syntax: `[class.active]`, `[attr.role]`, `(click)`, `(keydown.enter)`. It replaces the `@HostBinding` and `@HostListener` decorators, and its expressions are type-checked against the class.',
      },
      {
        term: 'Narrow input types',
        text: "An input typed as a union of literals, such as `input<'primary' | 'ghost'>('primary')`, documents the allowed values and makes every template that passes something else a compile error.",
      },
      {
        term: 'Outputs, not callback inputs',
        text: 'Passing a parent method as an input (`[onSave]="save"`) loses `this` and hides the event. An `output()` keeps the parent in charge, in its own context, and shows the event in the template.',
      },
    ],
    syntax: [
      {
        title: 'Host metadata',
        code: fragment(
          'typescript',
          `@Component({
  selector: 'app-chip',
  host: {
    role: 'button',                       // static attribute
    '[class.selected]': 'selected()',     // class binding
    '[attr.aria-pressed]': 'selected()',  // attribute binding
    '(click)': 'toggle()',                // listener on the host element
    '(keydown.space)': 'toggle()',
  },
  template: '<ng-content />',
})`,
        ),
      },
    ],
    examples: [
      {
        title: 'A copied input goes stale; a derived one does not',
        goal: 'Compare an initials badge that copies its input once with one that derives it.',
        code: ts(
          `import { Component, OnInit, computed, input, signal } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';

const initials = (name: string) =>
  name
    .split(' ')
    .map((part) => part[0])
    .join('');

@Component({ selector: 'app-copied', template: '<b>{{ text }}</b>' })
class Copied implements OnInit {
  readonly name = input('');
  text = '';
  ngOnInit(): void {
    this.text = initials(this.name());
  }
}

@Component({ selector: 'app-derived', template: '<b>{{ text() }}</b>' })
class Derived {
  readonly name = input('');
  protected readonly text = computed(() => initials(this.name()));
}

@Component({
  selector: 'app-root',
  imports: [Copied, Derived],
  template: '<app-copied [name]="user()" /><app-derived [name]="user()" />',
})
class App {
  readonly user = signal('Ada Lovelace');
}

document.body.innerHTML = '<app-root></app-root>';
const app = await bootstrapApplication(App);
(app.components[0].instance as App).user.set('Grace Hopper');
await app.whenStable();
console.log(document.querySelector('app-root')?.textContent);`,
          'ALGH',
        ),
        steps: [
          '`ngOnInit` runs once, so `Copied` keeps the initials of the first name: `AL`.',
          '`Derived` uses a `computed` that reads the input, so it recalculates when the parent renames the user: `GH`.',
          'The copy is a second source of truth that silently disagrees with the parent.',
        ],
      },
      {
        title: 'A typed, small button API',
        goal: 'Give a button a variant input that only accepts known values, and styles from the host.',
        code: ts(`import { Component, booleanAttribute, input } from '@angular/core';

type Variant = 'primary' | 'ghost' | 'danger';

@Component({
  selector: 'button[appButton]',
  host: {
    '[class]': '"btn btn-" + variant()',
    '[attr.aria-busy]': 'busy()',
  },
  template: '<ng-content />',
})
export class AppButton {
  readonly variant = input<Variant>('primary');
  readonly busy = input(false, { transform: booleanAttribute });
}

@Component({
  selector: 'app-toolbar',
  imports: [AppButton],
  template: '<button appButton variant="danger">Delete</button><button appButton busy>Save</button>',
})
export class Toolbar {}`),
        steps: [
          'The attribute selector `button[appButton]` enhances a real `<button>`, so focus, keyboard and form behavior come for free.',
          'The `Variant` union rejects `variant="warning"` at compile time in every template.',
          'Host bindings put the classes and the ARIA state on the button itself, without a wrapper element.',
          'The label is projected, so callers can put icons or text inside.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Injecting the store into a reusable component',
        text: 'A card that reads `inject(UserStore).selected()` only works where that store exists and only for the selected user. Give it `user = input.required<User>()` and let containers decide which user to pass.',
      },
      {
        title: 'Two signals for one value',
        text: 'A `selected = input(0)` plus a private `current = signal(0)` that clicks change will drift apart, and the parent’s later bindings seem to be ignored. Keep one source: a `model(0)` both sides can write.',
      },
      {
        title: 'A flag for every variation',
        text: '`showHeader`, `showIcon`, `iconName`, `footerText`... each new screen adds a flag. Content projection with named slots lets callers pass the markup itself and keeps the component small.',
      },
      {
        title: 'One configuration object input',
        text: 'An `options` object input loses per-field defaults, `required` checks and transforms, and any change replaces the whole object, so everything reading it recomputes. Prefer separate inputs, and keep object inputs for data that truly belongs together.',
      },
    ],
    api: [
      {
        name: 'host',
        signature:
          "host: { '[class.x]': 'expr', '[attr.y]': 'expr', '(event)': 'handler($event)' }",
        summary: 'Bindings and listeners on the component’s own element.',
      },
      {
        name: '@HostBinding / @HostListener',
        signature: "@HostBinding('class.active') active = false;",
        summary: 'Older decorator form of host bindings; still supported, `host` is preferred.',
      },
    ],
    patterns: [
      {
        title: 'Feature folders',
        text: 'A feature has one or a few routed containers (pages) and several presentational components below them. The page talks to services; everything below it only sees inputs and emits outputs.',
      },
      {
        title: 'Editors with drafts',
        text: 'An editor takes the record as an input, edits a `linkedSignal` draft, and emits the result on Save. The parent decides what saving means, and a new record from the parent resets the draft.',
      },
    ],
    docs: [
      doc('Angular: Anatomy of components', 'https://angular.dev/guide/components'),
      doc('Angular: Component host elements', 'https://angular.dev/guide/components/host-elements'),
      doc('Angular: Style guide', 'https://angular.dev/style-guide'),
    ],
  },

  // ------------------------------------------------------------------ ng-lifecycle-hooks
  {
    skillId: 'ng-lifecycle-hooks',
    version: 1,
    versions: 'Angular 20 and later (`afterNextRender`, `afterRenderEffect`)',
    summary:
      'Lifecycle hooks and render callbacks tell you when inputs are set, when views exist and when the DOM is ready, so each piece of setup runs at the right moment.',
    objectives: [
      'Put setup that needs inputs in `ngOnInit`, not in the constructor.',
      'Read `SimpleChanges` in `ngOnChanges` and say when it is called.',
      'Predict the order of hooks between a parent and its children, including destruction.',
      'Use `afterNextRender` and `afterRenderEffect` for DOM work, and know they do not run on the server.',
      'Recognize when a hook is unnecessary because a `computed` does the job.',
    ],
    introduction: [
      {
        kind: 'paragraph',
        text: 'Angular creates a component with its constructor, then applies the parent’s bindings, then checks its view. Hooks are methods with fixed names that Angular calls at each stage. Render callbacks are functions you register (usually in the constructor) that run after Angular has written the DOM.',
      },
      {
        kind: 'code',
        caption: 'Every stage of a parent and a child, logged by the real framework.',
        code: ts(
          `import {
  AfterViewInit,
  Component,
  OnChanges,
  OnDestroy,
  OnInit,
  SimpleChanges,
  afterNextRender,
  input,
  signal,
} from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';

@Component({ selector: 'app-book', template: '{{ title() }}' })
class Book implements OnChanges, OnInit, AfterViewInit, OnDestroy {
  readonly title = input('');

  constructor() {
    console.log('book constructor, title:', JSON.stringify(this.title()));
    afterNextRender(() => console.log('book rendered'));
  }
  ngOnChanges(changes: SimpleChanges): void {
    const c = changes['title'];
    console.log('book changes', c.previousValue, '->', c.currentValue, c.firstChange);
  }
  ngOnInit(): void {
    console.log('book init', this.title());
  }
  ngAfterViewInit(): void {
    console.log('book view');
  }
  ngOnDestroy(): void {
    console.log('book destroy');
  }
}

@Component({ selector: 'app-root', imports: [Book], template: '<app-book [title]="title()" />' })
class Shelf implements OnInit, AfterViewInit, OnDestroy {
  readonly title = signal('Dune');
  ngOnInit(): void {
    console.log('shelf init');
  }
  ngAfterViewInit(): void {
    console.log('shelf view');
  }
  ngOnDestroy(): void {
    console.log('shelf destroy');
  }
}

document.body.innerHTML = '<app-root></app-root>';
const app = await bootstrapApplication(Shelf);
await app.whenStable();
(app.components[0].instance as Shelf).title.set('Emma');
await app.whenStable();
app.destroy();`,
          `book constructor, title: ""
shelf init
book changes undefined -> Dune true
book init Dune
book view
shelf view
book rendered
book changes Dune -> Emma false
book destroy
shelf destroy`,
        ),
      },
      {
        kind: 'paragraph',
        text: 'The constructor sees the default, not the bound value. Angular checks the parent first, so `shelf init` comes before the child’s hooks, but the parent’s view counts as finished only after its children’s views: `shelf view` comes after `book view`. The render callback runs after the whole application has been written to the DOM. Later binding changes call `ngOnChanges` again, but never `ngOnInit`.',
      },
    ],
    concepts: [
      {
        term: 'Constructor versus `ngOnInit`',
        text: 'The constructor is for `inject()`, fields and registering callbacks. Inputs are applied after it, so setup that reads inputs belongs in `ngOnInit`, which runs once after the first input values are set. A required input read in the constructor throws NG0950.',
      },
      {
        term: '`ngOnChanges`',
        text: 'Called before `ngOnInit` and whenever a bound input changes, with a `SimpleChanges` object containing only the changed inputs. Each entry has `previousValue`, `currentValue` and `firstChange`. It works for signal inputs as well as `@Input()` properties.',
      },
      {
        term: 'Content and view hooks',
        text: '`ngAfterContentInit` runs when the projected content is ready, `ngAfterViewInit` when the component’s own view and its children’s views have been created. Their `Checked` variants run after every check. View hooks run innermost first.',
      },
      {
        term: 'Destruction',
        text: '`ngOnDestroy` runs when Angular removes the component: by `@if`, `@for`, navigation or destroying the app. Child components are destroyed before their parent.',
      },
      {
        term: 'Render callbacks',
        text: '`afterNextRender(fn)` runs once after the next render; `afterEveryRender(fn)` after every render; `afterRenderEffect(fn)` runs after rendering and again when signals it read change. They run only in the browser, never during server-side rendering, which makes them the place for DOM measurement and browser-only libraries.',
      },
    ],
    syntax: [
      {
        title: 'Hooks and callbacks',
        code: fragment(
          'typescript',
          `export class Chart implements OnInit, OnChanges, OnDestroy {
  constructor() {
    afterNextRender(() => this.setUpLibrary());                 // once, browser only
    afterRenderEffect(() => this.redraw(this.data()));          // after renders when data changes
  }
  ngOnChanges(changes: SimpleChanges) { /* changes['data']?.currentValue */ }
  ngOnInit() { /* inputs have their first values */ }
  ngOnDestroy() { /* release what you started */ }
}`,
        ),
      },
    ],
    examples: [
      {
        title: 'Reacting to later renders',
        goal: 'Redraw a canvas-like widget after Angular renders new data, and only then.',
        code: ts(
          `import { Component, afterNextRender, afterRenderEffect, signal } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';

@Component({ selector: 'app-root', template: '<div class="plot">{{ points().length }} points</div>' })
class Plot {
  readonly points = signal([3, 5]);

  constructor() {
    afterNextRender(() => console.log('setup once'));
    afterRenderEffect(() => {
      const count = this.points().length;
      console.log('redraw', count, document.querySelector('.plot')?.textContent);
    });
  }
}

document.body.innerHTML = '<app-root></app-root>';
const app = await bootstrapApplication(Plot);
await app.whenStable();
(app.components[0].instance as Plot).points.update((p) => [...p, 8]);
await app.whenStable();
app.destroy();`,
          'setup once\nredraw 2 2 points\nredraw 3 3 points',
        ),
        steps: [
          '`afterNextRender` runs once after the first render and ignores later changes.',
          '`afterRenderEffect` tracks `points` and runs after rendering, so the DOM already shows the new count when it reads it.',
          'Both are registered in the constructor, which is an injection context; they are cleaned up with the component.',
        ],
      },
      {
        title: 'Only what changed',
        goal: 'See which inputs `ngOnChanges` reports after the first call.',
        code: ts(
          `import { Component, OnChanges, SimpleChanges, input, signal } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';

@Component({ selector: 'app-range', template: '' })
class Range implements OnChanges {
  readonly from = input(0);
  readonly to = input(0);
  ngOnChanges(changes: SimpleChanges): void {
    console.log(Object.keys(changes).join(' and '));
  }
}

@Component({
  selector: 'app-root',
  imports: [Range],
  template: '<app-range [from]="low()" [to]="high()" />',
})
class App {
  readonly low = signal(1);
  readonly high = signal(9);
}

document.body.innerHTML = '<app-root></app-root>';
const app = await bootstrapApplication(App);
await app.whenStable();
(app.components[0].instance as App).high.set(12);
await app.whenStable();`,
          'from and to\nto',
        ),
        steps: [
          'The first call lists every bound input, each with `firstChange: true`.',
          'Afterwards only inputs whose value changed are included: `from` stayed 1.',
          'With signal inputs you rarely need this hook: a `computed` that reads `from()` and `to()` follows both automatically.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Reading inputs in the constructor',
        text: 'The constructor runs before the parent’s bindings are applied, so inputs still have their defaults (or no value at all when required). Move the code to `ngOnInit`, or better, derive the value with `computed`.',
      },
      {
        title: 'Browser APIs in `ngOnInit`',
        text: 'Hooks also run during server-side rendering, where `window`, layout measurements and DOM libraries are unavailable. Put that code in `afterNextRender` or `afterRenderEffect`, which only run in the browser.',
      },
      {
        title: 'Expecting `afterNextRender` to repeat',
        text: 'It runs once. To react whenever some data changes after rendering, use `afterRenderEffect` and read the data signal inside it.',
      },
      {
        title: 'Misspelled hook names',
        text: 'A method named `ngOninit` is just a method and is never called. Implementing the interface (`implements OnInit`) makes the compiler insist on the exact name.',
      },
    ],
    api: [
      {
        name: 'ngOnInit / ngOnChanges / ngOnDestroy',
        signature:
          'ngOnInit(): void  ngOnChanges(changes: SimpleChanges): void  ngOnDestroy(): void',
        summary: 'Once after first inputs; on input changes; on removal.',
      },
      {
        name: 'ngAfterContentInit / ngAfterViewInit',
        signature: 'ngAfterContentInit(): void  ngAfterViewInit(): void',
        summary: 'Once projected content, or the own view including children, is ready.',
      },
      {
        name: 'afterNextRender / afterEveryRender',
        signature: 'afterNextRender(fn | { earlyRead?, write?, mixedReadWrite?, read? })',
        summary: 'Browser-only callbacks after the next render, or after every render.',
      },
      {
        name: 'afterRenderEffect',
        signature: 'afterRenderEffect(fn | { earlyRead?, write?, mixedReadWrite?, read? })',
        summary: 'An effect that runs after rendering, again when the signals it read change.',
      },
    ],
    patterns: [
      {
        title: 'Wrapping a DOM library',
        text: 'Create the library instance in `afterNextRender`, push new data to it from `afterRenderEffect`, and dispose of it in a `DestroyRef.onDestroy` callback.',
      },
      {
        title: 'Fewer hooks with signals',
        text: 'With signal inputs and `computed`, many `ngOnChanges` and `ngOnInit` bodies disappear. What remains in hooks is real setup and cleanup, not keeping derived fields in sync.',
      },
    ],
    docs: [
      doc('Angular: Component lifecycle', 'https://angular.dev/guide/components/lifecycle'),
      doc('Angular API: afterNextRender', 'https://angular.dev/api/core/afterNextRender'),
      doc('Angular API: afterRenderEffect', 'https://angular.dev/api/core/afterRenderEffect'),
    ],
  },

  // ------------------------------------------------------------------ ng-cleanup
  {
    skillId: 'ng-cleanup',
    version: 1,
    versions: 'Angular 20 and later',
    summary:
      'Anything a component starts outside Angular, such as timers, listeners and subscriptions, must be stopped when it is destroyed, or it keeps running and keeps the component in memory.',
    objectives: [
      'Identify which resources Angular releases for you and which leak.',
      'Register cleanup with `DestroyRef.onDestroy` and unregister it again.',
      'End subscriptions with `takeUntilDestroyed`, inside and outside an injection context.',
      'Clean up effects with `onCleanup`.',
      'Explain whose lifetime a service’s `DestroyRef` follows.',
    ],
    introduction: [
      {
        kind: 'paragraph',
        text: 'Destroying a component removes its DOM and its Angular-managed pieces: template listeners, `async` pipe subscriptions, effects, `toSignal` subscriptions. It cannot stop work that lives elsewhere. A `setInterval`, a `window` listener or a subscription to a long-lived observable holds a callback that references the component, so the browser keeps calling it, and the component stays in memory.',
      },
      {
        kind: 'code',
        caption: 'A subscription that ends with the component.',
        code: ts(
          `import { Component, DestroyRef, Injectable, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { bootstrapApplication } from '@angular/platform-browser';
import { Subject } from 'rxjs';

@Injectable({ providedIn: 'root' })
class PriceFeed {
  readonly prices = new Subject<number>();
}

@Component({ selector: 'app-ticker', template: '' })
class Ticker {
  constructor() {
    inject(PriceFeed)
      .prices.pipe(takeUntilDestroyed())
      .subscribe((p) => console.log('ticker got', p));
    inject(DestroyRef).onDestroy(() => console.log('ticker destroyed'));
  }
}

@Component({
  selector: 'app-root',
  imports: [Ticker],
  template: '@if (visible()) { <app-ticker /> }',
})
class App {
  readonly visible = signal(true);
}

document.body.innerHTML = '<app-root></app-root>';
const app = await bootstrapApplication(App);
const feed = app.injector.get(PriceFeed);
feed.prices.next(101);
(app.components[0].instance as App).visible.set(false);
await app.whenStable();
feed.prices.next(102);
console.log('still subscribed:', feed.prices.observed);`,
          'ticker got 101\nticker destroyed\nstill subscribed: false',
        ),
      },
      {
        kind: 'paragraph',
        text: 'The feed is a root service and outlives the ticker. `takeUntilDestroyed()` completes the subscription when the ticker’s `DestroyRef` fires, so the second price is not delivered and the subject has no observers left. Without it, the removed ticker would keep logging every price.',
      },
    ],
    concepts: [
      {
        term: 'What needs cleanup',
        text: 'Timers (`setInterval`, long `setTimeout`s), listeners added with `addEventListener`, subscriptions to streams that never complete (`interval`, router events, `fromEvent`, subjects in root services), and objects from non-Angular libraries. A single HTTP request completes by itself, and Angular releases what it created.',
      },
      {
        term: '`DestroyRef`',
        text: '`inject(DestroyRef)` gives the destroy hook of the current component, directive or injector. `onDestroy(fn)` registers a callback and returns a function that removes it again. Callbacks run in registration order.',
      },
      {
        term: '`takeUntilDestroyed`',
        text: 'An RxJS operator from `@angular/core/rxjs-interop` that completes the stream when a `DestroyRef` fires. Without an argument it injects the current one, so it only works in an injection context; elsewhere pass a `DestroyRef` saved in a field. Put it last in the pipe so it also ends inner subscriptions of operators such as `switchMap`.',
      },
      {
        term: 'Services have lifetimes too',
        text: "A service gets the `DestroyRef` of the injector that created it. For `providedIn: 'root'` that is the application, so cleanup there runs when the app is destroyed; for a service in a component’s `providers`, it runs when that component is destroyed.",
      },
      {
        term: 'Effect cleanup',
        text: 'An effect is destroyed with its component automatically. What the effect itself starts is released with its `onCleanup` callback, which also runs before each rerun.',
      },
    ],
    syntax: [
      {
        title: 'Cleanup tools',
        code: fragment(
          'typescript',
          `private readonly destroyRef = inject(DestroyRef);

constructor() {
  source$.pipe(takeUntilDestroyed()).subscribe(...);             // injection context
  const stop = this.destroyRef.onDestroy(() => lib.dispose());  // stop() unregisters
  effect((onCleanup) => { const t = setInterval(tick, 1000); onCleanup(() => clearInterval(t)); });
}

ngOnInit() {
  source$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(...); // outside: pass it
}`,
        ),
      },
    ],
    examples: [
      {
        title: 'A component-scoped service that stops its own timer',
        goal: 'Poll while a dashboard widget is open, without the widget having to remember to stop it.',
        code: ts(
          `import { Component, DestroyRef, Injectable, inject, signal } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';

@Injectable()
class Poller {
  constructor() {
    const id = setInterval(() => console.log('polling'), 1000);
    inject(DestroyRef).onDestroy(() => {
      clearInterval(id);
      console.log('poller stopped');
    });
  }
}

@Component({ selector: 'app-widget', providers: [Poller], template: 'widget' })
class Widget {
  readonly poller = inject(Poller);
}

@Component({
  selector: 'app-root',
  imports: [Widget],
  template: '@if (open()) { <app-widget /> }',
})
class Dashboard {
  readonly open = signal(true);
}

document.body.innerHTML = '<app-root></app-root>';
const app = await bootstrapApplication(Dashboard);
(app.components[0].instance as Dashboard).open.set(false);
await app.whenStable();
console.log('widget closed');`,
          'poller stopped\nwidget closed',
        ),
        steps: [
          '`Poller` is provided by `Widget`, so each widget gets its own instance from the widget’s injector.',
          'The `DestroyRef` the service injects belongs to that injector, which is destroyed with the widget.',
          'Closing the widget clears the interval before it ever fires, so no `polling` line appears.',
        ],
      },
      {
        title: 'Listeners added by hand',
        goal: 'Track window resizes and remove exactly the listener that was added.',
        code: ts(`import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';

@Component({ selector: 'app-viewport', template: '{{ width() }}px' })
export class Viewport implements OnInit {
  private readonly destroyRef = inject(DestroyRef);
  protected readonly width = signal(0);

  private readonly onResize = () => this.width.set(window.innerWidth);

  ngOnInit(): void {
    this.onResize();
    window.addEventListener('resize', this.onResize);
    this.destroyRef.onDestroy(() => window.removeEventListener('resize', this.onResize));
  }
}`),
        steps: [
          '`removeEventListener` only removes the identical function. Storing the arrow function in a field gives both calls the same reference.',
          '`destroyRef` is injected in a field, during construction, so `ngOnInit` can use it even though it is not an injection context.',
          'For listeners on the component’s own element, a `host` listener needs no cleanup at all; Angular removes it.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Calling `takeUntilDestroyed()` in `ngOnInit`',
        text: 'Without an argument it calls `inject`, which fails outside an injection context (NG0203). Subscribe in the constructor, or pass a `DestroyRef` injected in a field.',
        wrong: fragment(
          'typescript',
          'ngOnInit() { this.events$.pipe(takeUntilDestroyed()).subscribe(...); }',
        ),
        right: fragment(
          'typescript',
          'ngOnInit() { this.events$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(...); }',
        ),
      },
      {
        title: 'Operator in the wrong position',
        text: 'With `takeUntilDestroyed()` before a `switchMap`, completing the outer stream does not cancel an inner subscription that is already running. Place it as the last operator.',
      },
      {
        title: 'Removing a different function',
        text: '`removeEventListener("scroll", () => this.onScroll())` creates a new function, so nothing is removed. Keep one reference for both calls.',
      },
      {
        title: 'Cleaning up what Angular already handles',
        text: 'Template listeners, the `async` pipe, `toSignal`, effects and single HTTP requests do not need manual cleanup. Extra `Subscription` bookkeeping for them only adds noise; focus on what Angular did not create.',
      },
    ],
    api: [
      {
        name: 'DestroyRef.onDestroy',
        signature: 'onDestroy(callback: () => void): () => void',
        summary: 'Runs `callback` on destruction; the returned function unregisters it.',
      },
      {
        name: 'takeUntilDestroyed',
        signature: 'takeUntilDestroyed<T>(destroyRef?: DestroyRef): MonoTypeOperatorFunction<T>',
        summary: 'Completes an observable when the component, directive or injector is destroyed.',
      },
      {
        name: 'ngOnDestroy',
        signature: 'ngOnDestroy(): void   (implements OnDestroy)',
        summary: 'The hook form of the same moment; fine for component code.',
      },
    ],
    patterns: [
      {
        title: 'Self-cleaning services',
        text: 'Services that open sockets or timers register their own cleanup with `DestroyRef`. Whoever provides the service decides its lifetime, and no consumer needs to call a `dispose` method.',
      },
      {
        title: 'Prefer conversions that clean up',
        text: 'Reading an observable with `toSignal` or the `async` pipe instead of `subscribe` removes the cleanup question entirely, because Angular unsubscribes for you.',
      },
    ],
    docs: [
      doc('Angular API: DestroyRef', 'https://angular.dev/api/core/DestroyRef'),
      doc(
        'Angular API: takeUntilDestroyed',
        'https://angular.dev/api/core/rxjs-interop/takeUntilDestroyed',
      ),
      doc('Angular: Component lifecycle', 'https://angular.dev/guide/components/lifecycle'),
    ],
  },

  // ------------------------------------------------------------------ ng-change-detection
  {
    skillId: 'ng-change-detection',
    version: 1,
    versions: 'Angular 22 and later (zoneless and `OnPush` by default)',
    summary:
      'Change detection is how Angular updates the DOM from component state; in Angular 22 it runs when something notifies it, and components are `OnPush` by default.',
    objectives: [
      'List what schedules change detection in a zoneless application.',
      'Explain when an `OnPush` component is checked, and why in-place mutation is missed.',
      'Fix views that do not update after timers, promises or subscriptions.',
      'Recognize the NG0100 error and its usual causes.',
      'Know the opt-outs: `ChangeDetectionStrategy.Eager` and `provideZoneChangeDetection()`.',
    ],
    introduction: [
      {
        kind: 'paragraph',
        text: 'Older Angular applications loaded zone.js, which patched timers, promises and events so that Angular could re-check every view after any asynchronous work. Angular 22 applications are zoneless by default: nothing is patched, and Angular schedules a check only when it is notified. And since Angular 22, components default to `OnPush`: during a check, a component is refreshed only if something marked it.',
      },
      {
        kind: 'paragraph',
        text: 'Notifications come from signals read in a template being set, from event listeners bound in templates or `host`, from `markForCheck()`, from inputs that receive new values, from the `async` pipe, and from attaching or creating views. A `setTimeout`, a resolved promise or a `subscribe` callback that only assigns a plain field notifies nothing.',
      },
      {
        kind: 'code',
        caption: 'Same timer, two kinds of state.',
        code: ts(
          `import { Component, signal } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';

@Component({ selector: 'app-plain', template: 'plain: {{ status }}' })
class PlainStatus {
  status = 'waiting';
  constructor() {
    setTimeout(() => (this.status = 'ready'), 5);
  }
}

@Component({ selector: 'app-tracked', template: 'tracked: {{ status() }}' })
class TrackedStatus {
  readonly status = signal('waiting');
  constructor() {
    setTimeout(() => this.status.set('ready'), 5);
  }
}

@Component({
  selector: 'app-root',
  imports: [PlainStatus, TrackedStatus],
  template: '<p><app-plain /></p><p><app-tracked /></p>',
})
class App {}

document.body.innerHTML = '<app-root></app-root>';
const app = await bootstrapApplication(App);
await new Promise((resolve) => setTimeout(resolve, 20));
await app.whenStable();
document.querySelectorAll('p').forEach((p) => console.log(p.textContent));`,
          'plain: waiting\ntracked: ready',
        ),
      },
      {
        kind: 'paragraph',
        text: 'Both fields change after 5 ms. Only the signal write tells Angular that a view reading it is dirty, so only that component is re-rendered. The plain field is updated in memory but stays stale on screen until something else happens to refresh that component.',
      },
    ],
    concepts: [
      {
        term: 'Zoneless scheduling',
        text: 'Angular batches notifications and runs one change detection pass soon after them. Signals are the main notification; `markForCheck()` is the manual one for code that cannot use signals. `provideZoneChangeDetection()` (with zone.js loaded) brings back zone-based scheduling during a migration.',
      },
      {
        term: '`OnPush`, the default',
        text: 'An `OnPush` component is refreshed when one of its inputs receives a different value (by `Object.is`), when an event bound in its template or host fires, when a signal it reads in its template changes, or when `markForCheck()` is called. Otherwise a check passes it by.',
      },
      {
        term: '`Eager`',
        text: '`changeDetection: ChangeDetectionStrategy.Eager` checks a component every time its parent is checked, like the old default. `ChangeDetectionStrategy.Default` is a deprecated alias of `Eager`. It hides mutation bugs instead of fixing them and costs more checks.',
      },
      {
        term: 'Immutable inputs',
        text: 'Because `OnPush` compares input values by reference, changing a property of an object that was passed as an input is not a new input value. Pass a new object, or pass signals.',
      },
      {
        term: 'NG0100',
        text: 'In development mode Angular checks bindings a second time after each pass. If a value changed in between, it throws `ExpressionChangedAfterItHasBeenChecked` (NG0100). Typical causes are bindings that return a new value on every read, such as the current time, and a child changing state its parent already rendered.',
      },
    ],
    syntax: [
      {
        title: 'Strategy and providers',
        code: fragment(
          'typescript',
          `@Component({ selector: 'app-row', template: '...' })                     // OnPush by default
@Component({ changeDetection: ChangeDetectionStrategy.Eager, ... })         // opt back in

private readonly cdr = inject(ChangeDetectorRef);
this.cdr.markForCheck();                     // mark this view (and ancestors) dirty and schedule

providers: [provideZoneChangeDetection()]     // opt into zone.js (migration only)`,
        ),
      },
    ],
    examples: [
      {
        title: 'Mutation versus a new object under `OnPush`',
        goal: 'See why an `OnPush` child misses an in-place change and shows a replaced object.',
        code: ts(
          `import { Component, input, signal } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';

interface Player {
  name: string;
  score: number;
}

@Component({ selector: 'app-scoreboard', template: '{{ player().name }}: {{ player().score }}' })
class Scoreboard {
  readonly player = input.required<Player>();
}

@Component({
  selector: 'app-root',
  imports: [Scoreboard],
  template: \`<button id="mutate" (click)="mutate()">Mutate</button>
    <button id="replace" (click)="replace()">Replace</button>
    <p><app-scoreboard [player]="player" /></p>\`,
})
class Game {
  player: Player = { name: 'Kim', score: 1 };
  mutate(): void {
    this.player.score++;
  }
  replace(): void {
    this.player = { ...this.player, score: this.player.score + 1 };
  }
}

document.body.innerHTML = '<app-root></app-root>';
const app = await bootstrapApplication(Game);
for (const id of ['mutate', 'mutate', 'replace']) {
  document.getElementById(id)?.click();
  await app.whenStable();
  console.log(id, '->', document.querySelector('p')?.textContent);
}`,
          'mutate -> Kim: 1\nmutate -> Kim: 1\nreplace -> Kim: 4',
        ),
        steps: [
          '`Scoreboard` uses the default, `OnPush`. A click refreshes `Game`, whose own listener fired.',
          'The `[player]` binding still holds the same object, so the input did not change and `Scoreboard` is skipped: it shows a stale score.',
          'Replacing the object is a new input value, so `Scoreboard` is refreshed and shows the current score, 4.',
          'If `Scoreboard` read a signal instead, or the object were never mutated, the screen could not go stale.',
        ],
      },
      {
        title: 'Marking a view from a callback',
        goal: 'Update a view from a non-Angular callback when the state cannot be a signal.',
        code: ts(
          `import { ChangeDetectorRef, Component, inject } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';

@Component({ selector: 'app-root', template: '<p>{{ message }}</p>' })
class Legacy {
  private readonly cdr = inject(ChangeDetectorRef);
  message = 'connecting';

  constructor() {
    Promise.resolve().then(() => {
      this.message = 'connected';
      this.cdr.markForCheck();
    });
  }
}

document.body.innerHTML = '<app-root></app-root>';
const app = await bootstrapApplication(Legacy);
await new Promise((resolve) => setTimeout(resolve, 10));
await app.whenStable();
console.log(document.querySelector('p')?.textContent);`,
          'connected',
        ),
        steps: [
          'Without zone.js, resolving a promise notifies nothing.',
          '`markForCheck()` marks this view and its ancestors dirty and, in a zoneless app, schedules change detection.',
          'It works, but a signal says the same thing with less code and also updates `computed` values and effects.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Assigning plain fields in async callbacks',
        text: 'Code that set fields in `subscribe`, `then` or `setTimeout` worked with zone.js. In a zoneless app the screen does not update. Store the value in a signal, use `toSignal` or the `async` pipe, or call `markForCheck()`.',
      },
      {
        title: 'Switching to `Eager` to make mutations show',
        text: '`Eager` makes the mutated object appear because the component is checked every time, but `computed` values and effects reading it still miss the change. Update immutably and keep `OnPush`.',
      },
      {
        title: 'Bindings that change on every read',
        text: 'A getter that returns `Date.now()`, a random number or a new array differs between the first check and the development-mode re-check, which throws NG0100. Bind to a signal updated by a timer or an event instead.',
        wrong: fragment('typescript', 'get stamp() { return new Date().toLocaleTimeString(); }'),
        right: fragment(
          'typescript',
          'readonly stamp = signal(new Date().toLocaleTimeString()); // updated by a timer',
        ),
      },
      {
        title: 'Calling `detectChanges()` everywhere',
        text: 'Manual `detectChanges()` calls, in tests or components, hide missing notifications. In tests prefer `await fixture.whenStable()`, so the test uses the same scheduling as the application.',
      },
    ],
    api: [
      {
        name: 'ChangeDetectionStrategy',
        signature: 'OnPush (default)  Eager  Default (deprecated alias of Eager)',
        summary: 'Whether a component is checked only when marked, or every time its parent is.',
      },
      {
        name: 'ChangeDetectorRef.markForCheck',
        signature: 'markForCheck(): void',
        summary: 'Marks the view and its ancestors dirty and schedules a check.',
      },
      {
        name: 'provideZoneChangeDetection',
        signature: 'provideZoneChangeDetection({ eventCoalescing? })',
        summary: 'Opts an application into zone.js-based change detection.',
      },
      {
        name: 'ApplicationRef.whenStable',
        signature: 'whenStable(): Promise<void>',
        summary: 'Resolves when pending change detection and tracked async work have finished.',
      },
    ],
    patterns: [
      {
        title: 'Signals at every boundary',
        text: 'Wrap values from timers, sockets and third-party callbacks into signals as they enter the app. The rest of the code never has to think about scheduling.',
      },
      {
        title: 'Large lists with `OnPush`',
        text: 'With immutable rows, only the rows whose objects changed are re-rendered after an update. Mutating rows in place forces `Eager` or manual marking, and loses that benefit.',
      },
    ],
    docs: [
      doc('Angular: Zoneless', 'https://angular.dev/guide/zoneless'),
      doc(
        'Angular: Skipping component subtrees',
        'https://angular.dev/best-practices/skipping-subtrees',
      ),
      doc('Angular: ExpressionChangedAfterItHasBeenChecked', 'https://angular.dev/errors/NG0100'),
      doc(
        'Angular API: ChangeDetectionStrategy',
        'https://angular.dev/api/core/ChangeDetectionStrategy',
      ),
    ],
  },
];
