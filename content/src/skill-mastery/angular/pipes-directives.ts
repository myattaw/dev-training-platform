import type { QuestionSource } from '@pracstack/content-model';
import {
  blankFamily,
  choiceFamilyFor,
  logsFamily,
  multiSelectFamily,
  ngCompilesFamily,
  renderFamily,
  scenarioFamily,
  throwsFamily,
} from './builders';

// ---------------------------------------------------------------- Pipes

const PIPE = "import { Pipe, PipeTransform } from '@angular/core';";

export const pipes: readonly QuestionSource[] = [
  ...renderFamily(
    'ng-pipes-text-case',
    1,
    'A pipe takes the value on its left and returns a formatted version for display; the data itself is unchanged.',
    [
      {
        key: 'titlecase',
        code: `import { Component } from '@angular/core';
import { TitleCasePipe } from '@angular/common';

@Component({
  selector: 'app-root',
  imports: [TitleCasePipe],
  template: '<h1>{{ title | titlecase }}</h1>',
})
export class App {
  title = 'getting sTARTED with angular';
}`,
        correct: 'Getting Started With Angular',
        wrong: [
          'Getting sTARTED With Angular',
          'GETTING STARTED WITH ANGULAR',
          'Getting started with angular',
        ],
        why: '`titlecase` capitalizes the first letter of each word and lowercases the rest of the word.',
      },
      {
        key: 'upper-lower',
        code: `import { Component } from '@angular/core';
import { LowerCasePipe, UpperCasePipe } from '@angular/common';

@Component({
  selector: 'app-root',
  imports: [UpperCasePipe, LowerCasePipe],
  template: '<p>{{ code | uppercase }}</p><p>{{ email | lowercase }}</p><p>{{ code }}</p>',
})
export class App {
  code = 'ab-12';
  email = 'Ann@Example.COM';
}`,
        correct: 'AB-12 ann@example.com ab-12',
        wrong: [
          'AB-12 ann@example.com AB-12',
          'ab-12 Ann@Example.COM ab-12',
          'AB-12 ANN@EXAMPLE.COM ab-12',
        ],
        why: 'Each pipe formats only its own expression; `code` itself is not changed, so the third paragraph shows the original value.',
      },
    ],
  ),
  ...renderFamily(
    'ng-pipes-number',
    2,
    "The digits info is `'minInteger.minFraction-maxFraction'`; en-US uses `,` for thousands and `.` for decimals.",
    [
      {
        key: 'fraction-digits',
        code: `import { Component } from '@angular/core';
import { DecimalPipe } from '@angular/common';

@Component({
  selector: 'app-root',
  imports: [DecimalPipe],
  template: "<p>{{ ratio | number: '1.1-2' }}</p><p>{{ whole | number: '1.1-2' }}</p>",
})
export class App {
  ratio = 2.71828;
  whole = 5;
}`,
        correct: '2.72 5.0',
        wrong: ['2.71 5', '2.72 5', '2.71828 5.00'],
        why: "`'1.1-2'` means at least one fraction digit and at most two: 2.71828 is rounded to 2.72, and 5 is padded to 5.0.",
      },
      {
        key: 'min-integer',
        code: `import { Component } from '@angular/core';
import { DecimalPipe } from '@angular/common';

@Component({
  selector: 'app-root',
  imports: [DecimalPipe],
  template: "<p>Ticket {{ id | number: '4.0-0' }}</p>",
})
export class App {
  id = 42;
}`,
        correct: 'Ticket 0,042',
        wrong: ['Ticket 0042', 'Ticket 42', 'Ticket 42.0000'],
        why: 'A minimum of four integer digits pads with zeros, and the grouping separator still applies, giving `0,042`. For plain zero-padded ids, format the string yourself.',
      },
    ],
  ),
  ...renderFamily(
    'ng-pipes-currency-percent',
    3,
    '`currency` defaults to USD with a symbol and two decimals; `percent` multiplies by 100.',
    [
      {
        key: 'currency-default',
        code: `import { Component } from '@angular/core';
import { CurrencyPipe } from '@angular/common';

@Component({
  selector: 'app-root',
  imports: [CurrencyPipe],
  template: "<p>{{ price | currency }}</p><p>{{ price | currency: 'EUR' }}</p>",
})
export class App {
  price = 1499.5;
}`,
        correct: '$1,499.50 €1,499.50',
        wrong: ['$1,499.5 €1,499.5', '$1,499.50 1,499.50 EUR', '$1,499.50 $1,499.50'],
        why: 'In the default en-US locale, `currency` uses USD; passing `EUR` changes the currency symbol but not the number format of the locale.',
      },
      {
        key: 'percent',
        code: `import { Component } from '@angular/core';
import { PercentPipe } from '@angular/common';

@Component({
  selector: 'app-root',
  imports: [PercentPipe],
  template: "<p>{{ rate | percent }}</p><p>{{ rate | percent: '1.1-1' }}</p>",
})
export class App {
  rate = 0.0456;
}`,
        correct: '5% 4.6%',
        wrong: ['0.0456% 0.0%', '4.56% 4.6%', '5% 4.5%'],
        why: '`percent` multiplies by 100 (4.56) and by default shows no fraction digits, so it rounds to 5%; with `1.1-1` it keeps one digit: 4.6%.',
      },
    ],
  ),
  ...renderFamily(
    'ng-pipes-date',
    3,
    'Pass a time zone as the second `date` argument when the result must not depend on where the browser runs.',
    [
      {
        key: 'custom-format',
        code: `import { Component } from '@angular/core';
import { DatePipe } from '@angular/common';

@Component({
  selector: 'app-root',
  imports: [DatePipe],
  template: "<p>{{ shipped | date: 'yyyy-MM-dd HH:mm' : 'UTC' }}</p>",
})
export class App {
  shipped = new Date(Date.UTC(2026, 0, 5, 9, 7));
}`,
        correct: '2026-01-05 09:07',
        wrong: ['2026-00-05 09:07', '2026-01-05 9:07', '2026-1-5 09:07'],
        why: '`Date.UTC` months are zero-based (0 is January), but the `MM` format shows 01. `HH` and `mm` pad to two digits.',
      },
      {
        key: 'offset',
        code: `import { Component } from '@angular/core';
import { DatePipe } from '@angular/common';

@Component({
  selector: 'app-root',
  imports: [DatePipe],
  template: "<p>{{ at | date: 'MMM d HH:mm' : '+0200' }}</p>",
})
export class App {
  at = new Date(Date.UTC(2026, 6, 31, 23, 15));
}`,
        correct: 'Aug 1 01:15',
        wrong: ['Jul 31 23:15', 'Jul 31 21:15', 'Aug 1 23:15'],
        why: 'The time zone argument shifts the UTC instant by two hours, which crosses midnight into August 1. Without it, the output would depend on the browser’s time zone.',
      },
    ],
  ),
  ...renderFamily(
    'ng-pipes-chain',
    2,
    'Pipes are applied left to right; each one receives the previous result.',
    [
      {
        key: 'slice-upper',
        code: `import { Component } from '@angular/core';
import { SlicePipe, UpperCasePipe } from '@angular/common';

@Component({
  selector: 'app-root',
  imports: [SlicePipe, UpperCasePipe],
  template: '<p>{{ city | slice: 0 : 3 | uppercase }}</p>',
})
export class App {
  city = 'denver';
}`,
        correct: 'DEN',
        wrong: ['DENV', 'den', 'DENVER'],
        why: '`slice: 0 : 3` keeps indexes 0 to 2 (the end is exclusive), and `uppercase` then formats that result.',
      },
      {
        key: 'ternary',
        code: `import { Component } from '@angular/core';
import { UpperCasePipe } from '@angular/common';

@Component({
  selector: 'app-root',
  imports: [UpperCasePipe],
  template: "<p>{{ online ? 'online' : 'offline' | uppercase }}</p>",
})
export class App {
  online = true;
}`,
        correct: 'online',
        wrong: ['ONLINE', 'OFFLINE', 'online OFFLINE'],
        why: "In Angular's expression parser the pipe binds to the last operand only: this is `online ? 'online' : ('offline' | uppercase)`. Write `(online ? 'online' : 'offline') | uppercase` to format both.",
      },
    ],
  ),
  ...renderFamily(
    'ng-pipes-keyvalue-json',
    3,
    '`keyvalue` turns an object or `Map` into `{ key, value }` pairs, sorted by key unless you say otherwise; `json` prints `JSON.stringify` output.',
    [
      {
        key: 'sorted',
        code: `import { Component } from '@angular/core';
import { KeyValuePipe } from '@angular/common';

@Component({
  selector: 'app-root',
  imports: [KeyValuePipe],
  template: \`
    @for (e of sizes | keyvalue; track e.key) {
      <span>{{ e.key }}:{{ e.value }}</span>
    }
  \`,
})
export class App {
  sizes = { m: 2, xl: 0, l: 5 };
}`,
        correct: 'l:5 m:2 xl:0',
        wrong: ['m:2 xl:0 l:5', 'xl:0 m:2 l:5', 'm:2 l:5'],
        why: '`keyvalue` sorts the entries by key by default, so the template does not follow the declaration order.',
      },
      {
        key: 'json',
        code: `import { Component } from '@angular/core';
import { JsonPipe } from '@angular/common';

@Component({
  selector: 'app-root',
  imports: [JsonPipe],
  template: '<pre>{{ filter | json }}</pre>',
})
export class App {
  filter = { q: 'tea', page: 1, tags: [] };
}`,
        correct: '{ "q": "tea", "page": 1, "tags": [] }',
        wrong: [
          '[object Object]',
          "{ q: 'tea', page: 1, tags: [] }",
          '{ "q": "tea", "page": "1", "tags": [] }',
        ],
        why: '`json` runs `JSON.stringify(value, null, 2)`: keys and strings in double quotes, numbers unquoted. Without the pipe, interpolation would show `[object Object]`.',
      },
    ],
  ),
  ...renderFamily(
    'ng-pipes-async',
    3,
    '`async` subscribes for you and returns the latest value, or `null` before the first one.',
    [
      {
        key: 'not-emitted',
        code: `import { Component } from '@angular/core';
import { AsyncPipe } from '@angular/common';
import { Subject } from 'rxjs';

@Component({
  selector: 'app-root',
  imports: [AsyncPipe],
  template: \`
    @if (user$ | async; as user) {
      <p>Hi {{ user.name }}</p>
    } @else {
      <p>Loading</p>
    }
  \`,
})
export class App {
  user$ = new Subject<{ name: string }>();
}`,
        correct: 'Loading',
        wrong: ['Hi', 'Hi undefined', 'Hi Loading'],
        why: 'The subject has not emitted, so `async` returns `null` and the `@else` branch renders. The pattern `@if (obs$ | async; as x)` subscribes once and names the value.',
      },
      {
        key: 'behavior-subject',
        code: `import { Component } from '@angular/core';
import { AsyncPipe } from '@angular/common';
import { BehaviorSubject } from 'rxjs';

@Component({
  selector: 'app-root',
  imports: [AsyncPipe],
  template: \`
    <button (click)="count$.next(count$.value + 1)">Add</button>
    <p>{{ count$ | async }}</p>
  \`,
})
export class App {
  count$ = new BehaviorSubject(10);
}`,
        actions: [{ click: 'button', times: 2 }],
        correct: 'Add 12',
        wrong: ['Add 10', 'Add 11', 'Add'],
        why: 'A `BehaviorSubject` has a current value, so `async` shows 10 at once; each emission marks the view for check, and after two clicks it shows 12.',
      },
    ],
  ),
  ...renderFamily(
    'ng-pipes-custom',
    3,
    'Angular calls `transform(value, ...args)`; the arguments after `:` become the extra parameters.',
    [
      {
        key: 'initials-chained',
        code: `import { Component } from '@angular/core';
import { UpperCasePipe } from '@angular/common';
${PIPE}

@Pipe({ name: 'initials' })
export class InitialsPipe implements PipeTransform {
  transform(name: string): string {
    return name.split(' ').map((w) => w[0]).join('');
  }
}

@Component({
  selector: 'app-root',
  imports: [InitialsPipe, UpperCasePipe],
  template: '<p>{{ owner | initials | uppercase }}</p><p>{{ owner | initials }}</p>',
})
export class App {
  owner = 'grace hopper';
}`,
        correct: 'GH gh',
        wrong: ['GH GH', 'gh gh', 'G H g h'],
        why: 'The custom pipe takes the first letter of each word; chained after it, `uppercase` formats that result. The second binding has no `uppercase`, so the initials stay lowercase.',
      },
      {
        key: 'with-args',
        code: `import { Component } from '@angular/core';
${PIPE}

@Pipe({ name: 'truncate' })
export class TruncatePipe implements PipeTransform {
  transform(text: string, max = 10, tail = '...'): string {
    return text.length > max ? text.slice(0, max) + tail : text;
  }
}

@Component({
  selector: 'app-root',
  imports: [TruncatePipe],
  template: "<p>{{ title | truncate: 4 }}</p><p>{{ title | truncate: 3 : '~' }}</p><p>{{ 'Hi' | truncate }}</p>",
})
export class App {
  title = 'Release notes';
}`,
        correct: 'Rele... Rel~ Hi',
        wrong: ['Release no... Rel~ Hi', 'Rele... Rel... Hi', 'Rel... Re~ Hi...'],
        why: 'Each `:` value is the next `transform` parameter: `max` 4, then `max` 3 with `tail` `~`. With no arguments the defaults apply, and `Hi` is short enough to stay unchanged.',
      },
    ],
  ),
  ...renderFamily(
    'ng-pipes-purity',
    4,
    'A pure pipe runs again only when its input is a different value (a new reference for objects and arrays).',
    [
      {
        key: 'pure-mutation',
        code: `import { Component } from '@angular/core';
${PIPE}

@Pipe({ name: 'total' })
export class TotalPipe implements PipeTransform {
  transform(prices: number[]): number {
    return prices.reduce((a, b) => a + b, 0);
  }
}

@Component({
  selector: 'app-root',
  imports: [TotalPipe],
  template: '<button (click)="add()">Add</button><p>{{ prices | total }} ({{ prices.length }})</p>',
})
export class App {
  prices = [5, 10];
  add() { this.prices.push(20); }
}`,
        actions: [{ click: 'button' }],
        correct: 'Add 15 (3)',
        wrong: ['Add 35 (3)', 'Add 15 (2)', 'Add 35 (2)'],
        why: 'The click triggers change detection, so `prices.length` updates; but `push` keeps the same array reference, so the pure pipe returns its cached 15.',
      },
      {
        key: 'pure-new-array',
        code: `import { Component } from '@angular/core';
${PIPE}

@Pipe({ name: 'total' })
export class TotalPipe implements PipeTransform {
  transform(prices: number[]): number {
    return prices.reduce((a, b) => a + b, 0);
  }
}

@Component({
  selector: 'app-root',
  imports: [TotalPipe],
  template: '<button (click)="add()">Add</button><p>{{ prices | total }} ({{ prices.length }})</p>',
})
export class App {
  prices = [5, 10];
  add() { this.prices = [...this.prices, 20]; }
}`,
        actions: [{ click: 'button' }],
        correct: 'Add 35 (3)',
        wrong: ['Add 15 (3)', 'Add 15 (2)', 'Add 35 (2)'],
        why: 'Replacing the array gives the pipe a new reference, so the pure pipe runs again and sums all three prices.',
      },
      {
        key: 'impure',
        code: `import { Component } from '@angular/core';
${PIPE}

@Pipe({ name: 'total', pure: false })
export class TotalPipe implements PipeTransform {
  transform(prices: number[]): number {
    return prices.reduce((a, b) => a + b, 0);
  }
}

@Component({
  selector: 'app-root',
  imports: [TotalPipe],
  template: '<button (click)="add()">Add</button><p>{{ prices | total }} ({{ prices.length }})</p>',
})
export class App {
  prices = [5, 10];
  add() { this.prices.push(20); }
}`,
        actions: [{ click: 'button' }],
        correct: 'Add 35 (3)',
        wrong: ['Add 15 (3)', 'Add 15 (2)', 'Add 35 (2)'],
        why: 'With `pure: false` the pipe runs on every change detection pass, so it sees the mutated array. That costs a call per check, which is why pure pipes with immutable updates are preferred.',
      },
    ],
  ),
  ...ngCompilesFamily(
    'ng-pipes-compile',
    2,
    'Pipes must be in the component’s `imports`, only work in property and text bindings, and their arguments are type-checked.',
    [
      {
        key: 'not-imported',
        code: `import { Component } from '@angular/core';

@Component({
  selector: 'app-root',
  template: '<p>{{ name | uppercase }}</p>',
})
export class App {
  name = 'ada';
}`,
        compiles: false,
        why: 'Built-in pipes are not global: without `UpperCasePipe` (or `CommonModule`) in `imports`, the compiler reports that no pipe named `uppercase` was found.',
      },
      {
        key: 'in-event',
        code: `import { Component } from '@angular/core';
import { UpperCasePipe } from '@angular/common';

@Component({
  selector: 'app-root',
  imports: [UpperCasePipe],
  template: '<button (click)="save(name | uppercase)">Save</button>',
})
export class App {
  name = 'ada';
  save(value: string) { console.log(value); }
}`,
        compiles: false,
        why: 'Pipes are not allowed in event bindings (action expressions). Transform the value in the component method instead.',
      },
      {
        key: 'wrong-arg',
        code: `import { Component } from '@angular/core';
${PIPE}

@Pipe({ name: 'truncate' })
export class TruncatePipe implements PipeTransform {
  transform(text: string, max: number): string {
    return text.slice(0, max);
  }
}

@Component({
  selector: 'app-root',
  imports: [TruncatePipe],
  template: "<p>{{ title | truncate: '5' }}</p>",
})
export class App {
  title = 'Quarterly report';
}`,
        compiles: false,
        why: "With strict templates, pipe arguments are checked against `transform`'s parameters: `'5'` is a string, but `max` is a `number`.",
      },
    ],
  ),
  ...blankFamily(
    'ng-pipes-write',
    2,
    'A pipe is a class with the `@Pipe` decorator and a `transform` method.',
    [
      {
        key: 'interface',
        prompt: 'Complete the pipe so it formats a number of bytes as kilobytes.',
        template: `import { Pipe, {{blank:iface}} } from '@angular/core';

@Pipe({ name: 'kb' })
export class KbPipe implements {{blank:iface2}} {
  {{blank:method}}(bytes: number): string {
    return Math.round(bytes / 1024) + ' KB';
  }
}`,
        blanks: { iface: ['PipeTransform'], iface2: ['PipeTransform'], method: ['transform'] },
        why: '`PipeTransform` declares the `transform` method that Angular calls with the piped value and any arguments.',
      },
      {
        key: 'impure',
        prompt:
          'Complete the decorator so the pipe runs on every change detection pass, even when its input reference is unchanged.',
        template: `import { Pipe, PipeTransform } from '@angular/core';

@Pipe({ name: 'count', pure: {{blank:value}} })
export class CountPipe implements PipeTransform {
  transform(items: readonly unknown[]): number {
    return items.length;
  }
}`,
        blanks: { value: ['false'] },
        why: '`pure: false` makes the pipe impure: Angular calls it on every check. Prefer immutable updates (or a `computed` signal) and keep pipes pure where possible.',
      },
    ],
  ),
  ...scenarioFamily(
    'ng-pipes-design',
    4,
    'Think about how often the pipe runs, and what makes its input change.',
    [
      {
        key: 'filter-pipe',
        scenario:
          'A team wrote an impure `filterBy` pipe so that a 2,000-row table updates when rows are pushed into the array. Profiling shows the filter running hundreds of times while users scroll and type elsewhere on the page.',
        question: 'What is the better design?',
        correct:
          'Update the rows immutably and derive the filtered list with a `computed` signal (or a pure pipe), so filtering only reruns when its inputs change',
        wrong: [
          'Keep the impure pipe but add `track` to the `@for` loop, which also caches the pipe',
          'Mark the pipe `standalone: false` so Angular memoizes it per module',
          'Move the pipe into `CommonModule` so it is shared by every component',
        ],
        why: 'An impure pipe runs on every change detection pass. With immutable updates a pure pipe or a `computed` signal recalculates only when the list or filter changes.',
      },
      {
        key: 'date-timezone',
        scenario:
          "A report shows `{{ order.createdAt | date: 'short' }}`. Support in Berlin and New York see different times for the same order, and an end-to-end test that passed locally fails in CI.",
        question: 'What explains it, and what is the fix?',
        correct:
          "Without a time zone argument the pipe uses the browser’s local time zone; pass one (for example `'UTC'`) or set `DATE_PIPE_DEFAULT_OPTIONS`",
        wrong: [
          'The pipe uses the server’s time zone; set `LOCALE_ID` to the server locale',
          'The `short` format is ambiguous; use `mediumDate` and the time will match',
          'The pipe caches the first formatted value; make it impure',
        ],
        why: '`date` formats in local time unless a time zone is passed or a default is provided with `DATE_PIPE_DEFAULT_OPTIONS`. Locale controls the format, not the time zone.',
      },
      {
        key: 'async-twice',
        scenario:
          'A template shows `{{ (order$ | async)?.id }}` and `{{ (order$ | async)?.total }}`, where `order$` is an `HttpClient` request. The network panel shows two identical requests.',
        question: 'Why, and what is a good fix?',
        correct:
          'Each `async` pipe subscribes separately, triggering one request each; use `@if (order$ | async; as order)` once (or convert to a signal with `toSignal`)',
        wrong: [
          'The async pipe retries failed requests; add `retry(0)` to the observable',
          'Change detection runs twice in development mode; it will be one request in production',
          'The optional chaining operator re-evaluates the observable; use `!` instead',
        ],
        why: 'Cold observables like `HttpClient` requests run once per subscriber. Subscribing once and naming the value (or sharing the observable) avoids duplicate requests.',
      },
      {
        key: 'locale',
        scenario:
          "An app must show prices as `1.234,50 €` for German customers. The template has `{{ amount | currency: 'EUR' }}` and still shows `€1,234.50` on German browsers.",
        question: 'What is needed?',
        correct:
          'Register the German locale data (`registerLocaleData(localeDe)`) and provide `LOCALE_ID` as `de` (or pass `de` as the pipe’s last, locale argument)',
        wrong: [
          'Nothing; it switches once the browser cache is cleared, because the pipe reads the browser language',
          'Pass `de` as the second argument, which is the locale',
          "Set `DATE_PIPE_DEFAULT_OPTIONS` to `{ locale: 'de' }`",
        ],
        why: 'Angular’s pipes use `LOCALE_ID` (en-US by default), not the browser language, and every locale other than en-US needs its data registered. The currency pipe’s arguments are currency code, display, digits info, then locale.',
      },
    ],
  ),
  ...multiSelectFamily(
    'ng-pipes-facts',
    5,
    'Consider when Angular calls a pipe and what it is allowed to see.',
    [
      {
        key: 'purity',
        question: 'Which statements about pure pipes are true?',
        options: [
          'A pure pipe is called again only when an input value or argument changes (by `===`)',
          'Pushing into an array that is piped does not make a pure pipe run again',
          'Pipes are pure unless `pure: false` is set',
          'A pure pipe is called once per application and cached forever',
          'Pure pipes cannot take arguments',
        ],
        correct: [
          'A pure pipe is called again only when an input value or argument changes (by `===`)',
          'Pushing into an array that is piped does not make a pure pipe run again',
          'Pipes are pure unless `pure: false` is set',
        ],
        why: 'Pure is the default; Angular reuses the last result while the input and arguments are the same values. Mutations keep the reference, so they are not seen. The cache is per binding, and arguments are compared just like the input.',
      },
      {
        key: 'async',
        question: 'Which statements about the `async` pipe are true?',
        options: [
          'It unsubscribes automatically when the component is destroyed',
          'It returns `null` until the observable or promise produces a value',
          'It marks the view for check when a new value arrives',
          'It shares one subscription between all `async` pipes on the same observable',
          'It can only be used with `Promise`, not `Observable`',
        ],
        correct: [
          'It unsubscribes automatically when the component is destroyed',
          'It returns `null` until the observable or promise produces a value',
          'It marks the view for check when a new value arrives',
        ],
        why: '`async` manages the subscription for one binding, so two pipes on the same observable mean two subscriptions. It supports both observables and promises.',
      },
    ],
  ),
];

// ---------------------------------------------------------------- Directives

const STARS = `@Directive({
  selector: '[appStars]',
  host: { '[textContent]': "'*'.repeat(appStars())" },
})
export class Stars {
  appStars = input(0, { transform: numberAttribute });
}`;

export const directives: readonly QuestionSource[] = [
  ...renderFamily(
    'ng-directives-host-listener',
    2,
    'Every element that matches the selector gets its own directive instance with its own state.',
    [
      {
        key: 'toggle',
        code: `import { Component, Directive, signal } from '@angular/core';

@Directive({
  selector: '[appToggle]',
  exportAs: 'appToggle',
  host: { '(click)': 'on.set(!on())' },
})
export class Toggle {
  on = signal(false);
}

@Component({
  selector: 'app-root',
  imports: [Toggle],
  template: '<button appToggle #t="appToggle">{{ t.on() ? "On" : "Off" }}</button>',
})
export class App {}`,
        actions: [{ click: 'button', times: 3 }],
        correct: 'On',
        wrong: ['Off', 'On On On', 'Off On'],
        why: 'The host listener flips `on` on each click of the button the directive sits on: three clicks end at `true`. `exportAs` lets the template read the directive through `#t`.',
      },
      {
        key: 'two-instances',
        code: `import { Component, Directive, signal } from '@angular/core';

@Directive({
  selector: '[appCounter]',
  exportAs: 'counter',
  host: { '(click)': 'count.update((c) => c + 1)' },
})
export class Counter {
  count = signal(0);
}

@Component({
  selector: 'app-root',
  imports: [Counter],
  template: \`
    <button appCounter #a="counter">A {{ a.count() }}</button>
    <button appCounter #b="counter">B {{ b.count() }}</button>
  \`,
})
export class App {}`,
        actions: [{ click: 'button', times: 2 }],
        correct: 'A 2 B 0',
        wrong: ['A 2 B 2', 'A 1 B 1', 'A 0 B 2'],
        why: 'Each button gets its own `Counter` instance; only the first button was clicked, so only its count changed.',
      },
    ],
  ),
  ...renderFamily(
    'ng-directives-selector',
    2,
    'A directive is applied only where its CSS selector matches, and only if it is in the template’s `imports`.',
    [
      {
        key: 'attribute',
        code: `import { Component, Directive, input, numberAttribute } from '@angular/core';

${STARS}

@Component({
  selector: 'app-root',
  imports: [Stars],
  template: '<span appStars="3"></span> <span>none</span> <span appStars="1"></span>',
})
export class App {}`,
        correct: '*** none *',
        wrong: ['*** *** *', '3 none 1', '*** * none'],
        why: 'The attribute selector `[appStars]` matches the first and last spans; the attribute value is also the input with the same name, converted to a number.',
      },
      {
        key: 'element-qualified',
        code: `import { Component, Directive, input, numberAttribute } from '@angular/core';

@Directive({
  selector: 'span[appStars]',
  host: { '[textContent]': "'*'.repeat(appStars())" },
})
export class Stars {
  appStars = input(0, { transform: numberAttribute });
}

@Component({
  selector: 'app-root',
  imports: [Stars],
  template: '<span appStars="2"></span><b appStars="2">b</b><span appStars="1"></span>',
})
export class App {}`,
        correct: '** b *',
        wrong: ['** ** *', '** b', 'b'],
        why: '`span[appStars]` matches only `<span>` elements with the attribute, so the `<b>` keeps its own text and the directive is not created there.',
      },
    ],
  ),
  ...renderFamily(
    'ng-directives-inputs',
    3,
    'Directive inputs are bound like component inputs; an input named like the selector receives the attribute value.',
    [
      {
        key: 'bound',
        code: `import { Component, Directive, input, numberAttribute, signal } from '@angular/core';

${STARS}

@Component({
  selector: 'app-root',
  imports: [Stars],
  template: '<button (click)="rating.set(rating() + 1)">+</button><span [appStars]="rating()"></span>',
})
export class App {
  rating = signal(1);
}`,
        actions: [{ click: 'button', times: 2 }],
        correct: '+ ***',
        wrong: ['+ *', '+ 3', '+ **'],
        why: 'The property binding passes `rating()` into the directive input; when it changes, the host binding updates the span to three stars.',
      },
      {
        key: 'second-input',
        code: `import { Component, Directive, input } from '@angular/core';

@Directive({
  selector: '[appBadge]',
  host: { '[textContent]': 'appBadge() + suffix()' },
})
export class Badge {
  appBadge = input('');
  suffix = input('!');
}

@Component({
  selector: 'app-root',
  imports: [Badge],
  template: '<b appBadge="New"></b> <b appBadge="Sale" suffix="%"></b>',
})
export class App {}`,
        correct: 'New! Sale%',
        wrong: ['New Sale', 'New! Sale!', 'New% Sale%'],
        why: 'Static attributes set string inputs; the first badge keeps the default suffix `!`, the second overrides it with `%`.',
      },
    ],
  ),
  ...ngCompilesFamily(
    'ng-directives-compile',
    3,
    'Static attributes never fail to compile; bindings and template references need the directive to match.',
    [
      {
        key: 'binding-not-imported',
        code: `import { Component, Directive, input } from '@angular/core';

@Directive({ selector: '[appTooltip]' })
export class Tooltip {
  appTooltip = input('');
}

@Component({
  selector: 'app-root',
  template: '<button [appTooltip]="hint">Help</button>',
})
export class App {
  hint = 'Opens the guide';
}`,
        compiles: false,
        why: '`Tooltip` is not in `imports`, so nothing on `<button>` has an `appTooltip` input, and binding to an unknown property is an error.',
      },
      {
        key: 'attribute-not-imported',
        code: `import { Component, Directive, input } from '@angular/core';

@Directive({ selector: '[appTooltip]' })
export class Tooltip {
  appTooltip = input('');
}

@Component({
  selector: 'app-root',
  template: '<button appTooltip="Opens the guide">Help</button>',
})
export class App {}`,
        compiles: true,
        why: 'It compiles, but the directive silently does nothing: a plain attribute is valid HTML, and without `Tooltip` in `imports` it is just an attribute. A common "my directive does not work" bug.',
      },
      {
        key: 'no-export-as',
        code: `import { Component, Directive, signal } from '@angular/core';

@Directive({ selector: '[appToggle]', host: { '(click)': 'on.set(!on())' } })
export class Toggle {
  on = signal(false);
}

@Component({
  selector: 'app-root',
  imports: [Toggle],
  template: '<button appToggle #t="appToggle">{{ t.on() }}</button>',
})
export class App {}`,
        compiles: false,
        why: '`#t="appToggle"` looks for a directive with `exportAs: \'appToggle\'`; `Toggle` does not declare one, so the reference cannot be resolved.',
      },
    ],
  ),
  ...blankFamily(
    'ng-directives-write',
    2,
    'Get the host element with `inject(ElementRef)`, change it through `Renderer2`, and react to events with `host` listeners.',
    [
      {
        key: 'element-ref',
        prompt: 'Complete the directive so it can access its host element.',
        template: `import { Directive, ElementRef, inject } from '@angular/core';

@Directive({ selector: '[appAutofocus]' })
export class Autofocus {
  private el = inject({{blank:token}}<HTMLInputElement>);

  ngAfterViewInit() {
    this.el.nativeElement.focus();
  }
}`,
        blanks: { token: ['ElementRef'] },
        why: '`inject(ElementRef)` gives the directive a wrapper around its host element; `nativeElement` is the DOM element itself.',
      },
      {
        key: 'renderer',
        prompt:
          'Complete the directive so it sets the host’s background color through the renderer.',
        template: `import { Directive, ElementRef, inject, Renderer2 } from '@angular/core';

@Directive({ selector: '[appHighlight]' })
export class Highlight {
  private el = inject(ElementRef);
  private renderer = inject(Renderer2);

  constructor() {
    this.renderer.{{blank:method}}(this.el.nativeElement, 'background-color', 'yellow');
  }
}`,
        blanks: { method: ['setStyle'] },
        why: '`Renderer2.setStyle(element, style, value)` changes a style without touching the DOM API directly, which keeps the directive safe for server-side rendering.',
      },
      {
        key: 'host-listener',
        prompt:
          'Complete the `host` map so `onEnter()` runs when the pointer enters the host element.',
        template: `import { Directive, signal } from '@angular/core';

@Directive({
  selector: '[appHover]',
  host: { '{{blank:event}}': 'onEnter()', '[class.hovered]': 'hovered()' },
})
export class Hover {
  hovered = signal(false);
  onEnter() { this.hovered.set(true); }
}`,
        blanks: { event: ['(mouseenter)'] },
        why: 'In `host`, keys in parentheses are event listeners and keys in brackets are property, class, style or attribute bindings.',
      },
    ],
  ),
  ...renderFamily(
    'ng-directives-host-directives',
    4,
    '`hostDirectives` applies a directive to the component’s host element automatically; the component can inject it.',
    [
      {
        key: 'inject-host-directive',
        code: `import { Component, Directive, inject, signal } from '@angular/core';

@Directive({ host: { '(click)': 'count.update((c) => c + 1)' } })
export class ClickCount {
  count = signal(0);
}

@Component({
  selector: 'app-like',
  hostDirectives: [ClickCount],
  template: 'Likes: {{ clicks.count() }}',
})
export class Like {
  clicks = inject(ClickCount);
}

@Component({
  selector: 'app-root',
  imports: [Like],
  template: '<app-like /> <app-like />',
})
export class App {}`,
        actions: [{ click: 'app-like', times: 2 }],
        correct: 'Likes: 2 Likes: 0',
        wrong: ['Likes: 2 Likes: 2', 'Likes: 0 Likes: 0', 'Likes: 1 Likes: 1'],
        why: 'Each `<app-like>` gets its own `ClickCount` through `hostDirectives`, and the component injects that instance. Only the first one was clicked.',
      },
      {
        key: 'exposed-input',
        code: `import { Component, Directive, input } from '@angular/core';

@Directive({ host: { '[attr.title]': 'tip()' } })
export class Tip {
  tip = input('');
}

@Component({
  selector: 'app-icon',
  hostDirectives: [{ directive: Tip, inputs: ['tip: hint'] }],
  template: '{{ label() }}',
})
export class Icon {
  label = input('?');
}

@Component({
  selector: 'app-root',
  imports: [Icon],
  template: '<app-icon label="i" hint="Info" />',
})
export class App {}`,
        correct: 'i',
        wrong: ['Info', 'i Info', '?'],
        why: 'The host directive’s `tip` input is exposed under the alias `hint`, and it sets the `title` attribute, which is not text. The component itself renders its `label`, `i`.',
      },
    ],
  ),
  ...ngCompilesFamily(
    'ng-directives-host-directives-api',
    4,
    'Inputs and outputs of a host directive are private unless the component lists them.',
    [
      {
        key: 'not-exposed',
        code: `import { Component, Directive, input } from '@angular/core';

@Directive({ host: { '[style.color]': 'color()' } })
export class Tint {
  color = input('black');
}

@Component({ selector: 'app-tag', hostDirectives: [Tint], template: '<ng-content />' })
export class Tag {}

@Component({
  selector: 'app-root',
  imports: [Tag],
  template: '<app-tag [color]="\\'red\\'">Hot</app-tag>',
})
export class App {}`,
        compiles: false,
        why: "Host directive inputs are not public by default; `Tag` must expose them with `hostDirectives: [{ directive: Tint, inputs: ['color'] }]`.",
      },
      {
        key: 'exposed',
        code: `import { Component, Directive, input } from '@angular/core';

@Directive({ host: { '[style.color]': 'color()' } })
export class Tint {
  color = input('black');
}

@Component({
  selector: 'app-tag',
  hostDirectives: [{ directive: Tint, inputs: ['color'] }],
  template: '<ng-content />',
})
export class Tag {}

@Component({
  selector: 'app-root',
  imports: [Tag],
  template: '<app-tag [color]="\\'red\\'">Hot</app-tag>',
})
export class App {}`,
        compiles: true,
        why: 'Listing `color` in the host directive’s `inputs` makes it part of `app-tag`’s public API, so the binding is valid.',
      },
    ],
  ),
  ...logsFamily(
    'ng-directives-host-directives-order',
    5,
    'Host directives are created before the component (or directive) that declares them.',
    [
      {
        key: 'constructor-order',
        code: `import { Component, Directive } from '@angular/core';

@Directive()
export class Analytics {
  constructor() { console.log('analytics'); }
}

@Directive()
export class Ripple {
  constructor() { console.log('ripple'); }
}

@Component({
  selector: 'app-cta',
  hostDirectives: [Ripple, Analytics],
  template: 'Buy',
})
export class Cta {
  constructor() { console.log('cta'); }
}`,
        component: 'Cta',
        correct: 'ripple, analytics, cta',
        wrong: ['cta, ripple, analytics', 'analytics, ripple, cta', 'cta'],
        why: 'Angular instantiates host directives in the order listed, before the host component, so the component can inject them.',
      },
      {
        key: 'nested',
        code: `import { Component, Directive } from '@angular/core';

@Directive()
export class Focusable {
  constructor() { console.log('focusable'); }
}

@Directive({ hostDirectives: [Focusable] })
export class MenuItem {
  constructor() { console.log('menu-item'); }
}

@Component({
  selector: 'app-option',
  hostDirectives: [MenuItem],
  template: 'Option',
})
export class Option {
  constructor() { console.log('option'); }
}`,
        component: 'Option',
        correct: 'focusable, menu-item, option',
        wrong: [
          'option, menu-item, focusable',
          'menu-item, focusable, option',
          'menu-item, option',
        ],
        why: 'Host directives can have host directives of their own. Angular applies them depth first, so the innermost (`Focusable`) is created first and the component last.',
      },
    ],
  ),
  ...renderFamily(
    'ng-directives-structural',
    4,
    'A structural directive receives a `TemplateRef` and decides how many embedded views to create in its `ViewContainerRef`.',
    [
      {
        key: 'repeat',
        code: `import { Component, Directive, effect, inject, input, TemplateRef, ViewContainerRef } from '@angular/core';

@Directive({ selector: '[appRepeat]' })
export class Repeat {
  appRepeat = input(0);
  private tpl = inject(TemplateRef);
  private vcr = inject(ViewContainerRef);
  constructor() {
    effect(() => {
      this.vcr.clear();
      for (let i = 0; i < this.appRepeat(); i++) this.vcr.createEmbeddedView(this.tpl, { $implicit: i });
    });
  }
}

@Component({
  selector: 'app-root',
  imports: [Repeat],
  template: '<span *appRepeat="3; let n">{{ n }}</span>',
})
export class App {}`,
        correct: '0 1 2',
        wrong: ['3 3 3', '1 2 3', '0'],
        why: '`*appRepeat="3; let n"` becomes an `<ng-template>` with the `appRepeat` input set to 3; each view gets `$implicit` as its context, which `let n` reads.',
      },
      {
        key: 'unless',
        code: `import { Component, Directive, effect, inject, input, signal, TemplateRef, ViewContainerRef } from '@angular/core';

@Directive({ selector: '[appUnless]' })
export class Unless {
  appUnless = input(false);
  private tpl = inject(TemplateRef);
  private vcr = inject(ViewContainerRef);
  constructor() {
    effect(() => {
      this.vcr.clear();
      if (!this.appUnless()) this.vcr.createEmbeddedView(this.tpl);
    });
  }
}

@Component({
  selector: 'app-root',
  imports: [Unless],
  template: '<button (click)="paid.set(true)">Pay</button><p *appUnless="paid()">Payment due</p>',
})
export class App {
  paid = signal(false);
}`,
        actions: [{ click: 'button' }],
        correct: 'Pay',
        wrong: ['Pay Payment due', 'Payment due', 'Pay Payment due Payment due'],
        why: 'After the click `appUnless` is true, so the effect clears the view container and creates no view.',
      },
    ],
  ),
  ...renderFamily(
    'ng-directives-legacy-ngif',
    3,
    '`*ngIf` and `*ngFor` are deprecated (since Angular 20) but still supported; they desugar to `<ng-template>`.',
    [
      {
        key: 'ngif-else',
        code: `import { Component } from '@angular/core';
import { NgIf } from '@angular/common';

@Component({
  selector: 'app-root',
  imports: [NgIf],
  template: \`
    <p *ngIf="items.length; else empty">{{ items.length }} items</p>
    <ng-template #empty><p>Cart is empty</p></ng-template>
  \`,
})
export class App {
  items: string[] = [];
}`,
        correct: 'Cart is empty',
        wrong: ['0 items', '0 items Cart is empty', ''],
        why: 'The length 0 is falsy, so `NgIf` renders the template referenced by `else`. The block form is `@if (items.length) { … } @else { … }`.',
      },
      {
        key: 'ngfor-index',
        code: `import { Component } from '@angular/core';
import { NgFor } from '@angular/common';

@Component({
  selector: 'app-root',
  imports: [NgFor],
  template: '<li *ngFor="let s of sizes; let i = index; let last = last">{{ i }}{{ s }}{{ last ? "." : "," }}</li>',
})
export class App {
  sizes = ['S', 'M', 'L'];
}`,
        correct: '0S, 1M, 2L.',
        wrong: ['1S, 2M, 3L.', '0S, 1M, 2L,', 'S M L'],
        why: 'In `*ngFor` the context variables are `index`, `last` and so on (without `$`), bound with `let`; the block equivalent uses `$index` and `$last`.',
      },
    ],
  ),
  ...throwsFamily(
    'ng-directives-inject-parent',
    4,
    'A directive can inject the component or directive on its own element or an ancestor, and fails when there is none.',
    [
      {
        key: 'missing-parent',
        code: `import { Component, Directive, inject } from '@angular/core';

@Directive({ selector: '[appTabsGroup]' })
export class TabsGroup {}

@Directive({ selector: '[appTab]' })
export class Tab {
  group = inject(TabsGroup);
}

@Component({
  selector: 'app-root',
  imports: [TabsGroup, Tab],
  template: '<button appTab>One</button>',
})
export class App {}`,
        component: 'App',
        error: 'NG0201',
        correct:
          'It fails with `NG0201`: no provider for `TabsGroup`, because no element above the button has `appTabsGroup`',
        wrong: [
          '`group` is `undefined` and the button renders normally',
          'Angular creates a new `TabsGroup` for the tab automatically',
          'It fails to compile because `Tab` injects a directive',
        ],
        why: 'Directives are looked up in the element injector tree: the button and its ancestors. Wrap the tabs in `<div appTabsGroup>`, or use `inject(TabsGroup, { optional: true })` if the parent is optional.',
      },
      {
        key: 'sibling',
        code: `import { Component, Directive, inject } from '@angular/core';

@Directive({ selector: '[appForm]' })
export class FormGroupDir {}

@Directive({ selector: '[appField]' })
export class Field {
  form = inject(FormGroupDir);
}

@Component({
  selector: 'app-root',
  imports: [FormGroupDir, Field],
  template: '<form appForm></form><input appField />',
})
export class App {}`,
        component: 'App',
        error: 'NG0201',
        correct:
          'It fails with `NG0201`: the `<form>` is a sibling, not an ancestor, so the input’s injector cannot see `FormGroupDir`',
        wrong: [
          'It works: directives in the same template share one injector',
          'It works, and `form` is the nearest `FormGroupDir` in the template',
          '`form` is `null` because the form is created after the input',
        ],
        why: 'Element injectors follow the DOM nesting of the template. The input must be inside `<form appForm>` for `inject(FormGroupDir)` to find it.',
      },
    ],
  ),
  ...scenarioFamily(
    'ng-directives-design',
    3,
    'Choose the tool that touches the DOM the least and fits the job.',
    [
      {
        key: 'renderer-ssr',
        scenario:
          "A highlight directive does `document.querySelector('.selected').style.background = 'yellow'`. It breaks under server-side rendering and sometimes highlights an element in another component.",
        question: 'What is the recommended approach?',
        correct:
          "Bind on the host instead: `host: { '[style.background]': 'color()' }` (or use `inject(ElementRef)` with `Renderer2`), so it only affects its own element",
        wrong: [
          'Keep `document` but wrap the code in `setTimeout` so the DOM is ready',
          'Use `@ViewChild` on the directive to find the element by class name',
          'Move the code into a pipe, which runs on the server safely',
        ],
        why: 'Host bindings let Angular update the directive’s own element in any environment; querying the global `document` reaches outside the component and is not available on the server.',
      },
      {
        key: 'decorators',
        scenario:
          "Older code uses `@HostListener('click')` and `@HostBinding('class.active')` in a directive. A new team guideline asks for the modern style.",
        question: 'What is the recommended form in Angular 22?',
        correct:
          "The `host` metadata object: `host: { '(click)': 'toggle()', '[class.active]': 'active()' }`",
        wrong: [
          'An `effect` that calls `addEventListener` on `document`',
          'Wrapping the host element in a component that handles clicks',
          '`@Input() click` and `@Output() active` properties',
        ],
        why: 'Both styles are supported, but Angular recommends the `host` object: bindings live in metadata, are type-checked, and work with signals. `@HostListener` / `@HostBinding` remain for compatibility.',
      },
    ],
  ),
  ...multiSelectFamily(
    'ng-directives-facts',
    5,
    'Compare directives with components, and attribute with structural directives.',
    [
      {
        key: 'directives',
        question: 'Which statements about directives in Angular 22 are true?',
        options: [
          'A directive has no template of its own',
          'One element can have several attribute directives, but only one component',
          'Directive inputs can be set from static attributes as well as bindings',
          'A structural directive can be applied with `*` to the same element as another `*` directive',
          'A directive must be declared in an `NgModule` before it can be used',
        ],
        correct: [
          'A directive has no template of its own',
          'One element can have several attribute directives, but only one component',
          'Directive inputs can be set from static attributes as well as bindings',
        ],
        why: 'Directives add behavior to an element (and are standalone by default); a host element can match many directives but one component. Only one `*` directive is allowed per element, so nest an `<ng-container>` for a second one.',
      },
      {
        key: 'host-object',
        question: 'Which entries are valid keys in a directive’s `host` object?',
        options: [
          "`'(click)'`",
          "`'[class.active]'`",
          "`'[attr.aria-pressed]'`",
          "`'role'`",
          "`'(window:resize)'`",
          "`'*ngIf'`",
        ],
        correct: [
          "`'(click)'`",
          "`'[class.active]'`",
          "`'[attr.aria-pressed]'`",
          "`'role'`",
          "`'(window:resize)'`",
        ],
        why: 'The `host` object accepts event listeners (including global targets like `window:`), property, class, style and attribute bindings, and static attributes; structural directives cannot be applied to a host.',
      },
    ],
  ),
  ...choiceFamilyFor(
    'ng-directives-basics',
    1,
    'Attribute directives change how an existing element looks or behaves.',
    [
      {
        key: 'what',
        question: 'What is the main difference between an attribute directive and a component?',
        correct:
          'A directive adds behavior to an existing element; a component also renders its own template',
        wrong: [
          'A directive can only be used inside `@for` blocks',
          'A component cannot have inputs, a directive can',
          'A directive runs only once, a component on every change',
        ],
        why: 'Components are directives with a template. An attribute directive such as a tooltip or highlight works with the element it is placed on.',
      },
      {
        key: 'selector-style',
        question:
          'Which selector is the usual choice for a custom attribute directive used as `<p appHighlight>`?',
        correct: "`selector: '[appHighlight]'`",
        wrong: [
          "`selector: 'appHighlight'`",
          "`selector: '#appHighlight'`",
          "`selector: 'app-highlight'`",
        ],
        why: 'Square brackets are the CSS attribute selector; a bare name matches an element tag, and `#` matches an id.',
      },
    ],
  ),
];
