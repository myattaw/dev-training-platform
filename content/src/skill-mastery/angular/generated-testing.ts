import type { QuestionSource } from '@pracstack/content-model';
import { generatedOutputs, type Rng } from '../generated';

/**
 * Generated versions of the Angular testing output questions (see
 * ../generated.ts). Every program runs with the real TestBed (zoneless, in a
 * DOM), like the hand-written questions in ./testing.ts. `render` simulates
 * what the test does step by step (when the DOM is refreshed, which provider
 * wins, which requests are pending, when an effect runs), and the build fails
 * if Angular disagrees, so the step-by-step explanations are checked too.
 */

const TESTING = "import { TestBed } from '@angular/core/testing';";
const RUNNER =
  "import { BrowserTestingModule, platformBrowserTesting } from '@angular/platform-browser/testing';";
const SETUP = `// Test-runner setup (an Angular CLI project does this for you):
try { TestBed.initTestEnvironment(BrowserTestingModule, platformBrowserTesting()); } catch {}
TestBed.resetTestingModule();`;

const json = (value: unknown): string => JSON.stringify(value);
const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);
const steps = (notes: readonly string[]): string => cap(notes.join('; '));

/** Does `kind` occur twice in a row? (Two resets, matches or logs in a row add nothing.) */
const twice = (ops: readonly { kind: string }[], kind: string): boolean =>
  ops.some((o, i) => i > 0 && o.kind === kind && ops[i - 1]!.kind === kind);

/** Re-ids the versions of a second (third, ...) template of the same family. */
const tag = (letter: string) => (questions: QuestionSource[]) =>
  questions.map((q) => ({ ...q, id: q.id.replace('-gen-', `-gen-${letter}`) }));

// ================================================================ components

// ---------------------------------------------------------------- timing

type TimingOp =
  | { kind: 'click' }
  | { kind: 'set'; value: number }
  | { kind: 'detect' }
  | { kind: 'stable' }
  | { kind: 'log' };

function timingScript(r: Rng): TimingOp[] {
  const ops: TimingOp[] = [];
  const rounds = r.int(2, 3);
  for (let i = 0; i < rounds; i++) {
    const changes = r.int(1, 2);
    for (let c = 0; c < changes; c++)
      ops.push(r.chance(0.55) ? { kind: 'click' } : { kind: 'set', value: r.int(2, 12) });
    if (r.chance(0.6)) ops.push({ kind: 'log' });
    ops.push(r.chance(0.5) ? { kind: 'detect' } : { kind: 'stable' });
    ops.push({ kind: 'log' });
  }
  return ops;
}

// ---------------------------------------------------------------- OnPush fixture

type PushOp = { kind: 'title'; value: string } | { kind: 'count'; value: number };

const TITLES = ['Draft', 'Final', 'Review', 'Done', 'Ready', 'Sent'] as const;

// ---------------------------------------------------------------- overrides

interface OverrideSet {
  readonly swap: boolean;
  readonly chartTemplate?: string;
  readonly legendTemplate?: string;
  readonly heading?: string;
}

// ---------------------------------------------------------------- defer

type DeferState = 'Loading' | 'Complete' | 'Error';

export const testingComponentsGenerated: readonly QuestionSource[] = [
  // ---------------------------------------------------------------- when the DOM updates
  ...generatedOutputs({
    family: 'ng-testing-components-timing',
    difficulty: 3,
    language: 'typescript',
    hints: [
      'In a zoneless test, DOM updates after a change are scheduled, not immediate.',
      '`detectChanges()` renders now; `await whenStable()` waits for the scheduled render.',
    ],
    count: 7,
    exclude: ['0\n1', '[]\n[0]', '0\n5'],
    params: (r) => ({
      start: r.int(0, 3),
      step: r.int(1, 3),
      before: r.chance(0.3),
      ops: timingScript(r),
    }),
    render: ({ start, step, before, ops }) => {
      let value = start;
      let shown = '';
      const lines: string[] = [];
      const notes: string[] = [];
      let stale = false;
      const log = () => {
        lines.push(`[${shown}]`);
        if (shown !== String(value)) stale = true;
        notes.push(`the paragraph shows \`[${shown}]\``);
      };
      if (before) {
        lines.push('[]');
        notes.push('before the first `detectChanges()` the paragraph is empty: `[]`');
      }
      shown = String(value);
      notes.push(`\`detectChanges()\` renders ${value}`);
      for (const op of ops) {
        if (op.kind === 'click') {
          value += step;
          notes.push(`the click sets the signal to ${value}, but the DOM waits`);
        } else if (op.kind === 'set') {
          if (op.value === value) notes.push(`\`set(${op.value})\` writes the same value`);
          else notes.push(`\`set(${op.value})\` changes the signal, not the DOM`);
          value = op.value;
        } else if (op.kind === 'detect') {
          shown = String(value);
          notes.push(`\`detectChanges()\` renders ${value}`);
        } else if (op.kind === 'stable') {
          shown = String(value);
          notes.push(`\`await whenStable()\` lets the scheduled render show ${value}`);
        } else log();
      }
      const code = ops.map((op) =>
        op.kind === 'click'
          ? 'button.click();'
          : op.kind === 'set'
            ? `fixture.componentInstance.count.set(${op.value});`
            : op.kind === 'detect'
              ? 'fixture.detectChanges();'
              : op.kind === 'stable'
                ? 'await fixture.whenStable();'
                : "console.log('[' + p.textContent + ']');",
      );
      return {
        interesting: stale,
        code: `import { Component, signal } from '@angular/core';
${TESTING}
${RUNNER}

@Component({
  selector: 'app-counter',
  template: '<button (click)="add()">+</button><p>{{ count() }}</p>',
})
export class Counter {
  readonly count = signal(${start});
  add() {
    this.count.update((c) => c + ${step});
  }
}

${SETUP}

const fixture = TestBed.createComponent(Counter);
const p = fixture.nativeElement.querySelector('p');
const button = fixture.nativeElement.querySelector('button');
${before ? "console.log('[' + p.textContent + ']');\n" : ''}fixture.detectChanges();
${code.join('\n')}`,
        output: lines.join('\n'),
        why: `A click or a \`set\` changes the signal at once, but the paragraph only changes when the view is rendered: by \`detectChanges()\`, or by the scheduled render that \`await whenStable()\` waits for. Step by step: ${steps(notes)}.`,
      };
    },
  }),

  // ---------------------------------------------------------------- OnPush and plain fields
  ...generatedOutputs({
    family: 'ng-testing-components-onpush-fixture',
    difficulty: 4,
    language: 'typescript',
    hints: [
      'Components are `OnPush` by default in Angular 22.',
      'A changed signal read by the template marks the view for refresh; assigning a plain field does not.',
    ],
    count: 7,
    exclude: ['Draft', 'Final'],
    params: (r) => {
      const rounds: PushOp[][] = [];
      const n = r.int(2, 3);
      for (let i = 0; i < n; i++) {
        const round: PushOp[] = [];
        const size = r.int(1, 2);
        for (let j = 0; j < size; j++)
          round.push(
            r.chance(0.5)
              ? { kind: 'title', value: r.pick(TITLES) }
              : { kind: 'count', value: r.int(0, 3) },
          );
        rounds.push(round);
      }
      return { title: r.pick(TITLES), rounds };
    },
    render: ({ title: startTitle, rounds }) => {
      let title: string = startTitle;
      let count = 0;
      let dirty = false;
      let shown = `${title} (${count})`;
      let staleTitle = false;
      let fieldViaSignal = false;
      let titleChanged = false;
      const lines: string[] = [];
      const notes: string[] = [];
      const code: string[] = [];
      for (const round of rounds) {
        for (const op of round) {
          if (op.kind === 'title') {
            code.push(`fixture.componentInstance.title = '${op.value}';`);
            if (op.value !== title) titleChanged = true;
            title = op.value;
            notes.push(`\`title = '${op.value}'\` does not mark the view`);
          } else {
            code.push(`fixture.componentInstance.count.set(${op.value});`);
            if (op.value === count) notes.push(`\`count.set(${op.value})\` is no change`);
            else {
              dirty = true;
              notes.push(`\`count.set(${op.value})\` marks the view for refresh`);
            }
            count = op.value;
          }
        }
        code.push('fixture.detectChanges();', 'console.log(fixture.nativeElement.textContent);');
        const current = `${title} (${count})`;
        if (dirty) {
          if (titleChanged) fieldViaSignal = true;
          shown = current;
          notes.push(`\`detectChanges()\` refreshes the whole template: \`${shown}\``);
        } else {
          if (current !== shown) staleTitle = true;
          notes.push(`\`detectChanges()\` skips the view: still \`${shown}\``);
        }
        dirty = false;
        titleChanged = false;
        lines.push(shown);
      }
      return {
        interesting: staleTitle && fieldViaSignal,
        code: `import { Component, signal } from '@angular/core';
${TESTING}
${RUNNER}

@Component({ selector: 'app-title', template: '<h1>{{ title }} ({{ count() }})</h1>' })
export class Title {
  title = '${startTitle}';
  readonly count = signal(0);
}

${SETUP}

const fixture = TestBed.createComponent(Title);
fixture.detectChanges();
${code.join('\n')}`,
        output: lines.join('\n'),
        why: `The component is \`OnPush\`: \`detectChanges()\` refreshes it only when it was marked, and a plain field assignment marks nothing. A changed \`count\` signal does, and then the whole template is evaluated again, so a new \`title\` shows up too. Step by step: ${steps(notes)}.`,
      };
    },
  }),

  // ---------------------------------------------------------------- outputs: index vs value
  ...tag('i')(
    generatedOutputs({
      family: 'ng-testing-components-outputs',
      difficulty: 3,
      language: 'typescript',
      hints: [
        'An `output()` can be subscribed to from the test, like a parent listening to it.',
        '`querySelectorAll` returns the buttons in template order, starting at index 0.',
      ],
      count: 5,
      exclude: ['3 1', '1'],
      params: (r) => {
        const values = r.sample([5, 10, 15, 20, 25, 50, 100], r.int(3, 4)).sort((a, b) => a - b);
        const clicks = Array.from({ length: r.int(2, 4) }, () => r.int(0, values.length - 1));
        return { values, clicks };
      },
      render: ({ values, clicks }) => {
        const emitted = clicks.map((i) => values[i]!);
        return {
          interesting: clicks.some((i) => values[i] !== i + 1),
          code: `import { Component, output } from '@angular/core';
${TESTING}
${RUNNER}

@Component({
  selector: 'app-tip',
  template: '@for (n of [${values.join(', ')}]; track n) { <button (click)="pick.emit(n)">{{ n }}%</button> }',
})
export class Tip {
  readonly pick = output<number>();
}

${SETUP}

const fixture = TestBed.createComponent(Tip);
const emitted: number[] = [];
fixture.componentInstance.pick.subscribe((n) => emitted.push(n));
fixture.detectChanges();
const buttons = fixture.nativeElement.querySelectorAll('button');
${clicks.map((i) => `buttons[${i}].click();`).join('\n')}
console.log(emitted.join(' '));`,
          output: emitted.join(' '),
          why: `The buttons are in template order, so \`buttons[i]\` is the button for the value at index i: ${clicks.map((i) => `\`buttons[${i}]\` emits ${values[i]}`).join(', ')}. \`emit\` is synchronous, so the values are collected in click order right away.`,
        };
      },
    }),
  ),

  // ---------------------------------------------------------------- outputs: guarded emit
  ...tag('g')(
    generatedOutputs({
      family: 'ng-testing-components-outputs',
      difficulty: 3,
      language: 'typescript',
      hints: [
        'An `output()` can be subscribed to from the test, like a parent listening to it.',
        'The guard trims the name, but what is emitted is the name as it is.',
      ],
      count: 6,
      exclude: ['3 1', '1'],
      params: (r) => {
        const names = ['', '  ', 'Ada', ' Bo ', 'Lin', 'Grace ', ' '];
        const ops: ({ kind: 'set'; value: string } | { kind: 'click' })[] = [];
        const n = r.int(3, 5);
        for (let i = 0; i < n; i++)
          ops.push(r.chance(0.5) ? { kind: 'click' } : { kind: 'set', value: r.pick(names) });
        if (ops[ops.length - 1]!.kind !== 'click') ops.push({ kind: 'click' });
        return { ops };
      },
      render: ({ ops }) => {
        let name = '';
        const emitted: string[] = [];
        const notes: string[] = [];
        let blocked = false;
        let padded = false;
        for (const op of ops) {
          if (op.kind === 'set') {
            name = op.value;
            continue;
          }
          if (name.trim()) {
            emitted.push(name);
            if (name !== name.trim()) padded = true;
            notes.push(`a click with ${json(name)} emits it`);
          } else {
            blocked = true;
            notes.push(`a click with ${json(name)} emits nothing`);
          }
        }
        return {
          interesting: blocked && emitted.length > 0 && (padded || emitted.length >= 2),
          code: `import { Component, output, signal } from '@angular/core';
${TESTING}
${RUNNER}

@Component({
  selector: 'app-name-form',
  template: '<button (click)="submit()">Save</button>',
})
export class NameForm {
  readonly name = signal('');
  readonly saved = output<string>();
  submit() {
    if (this.name().trim()) this.saved.emit(this.name());
  }
}

${SETUP}

const fixture = TestBed.createComponent(NameForm);
const emitted: string[] = [];
fixture.componentInstance.saved.subscribe((n) => emitted.push(n));
fixture.detectChanges();
const button = fixture.nativeElement.querySelector('button');
${ops.map((op) => (op.kind === 'click' ? 'button.click();' : `fixture.componentInstance.name.set('${op.value}');`)).join('\n')}
console.log(JSON.stringify(emitted));`,
          output: json(emitted),
          why: `\`submit\` emits only when the trimmed name is not empty, and then emits the untrimmed name, spaces included. ${steps(notes)}.`,
        };
      },
    }),
  ),

  // ---------------------------------------------------------------- overrides
  ...generatedOutputs({
    family: 'ng-testing-components-overrides',
    difficulty: 5,
    language: 'typescript',
    hints: [
      '`TestBed.overrideComponent` changes a component’s metadata for this test only.',
      'An override of a component that is no longer used changes nothing.',
    ],
    count: 6,
    exclude: ['fake chart', 'fake 3'],
    params: (r): OverrideSet | undefined => {
      const set: OverrideSet = {
        swap: r.chance(0.6),
        ...(r.chance(0.55)
          ? { chartTemplate: r.pick(['stub chart', 'no chart', 'chart off']) }
          : {}),
        ...(r.chance(0.5) ? { legendTemplate: r.pick(['no legend', 'stub legend']) } : {}),
        ...(r.chance(0.4) ? { heading: r.pick(['Test', 'Revenue', 'Q3']) } : {}),
      };
      const used = [set.swap, set.chartTemplate, set.legendTemplate, set.heading].filter(Boolean);
      return used.length >= 2 ? set : undefined;
    },
    render: (set) => {
      const heading = set.heading ?? 'Sales';
      const chart = set.swap ? 'fake chart' : (set.chartTemplate ?? 'real chart');
      const legend = set.legendTemplate ?? 'legend';
      const overrides: string[] = [];
      const notes: string[] = [];
      if (set.heading) {
        overrides.push(
          `TestBed.overrideTemplate(Dashboard, '<h1>${set.heading}</h1><app-chart /><app-legend />');`,
        );
        notes.push(`\`overrideTemplate(Dashboard, …)\` replaces the heading with ${set.heading}`);
      }
      if (set.swap) {
        overrides.push(`TestBed.overrideComponent(Dashboard, {
  remove: { imports: [Chart] },
  add: { imports: [FakeChart] },
});`);
        notes.push('`Dashboard` now imports `FakeChart`, which matches `<app-chart>`');
      }
      if (set.chartTemplate) {
        overrides.push(
          `TestBed.overrideComponent(Chart, { set: { template: '${set.chartTemplate}' } });`,
        );
        notes.push(
          set.swap
            ? `the new template of \`Chart\` ('${set.chartTemplate}') is never used, because \`Dashboard\` no longer imports \`Chart\``
            : `\`Chart\` now renders '${set.chartTemplate}'`,
        );
      }
      if (set.legendTemplate) {
        overrides.push(
          `TestBed.overrideComponent(Legend, { set: { template: '${set.legendTemplate}' } });`,
        );
        notes.push(`\`Legend\` now renders '${set.legendTemplate}'`);
      }
      return {
        code: `import { Component } from '@angular/core';
${TESTING}
${RUNNER}

@Component({ selector: 'app-chart', template: 'real chart' })
export class Chart {}

@Component({ selector: 'app-chart', template: 'fake chart' })
export class FakeChart {}

@Component({ selector: 'app-legend', template: 'legend' })
export class Legend {}

@Component({
  selector: 'app-dashboard',
  imports: [Chart, Legend],
  template: '<h1>Sales</h1><app-chart /><app-legend />',
})
export class Dashboard {}

${SETUP}

${overrides.join('\n')}
const fixture = TestBed.createComponent(Dashboard);
fixture.detectChanges();
const parts = [...fixture.nativeElement.children].map((e: Element) => e.textContent);
console.log(parts.join(' | '));`,
        output: `${heading} | ${chart} | ${legend}`,
        why: `Each override applies to the component it names, for this test only. ${steps(notes)}. So the three children show ${heading}, ${chart} and ${legend}.`,
      };
    },
  }),

  // ---------------------------------------------------------------- defer block states
  ...generatedOutputs({
    family: 'ng-testing-components-defer',
    difficulty: 5,
    language: 'typescript',
    hints: [
      'TestBed can render each state of a `@defer` block on demand.',
      'With `DeferBlockBehavior.Manual`, nothing happens until the test renders a state.',
    ],
    count: 5,
    exclude: ['Loading\nChart', 'Fetching'],
    params: (r) => {
      const states = r.pick<readonly DeferState[]>([
        ['Complete'],
        ['Loading', 'Complete'],
        ['Loading', 'Error'],
        ['Error'],
      ]);
      const placeholder = r.chance(0.65) ? r.pick(['Soon', 'Waiting', 'Not yet']) : undefined;
      const loading =
        states.includes('Loading') || r.chance(0.4)
          ? r.pick(['Fetching', 'Loading', 'Please wait'])
          : undefined;
      const error =
        states.includes('Error') || r.chance(0.3) ? r.pick(['Failed', 'Oops']) : undefined;
      return {
        states,
        placeholder,
        loading,
        error,
        main: r.pick(['Chart', 'Report', 'Map', 'Table']),
        trigger: placeholder ? r.pick(['viewport', 'idle', 'interaction']) : 'idle',
      };
    },
    render: ({ states, placeholder, loading, error, main, trigger }) => {
      const blocks = [
        `@defer (on ${trigger}) { <p>${main}</p> }`,
        ...(loading ? [`@loading { <p>${loading}</p> }`] : []),
        ...(error ? [`@error { <p>${error}</p> }`] : []),
        ...(placeholder ? [`@placeholder { <p>${placeholder}</p> }`] : []),
      ];
      const shown = (s: DeferState) => (s === 'Loading' ? loading : s === 'Error' ? error : main)!;
      const lines = [`[${placeholder ?? ''}]`, ...states.map((s) => `[${shown(s)}]`)];
      const notes = [
        placeholder
          ? `the first render shows the \`@placeholder\`: [${placeholder}]`
          : 'there is no `@placeholder`, so the first render shows nothing: []',
        ...states.map(
          (s) =>
            `\`render(DeferBlockState.${s})\` shows ${s === 'Complete' ? 'the main content' : `the \`@${s.toLowerCase()}\` block`}: [${shown(s)}]`,
        ),
      ];
      return {
        code: `import { Component } from '@angular/core';
import { DeferBlockBehavior, DeferBlockState, TestBed } from '@angular/core/testing';
${RUNNER}

@Component({
  selector: 'app-report',
  template: '${blocks.join(' ')}',
})
export class Report {}

${SETUP}

TestBed.configureTestingModule({ deferBlockBehavior: DeferBlockBehavior.Manual });
const fixture = TestBed.createComponent(Report);
const show = () => console.log('[' + fixture.nativeElement.textContent + ']');
fixture.detectChanges();
show();
const [block] = await fixture.getDeferBlocks();
${states.map((s) => `await block.render(DeferBlockState.${s});\nshow();`).join('\n')}`,
        output: lines.join('\n'),
        why: `With \`Manual\` behavior the \`on ${trigger}\` trigger never fires on its own; the test picks each state. ${steps(notes)}.`,
      };
    },
  }),
];

// ================================================================ services

type CartOp =
  { kind: 'first'; item: string } | { kind: 'inject'; item: string } | { kind: 'reset' };

type HttpOp = { kind: 'subscribe' } | { kind: 'build' } | { kind: 'match' };

type ThemeOp = { kind: 'set'; value: string } | { kind: 'tick' } | { kind: 'log' };
const THEMES = ['light', 'dark', 'blue', 'sepia'] as const;

const SERVICES_HTTP = `import { Injectable, inject } from '@angular/core';
import { HttpClient, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';`;

export const testingServicesGenerated: readonly QuestionSource[] = [
  // ---------------------------------------------------------------- one instance per test
  ...generatedOutputs({
    family: 'ng-testing-services-run',
    difficulty: 3,
    language: 'typescript',
    hints: [
      '`TestBed.inject` returns the injector’s single instance of a root service.',
      '`resetTestingModule()` throws the injector away, but not the objects your variables still hold.',
    ],
    count: 7,
    exclude: ['2', '1 true', '0'],
    params: (r) => {
      const items = ['pen', 'ink', 'pad', 'cap', 'tape'];
      const ops: CartOp[] = [];
      const n = r.int(3, 5);
      for (let i = 0; i < n; i++) {
        const roll = r.int(0, 4);
        ops.push(
          roll === 0
            ? { kind: 'reset' }
            : roll <= 2
              ? { kind: 'first', item: r.pick(items) }
              : { kind: 'inject', item: r.pick(items) },
        );
      }
      if (!ops.some((o) => o.kind === 'reset') || twice(ops, 'reset')) return undefined;
      return { ops };
    },
    render: ({ ops }) => {
      let current = 0; // the current injector's cart
      let first = 0; // the cart `first` points to
      let same = true; // is `first` the current injector's cart?
      let created = true;
      const notes: string[] = [];
      for (const op of ops) {
        if (op.kind === 'reset') {
          same = false;
          created = false;
          current = 0;
          notes.push('`resetTestingModule()` discards the injector');
        } else if (op.kind === 'first') {
          first++;
          if (same) current = first;
          notes.push(
            same
              ? `\`first.add('${op.item}')\` (${first} in that cart)`
              : `\`first.add('${op.item}')\` still adds to the old cart (${first})`,
          );
        } else {
          if (!created) {
            created = true;
            notes.push('the next `TestBed.inject(Cart)` creates a new cart');
          }
          current++;
          if (same) first = current;
          notes.push(`\`TestBed.inject(Cart).add('${op.item}')\` (${current} in the current cart)`);
        }
      }
      return {
        code: `import { Injectable, computed, signal } from '@angular/core';
${TESTING}
${RUNNER}

@Injectable({ providedIn: 'root' })
export class Cart {
  readonly items = signal<string[]>([]);
  readonly count = computed(() => this.items().length);
  add(item: string) {
    this.items.update((list) => [...list, item]);
  }
}

${SETUP}

const first = TestBed.inject(Cart);
${ops.map((o) => (o.kind === 'reset' ? 'TestBed.resetTestingModule();' : o.kind === 'first' ? `first.add('${o.item}');` : `TestBed.inject(Cart).add('${o.item}');`)).join('\n')}
console.log(first.count(), TestBed.inject(Cart).count(), first === TestBed.inject(Cart));`,
        output: `${first} ${current} false`,
        why: `Until a reset, \`TestBed.inject(Cart)\` returns the same instance as \`first\`. After \`resetTestingModule()\` the injector creates a fresh cart, while \`first\` keeps pointing at the old one. ${steps(notes)}. So \`first\` holds ${first}, the current cart ${current}, and they are different objects.`,
      };
    },
  }),

  // ---------------------------------------------------------------- which stub wins
  ...generatedOutputs({
    family: 'ng-testing-services-stubs',
    difficulty: 3,
    language: 'typescript',
    hints: [
      'A provider in the testing module replaces the real dependency for every consumer.',
      'For the same token, the last provider wins, and `overrideProvider` wins over both.',
    ],
    count: 7,
    exclude: ['10', '5 2'],
    params: (r) => {
      const [a, b, c] = r.sample([2, 3, 4, 5, 6, 7, 8, 9], 3) as [number, number, number];
      const twice = r.chance(0.6);
      const override = r.chance(0.5);
      if (!twice && !override) return undefined;
      const skus = r.sample(['pen', 'ink', 'pad', 'cap'], r.int(2, 4));
      return { a, b, c, twice, override, skus };
    },
    render: ({ a, b, c, twice, override, skus }) => {
      const price = override ? c : twice ? b : a;
      const total = price * skus.length;
      const providers = [
        `    { provide: PriceApi, useValue: { price: () => ${a} } },`,
        ...(twice ? [`    { provide: PriceApi, useValue: { price: () => ${b} } },`] : []),
      ];
      const reason = override
        ? `\`overrideProvider\` replaces the testing module’s providers of \`PriceApi\`, so the price is ${c}`
        : `both providers are for \`PriceApi\`, and the later one wins, so the price is ${b}`;
      return {
        code: `import { Injectable, inject } from '@angular/core';
${TESTING}
${RUNNER}

@Injectable({ providedIn: 'root' })
export class PriceApi {
  price(sku: string): number {
    throw new Error(\`no network in tests: \${sku}\`);
  }
}

@Injectable({ providedIn: 'root' })
export class Checkout {
  private readonly api = inject(PriceApi);
  total(skus: string[]) {
    return skus.reduce((sum, sku) => sum + this.api.price(sku), 0);
  }
}

${SETUP}

TestBed.configureTestingModule({
  providers: [
${providers.join('\n')}
  ],
});
${override ? `TestBed.overrideProvider(PriceApi, { useValue: { price: () => ${c} } });\n` : ''}console.log(TestBed.inject(Checkout).total([${skus.map((s) => `'${s}'`).join(', ')}]));`,
        output: String(total),
        why: `${cap(reason)}. \`Checkout\` gets that stub, and ${skus.length} items cost ${skus.length} × ${price} = ${total}.`,
      };
    },
  }),

  // ---------------------------------------------------------------- cold requests and match
  ...generatedOutputs({
    family: 'ng-testing-services-http-run',
    difficulty: 3,
    language: 'typescript',
    hints: [
      '`HttpClient` observables are cold: every subscription sends its own request.',
      '`match` returns the pending requests for a URL and removes them from the list.',
    ],
    count: 6,
    exclude: ['GET\n2', '404', '0\n1'],
    params: (r) => {
      const ops: HttpOp[] = [];
      const n = r.int(4, 6);
      for (let i = 0; i < n; i++) {
        const roll = r.int(0, 5);
        ops.push(
          roll <= 2 ? { kind: 'subscribe' } : roll === 3 ? { kind: 'build' } : { kind: 'match' },
        );
      }
      if (ops[ops.length - 1]!.kind !== 'match') ops.push({ kind: 'match' });
      return twice(ops, 'match') ? undefined : { ops };
    },
    render: ({ ops }) => {
      let pending = 0;
      let afterMatch = false;
      let multi = false;
      let emptied = false;
      const out: number[] = [];
      const notes: string[] = [];
      for (const op of ops) {
        if (op.kind === 'subscribe') {
          pending++;
          notes.push(`a subscription sends a request (${pending} pending)`);
        } else if (op.kind === 'build') notes.push('`list()` without `subscribe` sends nothing');
        else {
          out.push(pending);
          if (pending > 1) multi = true;
          if (afterMatch && pending === 0) emptied = true;
          notes.push(
            pending === 0
              ? '`match` finds nothing pending and returns 0'
              : `\`match\` returns ${pending} and removes ${pending === 1 ? 'it' : 'them'} from the pending list`,
          );
          pending = 0;
          afterMatch = true;
        }
      }
      return {
        interesting: multi && (emptied || ops.some((o) => o.kind === 'build')),
        code: `${SERVICES_HTTP}
${TESTING}
${RUNNER}

@Injectable({ providedIn: 'root' })
export class ItemsApi {
  private readonly http = inject(HttpClient);
  list() {
    return this.http.get<{ id: number }[]>('/api/items');
  }
}

${SETUP}

TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
const httpMock = TestBed.inject(HttpTestingController);
const api = TestBed.inject(ItemsApi);
const items$ = api.list();
${ops.map((o) => (o.kind === 'subscribe' ? 'items$.subscribe();' : o.kind === 'build' ? 'api.list();' : "console.log(httpMock.match('/api/items').length);")).join('\n')}`,
        output: out.join('\n'),
        why: `Every \`subscribe\` on the same cold observable sends a new request. ${steps(notes)}.`,
      };
    },
  }),

  // ---------------------------------------------------------------- flush order
  ...tag('f')(
    generatedOutputs({
      family: 'ng-testing-services-http-run',
      difficulty: 3,
      language: 'typescript',
      hints: [
        'Nothing reaches a subscriber until the test flushes its request.',
        'An error status makes `HttpClient` call the `error` callback with an `HttpErrorResponse`.',
      ],
      count: 6,
      exclude: ['GET\n2', '404', '0\n1'],
      params: (r) => {
        const pages = r.int(2, 3);
        const order = r.sample(
          Array.from({ length: pages }, (_, i) => i + 1),
          pages,
        );
        if (order.every((p, i) => p === i + 1)) return undefined;
        const replies = order.map((page) =>
          r.chance(0.3)
            ? { page, status: r.pick([404, 500, 503]) }
            : { page, items: r.pick([0, 2, 3, 4, 5]) },
        );
        return { pages, replies };
      },
      render: ({ pages, replies }) => {
        const text = { 404: 'Not Found', 500: 'Server Error', 503: 'Unavailable' } as Record<
          number,
          string
        >;
        const line = (r: (typeof replies)[number]) =>
          'status' in r ? `page ${r.page}: error ${r.status}` : `page ${r.page}: ${r.items} items`;
        const flushes = replies.map((r) =>
          'status' in r
            ? `httpMock.expectOne('/api/items?page=${r.page}').flush('', { status: ${r.status}, statusText: '${text[r.status!]}' });`
            : `httpMock.expectOne('/api/items?page=${r.page}').flush([${Array.from({ length: r.items! }, (_, i) => i + 1).join(', ')}]);`,
        );
        return {
          code: `${SERVICES_HTTP}
import { HttpErrorResponse } from '@angular/common/http';
${TESTING}
${RUNNER}

@Injectable({ providedIn: 'root' })
export class ItemsApi {
  private readonly http = inject(HttpClient);
  page(n: number) {
    return this.http.get<number[]>('/api/items', { params: { page: n } });
  }
}

${SETUP}

TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
const httpMock = TestBed.inject(HttpTestingController);
const api = TestBed.inject(ItemsApi);
for (const n of [${Array.from({ length: pages }, (_, i) => i + 1).join(', ')}]) {
  api.page(n).subscribe({
    next: (items) => console.log(\`page \${n}: \${items.length} items\`),
    error: (e: HttpErrorResponse) => console.log(\`page \${n}: error \${e.status}\`),
  });
}
${flushes.join('\n')}`,
          output: replies.map(line).join('\n'),
          why: `${pages === 2 ? 'Both' : `All ${pages}`} requests are sent when subscribing, but each subscriber hears back only when the test flushes its request, so the lines follow the flush order: ${replies.map((r) => `page ${r.page}`).join(', ')}. ${replies.some((r) => 'status' in r) ? 'A flush with an error status goes to the `error` callback instead of `next`.' : 'Each `next` receives the flushed array.'}`,
        };
      },
    }),
  ),

  // ---------------------------------------------------------------- component providers
  ...generatedOutputs({
    family: 'ng-testing-services-component-providers',
    difficulty: 4,
    language: 'typescript',
    hints: [
      'Providers in a component’s `providers` array sit in its own injector, which is asked first.',
      'To replace a provider a component declares itself, override that component’s `providers`.',
    ],
    count: 6,
    exclude: ['real', 'fake'],
    params: (r) => {
      // The real clock tells a time; the stubs return fixed, recognizable values.
      const real = r.pick(['10:15', '08:40', '17:45']);
      const [mod, comp, over] = r.sample(
        ['noon', 'midnight', 'frozen', '12:00', '09:30', '00:00'],
        3,
      ) as [string, string, string];
      const set = {
        module: r.chance(0.6) ? mod : undefined,
        component: r.chance(0.5) ? comp : undefined,
        override: r.chance(0.4) ? over : undefined,
      };
      const used = [set.module, set.component, set.override].filter(Boolean).length;
      return used >= 2 ? { real, ...set } : undefined;
    },
    render: ({ real, module, component, override }) => {
      const time = component ?? real;
      const stamp = override ?? module ?? real;
      const notes: string[] = [
        component
          ? `\`Time\`’s own \`providers\` were overridden, and its injector is asked first, so it shows ${component}`
          : `\`Time\` provides its own real \`Clock\`, and its injector is asked first, so it shows ${real}${module || override ? ': the test’s other stubs never reach it' : ''}`,
        override
          ? `\`Stamp\` has no providers of its own and gets the test’s \`Clock\`, which \`overrideProvider\` replaced${module ? ` (over the testing module’s ${module})` : ''}: ${override}`
          : module
            ? `\`Stamp\` has no providers of its own, so it gets the testing module’s stub: ${module}`
            : `\`Stamp\` has no providers of its own and gets the root \`Clock\`: ${real}`,
      ];
      return {
        code: `import { Component, Injectable, inject } from '@angular/core';
${TESTING}
${RUNNER}

@Injectable({ providedIn: 'root' })
export class Clock {
  now() {
    return '${real}';
  }
}

@Component({ selector: 'app-time', providers: [Clock], template: '{{ time }}' })
export class Time {
  readonly time = inject(Clock).now();
}

@Component({ selector: 'app-stamp', template: '{{ time }}' })
export class Stamp {
  readonly time = inject(Clock).now();
}

@Component({ selector: 'app-root', imports: [Time, Stamp], template: '<app-time /><app-stamp />' })
export class App {}

${SETUP}

${[
  ...(module
    ? [
        `TestBed.configureTestingModule({
  providers: [{ provide: Clock, useValue: { now: () => '${module}' } }],
});`,
      ]
    : []),
  ...(component
    ? [
        `TestBed.overrideComponent(Time, {
  set: { providers: [{ provide: Clock, useValue: { now: () => '${component}' } }] },
});`,
      ]
    : []),
  ...(override
    ? [`TestBed.overrideProvider(Clock, { useValue: { now: () => '${override}' } });`]
    : []),
].join('\n')}
const fixture = TestBed.createComponent(App);
fixture.detectChanges();
const parts = [...fixture.nativeElement.children].map((e: Element) => e.textContent);
console.log(parts.join(' | '));`,
        output: `${time} | ${stamp}`,
        why: `${steps(notes)}.`,
      };
    },
  }),

  // ---------------------------------------------------------------- effects and tick
  ...generatedOutputs({
    family: 'ng-testing-services-effects',
    difficulty: 4,
    language: 'typescript',
    hints: [
      'Effects are scheduled, not run when a signal changes.',
      '`TestBed.tick()` runs each dirty effect once, with the current values.',
    ],
    count: 7,
    exclude: ['0\ndark', 'light blue'],
    params: (r) => {
      const ops: ThemeOp[] = [];
      const n = r.int(5, 7);
      for (let i = 0; i < n; i++) {
        const roll = r.int(0, 4);
        ops.push(
          roll <= 2
            ? { kind: 'set', value: r.pick(THEMES) }
            : roll === 3
              ? { kind: 'tick' }
              : { kind: 'log' },
        );
      }
      if (ops[ops.length - 1]!.kind !== 'log') ops.push({ kind: 'log' });
      return twice(ops, 'log') ? undefined : { ops };
    },
    render: ({ ops }) => {
      let theme = 'light';
      let dirty = true;
      let lastRun: string | undefined;
      const saved: string[] = [];
      const out: string[] = [];
      const notes: string[] = ['the effect is scheduled when the store is created'];
      let lost = false;
      let repeat = false;
      let pendingSets = 0;
      for (const op of ops) {
        if (op.kind === 'set') {
          if (op.value === theme) notes.push(`\`set('${op.value}')\` is no change`);
          else {
            theme = op.value;
            dirty = true;
            pendingSets++;
            notes.push(`\`set('${op.value}')\` marks the effect dirty`);
          }
        } else if (op.kind === 'tick') {
          if (dirty) {
            if (pendingSets > 1) lost = true;
            if (lastRun === theme) repeat = true;
            saved.push(theme);
            lastRun = theme;
            notes.push(`\`tick()\` runs the effect, which saves '${theme}'`);
          } else notes.push('`tick()` has no dirty effect to run');
          dirty = false;
          pendingSets = 0;
        } else {
          out.push(json(saved));
          notes.push(`the log prints ${json(saved)}`);
        }
      }
      return {
        interesting: saved.length >= 1 && (lost || repeat),
        code: `import { Injectable, effect, signal } from '@angular/core';
${TESTING}
${RUNNER}

@Injectable({ providedIn: 'root' })
export class ThemeStore {
  readonly theme = signal('light');
  readonly saved: string[] = [];
  constructor() {
    effect(() => {
      this.saved.push(this.theme());
    });
  }
}

${SETUP}

const store = TestBed.inject(ThemeStore);
${ops.map((o) => (o.kind === 'set' ? `store.theme.set('${o.value}');` : o.kind === 'tick' ? 'TestBed.tick();' : 'console.log(JSON.stringify(store.saved));')).join('\n')}`,
        output: out.join('\n'),
        why: `The effect runs only on \`tick()\`, once, with the value at that moment: values written in between are never seen.${repeat ? ' Changing the theme and changing it back still counts as a change, so the effect runs again and saves the same value twice.' : ''} Step by step: ${steps(notes)}.`,
      };
    },
  }),
];
