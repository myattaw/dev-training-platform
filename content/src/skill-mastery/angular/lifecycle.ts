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
import { plain } from '../helpers';

// ---------------------------------------------------------------- ng-lifecycle-hooks

export const hooks: readonly QuestionSource[] = [
  ...choiceFamilyFor(
    'ng-lifecycle-hooks-purpose',
    1,
    'Ask what is ready at that moment: inputs, the view, or the rendered DOM.',
    [
      {
        key: 'first-inputs',
        question:
          'A component must load data based on its `userId` input once, when it starts. Where does that code belong?',
        correct: '`ngOnInit`, which runs after the first input values are set',
        wrong: [
          'The constructor, which runs after the inputs are set',
          '`ngOnDestroy`, which runs before the component is shown',
          '`ngAfterViewInit`, which is the first place inputs can be read',
        ],
        why: 'When the constructor runs, Angular has not set the inputs yet. `ngOnInit` runs once after the first `ngOnChanges`, so the inputs have their initial values.',
      },
      {
        key: 'destroy',
        question:
          'Which hook runs just before Angular removes a component, for example when an `@if` turns false?',
        correct: '`ngOnDestroy`',
        wrong: ['`ngOnChanges`', '`ngAfterViewChecked`', '`ngDoCheck`'],
        why: '`ngOnDestroy` (or a `DestroyRef.onDestroy` callback) is where you release what the component started: timers, subscriptions, listeners.',
      },
    ],
  ),
  ...logsFamily(
    'ng-lifecycle-hooks-ctor-vs-init',
    2,
    'Inputs are set after the instance is created.',
    [
      {
        key: 'signal-input',
        component: 'App',
        code: `import { Component, OnInit, input } from '@angular/core';

@Component({ selector: 'app-lh-greet', template: '' })
export class Greet implements OnInit {
  readonly name = input('');
  constructor() {
    console.log('ctor:' + this.name());
  }
  ngOnInit() {
    console.log('init:' + this.name());
  }
}

@Component({ selector: 'app-lh-ctor-a', imports: [Greet], template: '<app-lh-greet name="Ada" />' })
export class App {}`,
        correct: 'ctor:, init:Ada',
        wrong: ['ctor:Ada, init:Ada', 'init:Ada, ctor:', 'ctor:undefined, init:Ada'],
        why: 'In the constructor the input still has its default `""`. Angular sets `name` before the first change detection of the child, so `ngOnInit` sees `Ada`.',
      },
      {
        key: 'decorator-input',
        component: 'App',
        code: `import { Component, Input, OnInit } from '@angular/core';

@Component({ selector: 'app-lh-badge', template: '' })
export class Badge implements OnInit {
  @Input() count = 0;
  constructor() {
    console.log('ctor ' + this.count);
  }
  ngOnInit() {
    console.log('init ' + this.count);
  }
}

@Component({ selector: 'app-lh-ctor-b', imports: [Badge], template: '<app-lh-badge [count]="5" />' })
export class App {}`,
        correct: 'ctor 0, init 5',
        wrong: ['ctor 5, init 5', 'ctor undefined, init 5', 'init 5, ctor 0'],
        why: 'Decorator inputs behave the same way: the field initializer gives `0` during construction, and the bound value `5` arrives before `ngOnInit`.',
      },
    ],
  ),
  ...ngCompilesFamily(
    'ng-lifecycle-hooks-required-read',
    3,
    'A required input has no value until the parent sets it.',
    [
      {
        key: 'constructor',
        code: `import { Component, input } from '@angular/core';

@Component({ selector: 'app-avatar', template: '<img [alt]="userName()" />' })
export class Avatar {
  readonly userName = input.required<string>();
  constructor() {
    console.log(this.userName());
  }
}`,
        compiles: false,
        why: 'The Angular compiler reports that a required input has no value in the constructor; at run time this read would throw `NG0950`. Read it in `ngOnInit`, a `computed`, or the template.',
      },
      {
        key: 'on-init',
        code: `import { Component, OnInit, input } from '@angular/core';

@Component({ selector: 'app-avatar', template: '<img [alt]="userName()" />' })
export class Avatar implements OnInit {
  readonly userName = input.required<string>();
  ngOnInit() {
    console.log(this.userName());
  }
}`,
        compiles: true,
        why: 'By `ngOnInit` the parent has set every required input, so reading it there is safe and allowed.',
      },
      {
        key: 'computed',
        code: `import { Component, computed, input } from '@angular/core';

@Component({ selector: 'app-avatar', template: '<img [alt]="label()" />' })
export class Avatar {
  readonly userName = input.required<string>();
  readonly label = computed(() => 'Photo of ' + this.userName());
}`,
        compiles: true,
        why: 'Creating the `computed` does not read the input; it is read lazily when the template evaluates `label()`, after the input is set.',
      },
    ],
  ),
  ...logsFamily(
    'ng-lifecycle-hooks-on-changes',
    3,
    '`ngOnChanges` receives only the inputs that changed, with previous and current values.',
    [
      {
        key: 'first-change',
        component: 'App',
        code: `import { Component, OnChanges, OnInit, SimpleChanges, input } from '@angular/core';

@Component({ selector: 'app-lh-oc-child', template: '' })
export class Child implements OnChanges, OnInit {
  readonly name = input('');
  ngOnChanges(changes: SimpleChanges) {
    console.log('changes ' + changes['name'].firstChange);
  }
  ngOnInit() {
    console.log('init');
  }
}

@Component({ selector: 'app-lh-oc-a', imports: [Child], template: '<app-lh-oc-child name="Ada" />' })
export class App {}`,
        correct: 'changes true, init',
        wrong: ['init, changes true', 'changes false, init', 'init'],
        why: 'The first `ngOnChanges` runs before `ngOnInit`, with `firstChange: true`. It fires for signal inputs too, not only `@Input()` properties.',
      },
      {
        key: 'later-change',
        component: 'App',
        code: `import { Component, OnChanges, SimpleChanges, input, signal } from '@angular/core';

@Component({ selector: 'app-lh-oc-label', template: '' })
export class Label implements OnChanges {
  readonly text = input('');
  ngOnChanges(changes: SimpleChanges) {
    const c = changes['text'];
    console.log(c.previousValue + '>' + c.currentValue);
  }
}

@Component({ selector: 'app-lh-oc-b', imports: [Label], template: '<app-lh-oc-label [text]="value()" />' })
export class App {
  readonly value = signal('a');
  constructor() {
    setTimeout(() => this.value.set('b'), 5);
  }
}`,
        correct: 'undefined>a, a>b',
        wrong: ['>a, a>b', 'a>b', 'undefined>a'],
        why: 'The first call has no previous value (`undefined`). When the parent’s signal changes, the binding updates and `ngOnChanges` reports the old and new values.',
      },
      {
        key: 'only-changed',
        component: 'App',
        code: `import { Component, OnChanges, SimpleChanges, input, signal } from '@angular/core';

@Component({ selector: 'app-lh-oc-range', template: '' })
export class Range implements OnChanges {
  readonly min = input(0);
  readonly max = input(10);
  ngOnChanges(changes: SimpleChanges) {
    console.log(Object.keys(changes).join('+'));
  }
}

@Component({ selector: 'app-lh-oc-c', imports: [Range], template: '<app-lh-oc-range [min]="low()" [max]="20" />' })
export class App {
  readonly low = signal(1);
  constructor() {
    setTimeout(() => this.low.set(2), 5);
  }
}`,
        correct: 'min+max, min',
        wrong: ['min+max, min+max', 'min, max, min', 'min+max'],
        why: 'The first call lists every bound input. Later calls contain only the inputs whose value changed; `max` stays `20`, so only `min` appears.',
      },
    ],
  ),
  ...logsFamily(
    'ng-lifecycle-hooks-order',
    4,
    'A parent initializes before its children, but its view is complete only after theirs.',
    [
      {
        key: 'init-and-view',
        component: 'App',
        code: `import { AfterViewInit, Component, OnInit } from '@angular/core';

@Component({ selector: 'app-lh-ord-child', template: '' })
export class Child implements OnInit, AfterViewInit {
  ngOnInit() {
    console.log('child init');
  }
  ngAfterViewInit() {
    console.log('child view');
  }
}

@Component({ selector: 'app-lh-ord-a', imports: [Child], template: '<app-lh-ord-child />' })
export class App implements OnInit, AfterViewInit {
  ngOnInit() {
    console.log('parent init');
  }
  ngAfterViewInit() {
    console.log('parent view');
  }
}`,
        correct: 'parent init, child init, child view, parent view',
        wrong: [
          'parent init, parent view, child init, child view',
          'child init, child view, parent init, parent view',
          'parent init, child init, parent view, child view',
        ],
        why: 'Angular checks the parent first (`ngOnInit`), then descends into the child. The parent’s view counts as initialized only after its child views are, so `parent view` comes last.',
      },
      {
        key: 'after-render',
        component: 'App',
        code: `import { AfterViewInit, Component, afterNextRender } from '@angular/core';

@Component({ selector: 'app-lh-ord-item', template: '' })
export class Item implements AfterViewInit {
  constructor() {
    afterNextRender(() => console.log('item render'));
  }
  ngAfterViewInit() {
    console.log('item view');
  }
}

@Component({ selector: 'app-lh-ord-b', imports: [Item], template: '<app-lh-ord-item />' })
export class App implements AfterViewInit {
  constructor() {
    afterNextRender(() => console.log('app render'));
  }
  ngAfterViewInit() {
    console.log('app view');
  }
}`,
        correct: 'item view, app view, item render, app render',
        wrong: [
          'item render, item view, app render, app view',
          'app render, item render, item view, app view',
          'item view, item render, app view, app render',
        ],
        why: 'View hooks run during change detection. `afterNextRender` callbacks run after the whole application has been rendered to the DOM, so they come after every view hook.',
      },
      {
        key: 'destroy',
        component: 'App',
        actions: [{ click: 'button' }],
        code: `import { Component, OnDestroy, signal } from '@angular/core';

@Component({ selector: 'app-lh-ord-leaf', template: 'leaf' })
export class Leaf implements OnDestroy {
  ngOnDestroy() {
    console.log('leaf destroy');
  }
}

@Component({ selector: 'app-lh-ord-branch', imports: [Leaf], template: '<app-lh-ord-leaf />' })
export class Branch implements OnDestroy {
  ngOnDestroy() {
    console.log('branch destroy');
  }
}

@Component({
  selector: 'app-lh-ord-c',
  imports: [Branch],
  template: '<button (click)="shown.set(false)">Hide</button>@if (shown()) { <app-lh-ord-branch /> }',
})
export class App {
  readonly shown = signal(true);
}`,
        correct: 'leaf destroy, branch destroy',
        wrong: ['branch destroy, leaf destroy', 'branch destroy', 'leaf destroy'],
        why: 'Removing `Branch` destroys its whole subtree. Angular destroys child views first, then the parent, so `Leaf` cleans up before `Branch`.',
      },
    ],
  ),
  ...logsFamily(
    'ng-lifecycle-hooks-render-callbacks',
    3,
    'Render callbacks run after Angular has written to the DOM.',
    [
      {
        key: 'dom-ready',
        component: 'App',
        code: `import { Component, ElementRef, afterNextRender, inject } from '@angular/core';

@Component({ selector: 'app-lh-rc-a', template: '<p>hello</p>' })
export class App {
  constructor() {
    const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    console.log('ctor:' + host.textContent);
    afterNextRender(() => console.log('render:' + host.textContent));
  }
}`,
        correct: 'ctor:, render:hello',
        wrong: ['ctor:hello, render:hello', 'render:hello, ctor:', 'ctor:, render:'],
        why: 'In the constructor the template has not been created yet. `afterNextRender` runs once the DOM is rendered, so it can measure or hand elements to a non-Angular library.',
      },
      {
        key: 'after-render-effect',
        component: 'App',
        code: `import { Component, afterRenderEffect, signal } from '@angular/core';

@Component({ selector: 'app-lh-rc-b', template: '<p>{{ size() }}</p>' })
export class App {
  readonly size = signal(1);
  constructor() {
    afterRenderEffect(() => console.log('draw ' + this.size()));
    setTimeout(() => this.size.set(2), 5);
  }
}`,
        correct: 'draw 1, draw 2',
        wrong: ['draw 1', 'draw 2', 'draw 1, draw 1, draw 2'],
        why: '`afterRenderEffect` tracks the signals it reads and runs again after the next render when they change, unlike `afterNextRender`, which runs only once.',
      },
      {
        key: 'next-render-once',
        component: 'App',
        code: `import { Component, afterNextRender, signal } from '@angular/core';

@Component({ selector: 'app-lh-rc-c', template: '<p>{{ size() }}</p>' })
export class App {
  readonly size = signal(1);
  constructor() {
    afterNextRender(() => console.log('measure ' + this.size()));
    setTimeout(() => this.size.set(2), 5);
  }
}`,
        correct: 'measure 1',
        wrong: ['measure 1, measure 2', 'measure 2', 'measure 1, measure 1'],
        why: '`afterNextRender` runs once, after the next render, and does not track signals. Use `afterRenderEffect` (or `afterEveryRender`) to react to later renders.',
      },
    ],
  ),
  ...logsFamily(
    'ng-lifecycle-hooks-view-queries',
    3,
    'A `viewChild` is filled in when the view is created, not when the class is.',
    [
      {
        key: 'static-element',
        component: 'App',
        code: `import { AfterViewInit, Component, ElementRef, OnInit, viewChild } from '@angular/core';

@Component({ selector: 'app-lh-vq-a', template: '<canvas #chart></canvas>' })
export class App implements OnInit, AfterViewInit {
  readonly chart = viewChild<ElementRef<HTMLCanvasElement>>('chart');
  constructor() {
    console.log('ctor ' + !!this.chart());
  }
  ngOnInit() {
    console.log('init ' + !!this.chart());
  }
  ngAfterViewInit() {
    console.log('view ' + !!this.chart());
  }
}`,
        correct: 'ctor false, init true, view true',
        wrong: [
          'ctor false, init false, view true',
          'ctor true, init true, view true',
          'ctor false, init false, view false',
        ],
        why: 'Nothing exists during construction. An element that is always in the template is created before the first `ngOnInit` check, so the signal query already has it there; `ngAfterViewInit` is the hook guaranteed to see every query.',
      },
      {
        key: 'conditional-element',
        component: 'App',
        code: `import { AfterViewInit, Component, ElementRef, OnInit, signal, viewChild } from '@angular/core';

@Component({ selector: 'app-lh-vq-b', template: '@if (ready()) { <canvas #chart></canvas> }' })
export class App implements OnInit, AfterViewInit {
  readonly ready = signal(true);
  readonly chart = viewChild<ElementRef<HTMLCanvasElement>>('chart');
  ngOnInit() {
    console.log('init ' + !!this.chart());
  }
  ngAfterViewInit() {
    console.log('view ' + !!this.chart());
  }
}`,
        correct: 'init false, view true',
        wrong: ['init true, view true', 'init false, view false', 'init true, view false'],
        why: 'Content inside `@if` is created while the view is checked, after `ngOnInit`. By `ngAfterViewInit` the block has rendered and the query has the element.',
      },
    ],
  ),
  ...blankFamily(
    'ng-lifecycle-hooks-blanks',
    2,
    'Hooks are methods with fixed names; render callbacks are functions called in the constructor.',
    [
      {
        key: 'on-init',
        prompt: 'Complete the hook that runs once after the first input values are set.',
        template: `import { Component, OnInit, input } from '@angular/core';

@Component({ selector: 'app-profile', template: '<p>{{ id() }}</p>' })
export class Profile implements OnInit {
  readonly id = input(0);
  {{blank:hook}}() {
    console.log('loading', this.id());
  }
}`,
        blanks: { hook: ['ngOnInit'] },
        why: '`ngOnInit` is the `OnInit` interface’s method; implementing the interface lets the compiler catch a misspelled name.',
      },
      {
        key: 'on-changes',
        prompt: 'Complete the parameter type of `ngOnChanges`.',
        template: `import { Component, OnChanges, SimpleChanges, input } from '@angular/core';

@Component({ selector: 'app-price', template: '<p>{{ amount() }}</p>' })
export class Price implements OnChanges {
  readonly amount = input(0);
  ngOnChanges(changes: {{blank:type}}) {
    console.log(changes['amount']?.currentValue);
  }
}`,
        blanks: { type: ['SimpleChanges'] },
        why: '`SimpleChanges` maps each changed input name to a `SimpleChange` with `previousValue`, `currentValue` and `firstChange`.',
      },
      {
        key: 'after-next-render',
        prompt:
          'Complete the code so the editor library starts once the element is in the DOM (and never on the server).',
        template: `import { Component, ElementRef, afterNextRender, viewChild } from '@angular/core';

@Component({ selector: 'app-editor', template: '<div #host></div>' })
export class Editor {
  readonly host = viewChild.required<ElementRef<HTMLDivElement>>('host');
  constructor() {
    {{blank:fn}}(() => {
      this.host().nativeElement.textContent = 'editor ready';
    });
  }
}`,
        blanks: { fn: ['afterNextRender'] },
        why: '`afterNextRender` runs once after rendering in the browser and is skipped during server-side rendering, which makes it the place for DOM-only libraries.',
      },
    ],
  ),
  ...scenarioFamily(
    'ng-lifecycle-hooks-choices',
    5,
    'Match the timing to what the code needs: inputs, the DOM, the browser, or reactivity.',
    [
      {
        key: 'ssr-window',
        scenario:
          'A component reads `window.innerWidth` in its constructor. The app works in the browser but server-side rendering fails with `window is not defined`.',
        question: 'What is the best fix?',
        correct: 'Read the width inside `afterNextRender`, which runs only in the browser',
        wrong: [
          'Move the read to `ngOnInit`',
          'Move the read to `ngAfterViewInit`',
          'Wrap it in `setTimeout(..., 0)`',
        ],
        why: 'Lifecycle hooks such as `ngOnInit` and `ngAfterViewInit` also run on the server. Render callbacks do not, so browser-only APIs belong there.',
      },
      {
        key: 'derived-from-input',
        scenario:
          'A component with a signal input `items` uses `ngOnChanges` to recompute `total` whenever `items` changes. Reviewers ask for the more modern approach.',
        question: 'What should replace it?',
        correct: '`readonly total = computed(() => sum(this.items()))`',
        wrong: [
          'An `effect` that calls `this.total = sum(this.items())`',
          'Recompute `total` in `ngDoCheck` on every check',
          'Recompute `total` in `ngAfterViewChecked`',
        ],
        why: 'A `computed` derives the value from the input signal, updates only when `items` changes and needs no hook. Writing derived state from an `effect` is a known anti-pattern.',
      },
      {
        key: 'chart-redraw',
        scenario:
          'A chart is drawn on a `<canvas>` by a non-Angular library. It must be redrawn whenever the `data` signal input changes, after the canvas size is updated in the DOM.',
        question: 'Which API fits best?',
        correct: '`afterRenderEffect` that reads `data()` and redraws',
        wrong: [
          '`ngOnInit` with a one-time draw',
          '`afterNextRender` that reads `data()` and redraws',
          'A `computed` that calls the library’s `draw` method',
        ],
        why: '`afterRenderEffect` tracks `data()` and runs after rendering whenever it changes. `afterNextRender` runs only once, and a `computed` must not have side effects.',
      },
    ],
  ),
  ...logsFamily(
    'ng-lifecycle-hooks-content-order',
    5,
    'Content hooks run when the content a parent projects is ready; view hooks when a component’s own template is. Which views are refreshed first?',
    [
      {
        key: 'projected-child',
        component: 'App',
        code: `import { AfterContentInit, AfterViewInit, Component, OnInit } from '@angular/core';

@Component({ selector: 'app-lc-item', template: 'item' })
export class Item implements OnInit, AfterViewInit {
  ngOnInit() { console.log('item init'); }
  ngAfterViewInit() { console.log('item view'); }
}

@Component({ selector: 'app-lc-panel', template: '<ng-content />' })
export class Panel implements OnInit, AfterContentInit, AfterViewInit {
  ngOnInit() { console.log('panel init'); }
  ngAfterContentInit() { console.log('panel content'); }
  ngAfterViewInit() { console.log('panel view'); }
}

@Component({ selector: 'app-lc-order-a', imports: [Panel, Item], template: '<app-lc-panel><app-lc-item /></app-lc-panel>' })
export class App {}`,
        correct: 'panel init, item init, panel content, item view, panel view',
        wrong: [
          'panel init, panel content, item init, item view, panel view',
          'panel init, item init, item view, panel content, panel view',
          'item init, panel init, panel content, item view, panel view',
        ],
        why: 'Both components are written in `App`’s template, so their `ngOnInit` hooks run in template order while `App`’s view is checked, and the projected item is initialized before `panel content`. View hooks fire innermost first: the item’s element is nested inside the panel’s, so `item view` comes before `panel view`.',
      },
      {
        key: 'own-child',
        component: 'App',
        code: `import { AfterContentInit, AfterViewInit, Component, OnInit } from '@angular/core';

@Component({ selector: 'app-lc-badge', template: 'badge' })
export class Badge implements OnInit {
  ngOnInit() { console.log('badge init'); }
}

@Component({ selector: 'app-lc-frame', imports: [Badge], template: '<app-lc-badge /><ng-content />' })
export class Frame implements OnInit, AfterContentInit, AfterViewInit {
  ngOnInit() { console.log('frame init'); }
  ngAfterContentInit() { console.log('frame content'); }
  ngAfterViewInit() { console.log('frame view'); }
}

@Component({ selector: 'app-lc-order-b', imports: [Frame], template: '<app-lc-frame>text</app-lc-frame>' })
export class App {}`,
        correct: 'frame init, frame content, badge init, frame view',
        wrong: [
          'frame init, badge init, frame content, frame view',
          'badge init, frame init, frame content, frame view',
          'frame init, frame content, frame view, badge init',
        ],
        why: 'The frame’s init and content hooks run while `App`’s view is checked: its content (the text) belongs to `App`. Only afterwards is the frame’s own template checked, which initializes the badge, and once that view is done `frame view` runs.',
      },
    ],
  ),
];

// ---------------------------------------------------------------- ng-cleanup

const BUS = `import { Component, DestroyRef, Injectable, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subject } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class Bus {
  readonly events = new Subject<string>();
}
`;

const busApp = (selector: string, childSelector: string) => `
@Component({
  selector: '${selector}',
  imports: [Listener],
  template: \`
    <button id="hide" (click)="shown.set(false)">Hide</button>
    <button id="send" (click)="send()">Send</button>
    @if (shown()) { <${childSelector} /> }
  \`,
})
export class App {
  private readonly bus = inject(Bus);
  readonly shown = signal(true);
  send() {
    this.bus.events.next('ping');
    console.log('sent');
  }
}`;

const SEND_AFTER_HIDE = [{ click: '#hide' }, { click: '#send' }] as const;

export const cleanup: readonly QuestionSource[] = [
  ...choiceFamilyFor(
    'ng-cleanup-why',
    1,
    'Destroying a component does not stop work it started elsewhere.',
    [
      {
        key: 'interval',
        question:
          'A component starts `setInterval(() => this.refresh(), 5000)` and never clears it. What happens after the user navigates away?',
        correct: 'The interval keeps calling `refresh`, keeping the destroyed component in memory',
        wrong: [
          'Angular clears the interval when it destroys the component',
          'The browser pauses the interval until the component is shown again',
          'The interval throws an error on its next call and stops',
        ],
        why: 'Timers belong to the browser, not to Angular. The callback holds a reference to the component, so it keeps running and leaks until you call `clearInterval`.',
      },
      {
        key: 'take-until-destroyed',
        question:
          'What does `takeUntilDestroyed()` do in `source$.pipe(takeUntilDestroyed()).subscribe(...)`?',
        correct:
          'It completes the subscription when the surrounding component or service is destroyed',
        wrong: [
          'It delays the first value until the component is rendered',
          'It destroys the component when the observable completes',
          'It unsubscribes after the first emitted value',
        ],
        why: 'It ties the observable’s lifetime to the current `DestroyRef`, so the subscription ends when the component (or the injector of a service) is destroyed.',
      },
    ],
  ),
  ...logsFamily(
    'ng-cleanup-subscriptions',
    2,
    'Does the child still react to the shared stream after it is removed?',
    [
      {
        key: 'leak',
        component: 'App',
        actions: SEND_AFTER_HIDE,
        code: `${BUS}
@Component({ selector: 'app-cl-sub-a-child', template: 'listening' })
export class Listener {
  constructor() {
    inject(Bus).events.subscribe((e) => console.log('child got ' + e));
  }
}
${busApp('app-cl-sub-a', 'app-cl-sub-a-child')}`,
        correct: 'child got ping, sent',
        wrong: ['sent', 'sent, child got ping', 'child got ping'],
        why: 'Removing the child does not end its subscription to the root `Bus`, so the destroyed component still receives events. That is a memory leak and a source of ghost behavior.',
      },
      {
        key: 'take-until-destroyed',
        component: 'App',
        actions: SEND_AFTER_HIDE,
        code: `${BUS}
@Component({ selector: 'app-cl-sub-b-child', template: 'listening' })
export class Listener {
  constructor() {
    inject(Bus)
      .events.pipe(takeUntilDestroyed())
      .subscribe((e) => console.log('child got ' + e));
  }
}
${busApp('app-cl-sub-b', 'app-cl-sub-b-child')}`,
        correct: 'sent',
        wrong: ['child got ping, sent', 'sent, child got ping', 'child got ping'],
        why: '`takeUntilDestroyed()` (called in the constructor, an injection context) completes the subscription when the child is destroyed, so only the parent logs.',
      },
      {
        key: 'destroy-ref',
        component: 'App',
        actions: SEND_AFTER_HIDE,
        code: `${BUS}
@Component({ selector: 'app-cl-sub-c-child', template: 'listening' })
export class Listener {
  constructor() {
    const sub = inject(Bus).events.subscribe((e) => console.log('child got ' + e));
    inject(DestroyRef).onDestroy(() => {
      sub.unsubscribe();
      console.log('child cleaned up');
    });
  }
}
${busApp('app-cl-sub-c', 'app-cl-sub-c-child')}`,
        correct: 'child cleaned up, sent',
        wrong: [
          'child got ping, sent',
          'sent, child cleaned up',
          'child cleaned up, child got ping, sent',
        ],
        why: 'The `DestroyRef.onDestroy` callback runs when `@if` removes the child, so the subscription is gone before the event is sent.',
      },
    ],
  ),
  ...logsFamily(
    'ng-cleanup-destroy-ref',
    3,
    'Callbacks registered on a `DestroyRef` run when that component or injector is destroyed.',
    [
      {
        key: 'unregister',
        component: 'App',
        actions: [{ click: 'button' }],
        code: `import { Component, DestroyRef, inject, signal } from '@angular/core';

@Component({ selector: 'app-cl-dr-panel', template: 'panel' })
export class Panel {
  constructor() {
    const ref = inject(DestroyRef);
    ref.onDestroy(() => console.log('first'));
    const stop = ref.onDestroy(() => console.log('second'));
    ref.onDestroy(() => console.log('third'));
    stop();
  }
}

@Component({
  selector: 'app-cl-dr-a',
  imports: [Panel],
  template: '<button (click)="shown.set(false)">Close</button>@if (shown()) { <app-cl-dr-panel /> }',
})
export class App {
  readonly shown = signal(true);
}`,
        correct: 'first, third',
        wrong: ['first, second, third', 'third, first', 'second'],
        why: '`onDestroy` returns a function that unregisters that callback. The remaining callbacks run in registration order when the panel is destroyed.',
      },
      {
        key: 'service-scope',
        component: 'App',
        actions: [{ click: 'button' }],
        code: `import { Component, DestroyRef, Injectable, inject, signal } from '@angular/core';

@Injectable()
export class Poller {
  constructor() {
    const id = setInterval(() => console.log('poll'), 60_000);
    inject(DestroyRef).onDestroy(() => {
      clearInterval(id);
      console.log('poller stopped');
    });
  }
}

@Component({ selector: 'app-cl-dr-feed', template: 'feed', providers: [Poller] })
export class Feed {
  readonly poller = inject(Poller);
}

@Component({
  selector: 'app-cl-dr-b',
  imports: [Feed],
  template: '<button (click)="shown.set(false)">Close</button>@if (shown()) { <app-cl-dr-feed /> }',
})
export class App {
  readonly shown = signal(true);
}`,
        correct: 'poller stopped',
        wrong: ['poll, poller stopped', 'nothing is logged', 'poller stopped, poll'],
        why: 'A service gets the `DestroyRef` of the injector that created it. `Poller` is provided by `Feed`, so closing the feed destroys that injector and stops the interval before it ever fires.',
      },
    ],
  ),
  ...throwsFamily(
    'ng-cleanup-context',
    3,
    'Without an argument, `takeUntilDestroyed` looks up the current `DestroyRef` with `inject`.',
    [
      {
        key: 'on-init',
        component: 'App',
        error: 'NG0203',
        code: `import { Component, OnInit } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { interval } from 'rxjs';

@Component({ selector: 'app-root', template: '<p>{{ ticks }}</p>' })
export class App implements OnInit {
  ticks = 0;
  ngOnInit() {
    interval(1000)
      .pipe(takeUntilDestroyed())
      .subscribe(() => this.ticks++);
  }
}`,
        correct:
          'It fails with `NG0203`: `takeUntilDestroyed()` needs an injection context or a `DestroyRef`',
        wrong: [
          'It works, and the interval stops when the component is destroyed',
          'It works, but the interval is never stopped',
          'It fails with `NG0201`: no provider for `DestroyRef`',
        ],
        why: '`ngOnInit` is not an injection context. Inject `DestroyRef` in a field and pass it: `takeUntilDestroyed(this.destroyRef)`, or subscribe in the constructor.',
      },
      {
        key: 'inject-in-handler',
        component: 'App',
        actions: [{ click: 'button' }],
        error: 'NG0203',
        code: `import { Component, DestroyRef, inject } from '@angular/core';

@Component({ selector: 'app-root', template: '<button (click)="start()">Start</button>' })
export class App {
  start() {
    const destroyRef = inject(DestroyRef);
    const id = setInterval(() => console.log('tick'), 1000);
    destroyRef.onDestroy(() => clearInterval(id));
  }
}`,
        correct:
          'The click fails with `NG0203`: `inject(DestroyRef)` runs outside an injection context',
        wrong: [
          'The click starts the interval, and it is cleared when the component is destroyed',
          'Rendering fails with `NG0201`, because components have no `DestroyRef`',
          'The click works, but `onDestroy` callbacks registered after creation are ignored',
        ],
        why: 'The handler runs after construction. Inject `DestroyRef` in a field (`private readonly destroyRef = inject(DestroyRef)`) and register the callback in the handler.',
      },
    ],
  ),
  ...blankFamily(
    'ng-cleanup-blanks',
    2,
    'Outside the constructor, give `takeUntilDestroyed` the `DestroyRef` explicitly.',
    [
      {
        key: 'pass-destroy-ref',
        prompt:
          'Complete the code so the subscription made in `ngOnInit` ends when the component is destroyed.',
        template: `import { Component, DestroyRef, OnInit, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { interval } from 'rxjs';

@Component({ selector: 'app-clock', template: '<p>{{ ticks }}</p>' })
export class Clock implements OnInit {
  private readonly destroyRef = inject({{blank:token}});
  ticks = 0;
  ngOnInit() {
    interval(1000)
      .pipe(takeUntilDestroyed(this.{{blank:field}}))
      .subscribe(() => this.ticks++);
  }
}`,
        blanks: { token: ['DestroyRef'], field: ['destroyRef'] },
        why: 'Injecting `DestroyRef` in a field captures it during construction; passing it to `takeUntilDestroyed` makes the operator work anywhere, including hooks.',
      },
      {
        key: 'effect-cleanup',
        prompt:
          'Complete the effect so the previous interval is cleared before the effect runs again or is destroyed.',
        template: `import { Component, effect, input } from '@angular/core';

@Component({ selector: 'app-autosave', template: '' })
export class Autosave {
  readonly delayMs = input(1000);
  constructor() {
    effect(({{blank:param}}) => {
      const id = setInterval(() => console.log('saving'), this.delayMs());
      onCleanup(() => {{blank:fn}}(id));
    });
  }
}`,
        blanks: { param: ['onCleanup'], fn: ['clearInterval'] },
        why: 'The effect function receives a cleanup registrar (commonly named `onCleanup`). Its callback runs before the next run and when the effect is destroyed with the component.',
      },
    ],
  ),
  ...logsFamily(
    'ng-cleanup-effects',
    3,
    'An effect’s cleanup runs before its next run and when its owner is destroyed.',
    [
      {
        key: 'rerun',
        component: 'App',
        code: `import { Component, effect, signal } from '@angular/core';

@Component({ selector: 'app-cl-eff-a', template: '' })
export class App {
  readonly room = signal('lobby');
  constructor() {
    effect((onCleanup) => {
      const current = this.room();
      console.log('join ' + current);
      onCleanup(() => console.log('leave ' + current));
    });
    setTimeout(() => this.room.set('kitchen'), 5);
  }
}`,
        correct: 'join lobby, leave lobby, join kitchen, leave kitchen',
        wrong: [
          'join lobby, join kitchen, leave lobby, leave kitchen',
          'join lobby, leave lobby, join kitchen',
          'join lobby, join kitchen',
        ],
        why: 'When `room` changes, the old run’s cleanup runs before the new run. The last cleanup runs when the component is destroyed (here, when the app shuts down).',
      },
      {
        key: 'owner-destroyed',
        component: 'App',
        actions: [{ click: '#close' }, { click: '#next' }],
        code: `import { Component, Injectable, effect, inject, signal } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class Page {
  readonly number = signal(1);
}

@Component({ selector: 'app-cl-eff-title', template: 'title' })
export class Title {
  constructor() {
    const page = inject(Page);
    effect(() => console.log('page ' + page.number()));
  }
}

@Component({
  selector: 'app-cl-eff-b',
  imports: [Title],
  template: \`
    <button id="close" (click)="shown.set(false)">Close</button>
    <button id="next" (click)="page.number.set(2)">Next</button>
    @if (shown()) { <app-cl-eff-title /> }
  \`,
})
export class App {
  readonly page = inject(Page);
  readonly shown = signal(true);
}`,
        correct: 'page 1',
        wrong: ['page 1, page 2', 'page 2', 'nothing is logged'],
        why: 'An effect created in a component is destroyed with it, so it stops reacting to the root signal. No manual cleanup is needed for the effect itself.',
      },
    ],
  ),
  ...multiSelectFamily(
    'ng-cleanup-needed',
    4,
    'Ask whether Angular created the resource and knows when to release it.',
    [
      {
        key: 'component',
        question:
          'Inside a component, which of these need explicit cleanup (or `takeUntilDestroyed`)?',
        options: [
          '`setInterval` started in the constructor',
          '`window.addEventListener("resize", ...)`',
          'A `.subscribe()` to a root service’s `Subject`',
          'An observable shown with the `async` pipe',
          'An `effect()` created in the constructor',
          'A `(click)` listener in the template',
        ],
        correct: [
          '`setInterval` started in the constructor',
          '`window.addEventListener("resize", ...)`',
          'A `.subscribe()` to a root service’s `Subject`',
        ],
        why: 'Timers, manual DOM listeners and subscriptions to long-lived streams outlive the component. Angular releases what it creates: `async` pipe subscriptions, effects and template listeners.',
      },
      {
        key: 'observables',
        question:
          'Which subscriptions in a component end on their own, without `takeUntilDestroyed`?',
        options: [
          'A value created with `toSignal(obs$)` in a field',
          '`http.get(url).subscribe(...)` after the response arrives',
          '`interval(1000).subscribe(...)`',
          '`router.events.subscribe(...)`',
          '`fromEvent(document, "keydown").subscribe(...)`',
        ],
        correct: [
          'A value created with `toSignal(obs$)` in a field',
          '`http.get(url).subscribe(...)` after the response arrives',
        ],
        why: '`toSignal` unsubscribes when its injection context is destroyed, and an HTTP request completes after one response. `interval`, router events and DOM event streams never complete.',
      },
    ],
  ),
  ...ngCompilesFamily(
    'ng-cleanup-signatures',
    4,
    'Interfaces catch misspelled hooks; check what each cleanup API returns.',
    [
      {
        key: 'typo',
        code: `import { Component, OnDestroy } from '@angular/core';

@Component({ selector: 'app-ticker', template: '' })
export class Ticker implements OnDestroy {
  private readonly id = setInterval(() => console.log('tick'), 1000);
  ngOnDestory() {
    clearInterval(this.id);
  }
}`,
        compiles: false,
        why: '`implements OnDestroy` requires a method named `ngOnDestroy`. Without the interface, the misspelled method would compile and silently never run.',
      },
      {
        key: 'unregister-fn',
        code: `import { Component, DestroyRef, inject } from '@angular/core';

@Component({ selector: 'app-ticker', template: '' })
export class Ticker {
  private readonly id = setInterval(() => console.log('tick'), 1000);
  private readonly stopCleanup: () => void = inject(DestroyRef).onDestroy(() =>
    clearInterval(this.id),
  );
}`,
        compiles: true,
        why: '`DestroyRef.onDestroy` returns a function that removes the callback again, typed `() => void`.',
      },
      {
        key: 'destroy-ref-arg',
        code: `import { Component, DestroyRef, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { interval } from 'rxjs';

@Component({ selector: 'app-ticker', template: '' })
export class Ticker {
  private readonly destroyRef = inject(DestroyRef);
  start() {
    interval(1000).pipe(takeUntilDestroyed(this.destroyRef)).subscribe();
  }
}`,
        compiles: true,
        why: '`takeUntilDestroyed` accepts an optional `DestroyRef`; passing one is how you use it outside an injection context.',
      },
    ],
  ),
  ...scenarioFamily(
    'ng-cleanup-debugging',
    5,
    'Find what still holds a reference after the component is gone.',
    [
      {
        key: 'operator-order',
        scenario:
          'A search component uses `query$.pipe(takeUntilDestroyed(), switchMap((q) => this.api.liveResults(q))).subscribe(...)`. `liveResults` is a never-ending server-sent event stream. After closing the page, network traffic continues.',
        question: 'Why, and what is the fix?',
        correct:
          '`takeUntilDestroyed` only stops `query$`; the inner stream keeps going. Move it to the end of the pipe',
        wrong: [
          '`switchMap` ignores completion; replace it with `mergeMap`',
          '`takeUntilDestroyed` must be called in `ngOnDestroy`',
          'The page needs `ChangeDetectionStrategy.OnPush` to stop the stream',
        ],
        why: 'Completing the outer source does not cancel an active inner subscription of `switchMap`. As the last operator, `takeUntilDestroyed` unsubscribes from everything upstream.',
      },
      {
        key: 'root-service',
        scenario:
          "A root service (`providedIn: 'root'`) calls `interval(30_000).pipe(takeUntilDestroyed()).subscribe(...)` in its constructor to refresh a token.",
        question: 'When does this subscription end?',
        correct: 'When the application (its root injector) is destroyed',
        wrong: [
          'When the first component that injected the service is destroyed',
          'Never: `takeUntilDestroyed` only works in components',
          'It throws `NG0203`, because services have no `DestroyRef`',
        ],
        why: 'In a service, the `DestroyRef` belongs to the injector that created it. For a root service that is the application injector, so the refresh lives as long as the app, which is usually intended.',
      },
      {
        key: 'listener',
        scenario:
          'A tooltip component calls `document.addEventListener("scroll", this.reposition)` in `ngOnInit` and `document.removeEventListener("scroll", () => this.reposition())` in `ngOnDestroy`. Scrolling still triggers destroyed tooltips.',
        question: 'What is wrong?',
        correct: 'The removal passes a new arrow function, not the same function that was added',
        wrong: [
          '`ngOnDestroy` does not run for components inside `@if`',
          'Listeners on `document` can only be removed with `DestroyRef`',
          'The listener must be added in the constructor to be removable',
        ],
        why: '`removeEventListener` needs the identical function reference. Store the handler in a field (an arrow-function property) and pass that same field to both calls, or use a template or host listener that Angular removes for you.',
      },
    ],
  ),
];

// ---------------------------------------------------------------- ng-change-detection

export const changeDetection: readonly QuestionSource[] = [
  ...choiceFamilyFor(
    'ng-change-detection-defaults',
    1,
    'Angular 22 changed two defaults compared with older versions.',
    [
      {
        key: 'zoneless',
        question:
          'In a new Angular 22 application, what tells Angular that the view needs updating?',
        correct: 'Notifications such as signal changes, template events and `markForCheck`',
        wrong: [
          'zone.js, which patches every timer and promise in the browser',
          'A timer that checks every component 60 times a second',
          'Nothing; you must call `detectChanges()` after every change',
        ],
        why: 'Zoneless change detection is the default: Angular schedules a check when something notifies it. zone.js is only used if you opt in with `provideZoneChangeDetection()`.',
      },
      {
        key: 'on-push-default',
        question:
          'A component in Angular 22 sets no `changeDetection` option. Which strategy does it use?',
        correct:
          '`OnPush`: it is checked only when marked dirty, for example by an input, event or signal',
        wrong: [
          '`Eager`: it is checked on every change detection pass',
          '`Default`: the same as `Eager`, the historical default',
          'None: components without the option are never checked',
        ],
        why: 'Since Angular 22, `OnPush` is the default. Opt a component back into always-checked behavior with `ChangeDetectionStrategy.Eager` (`Default` is a deprecated alias of it).',
      },
    ],
  ),
  ...renderFamily(
    'ng-change-detection-triggers',
    2,
    'Did anything tell Angular that the view changed?',
    [
      {
        key: 'event',
        code: `import { Component } from '@angular/core';

@Component({
  selector: 'app-root',
  template: '<button (click)="count = count + 1">+</button><p>{{ count }}</p>',
})
export class App {
  count = 0;
}`,
        actions: [{ click: 'button', times: 2 }],
        correct: '+ 2',
        wrong: ['+ 0', '+ 1', '+'],
        why: 'A listener bound in the template marks the component for check, so even a plain field changed in the handler is shown.',
      },
      {
        key: 'signal-in-timer',
        code: `import { Component, signal } from '@angular/core';

@Component({ selector: 'app-root', template: '<p>{{ status() }}</p>' })
export class App {
  readonly status = signal('loading');
  constructor() {
    setTimeout(() => this.status.set('done'), 10);
  }
}`,
        correct: 'done',
        wrong: ['loading', 'loading done', 'status'],
        why: 'Setting a signal that the template reads notifies Angular, which schedules change detection; no zone is needed.',
      },
    ],
  ),
  ...renderFamily(
    'ng-change-detection-plain-fields',
    3,
    'In a zoneless app, a timer or promise alone does not schedule change detection.',
    [
      {
        key: 'timeout',
        code: `import { Component } from '@angular/core';

@Component({ selector: 'app-root', template: '<p>{{ status }}</p>' })
export class App {
  status = 'loading';
  constructor() {
    setTimeout(() => (this.status = 'done'), 10);
  }
}`,
        correct: 'loading',
        wrong: ['done', 'loading done', ''],
        why: 'The field changes, but nothing notifies Angular, so the view keeps showing `loading`. Make `status` a signal (or call `markForCheck()`).',
      },
      {
        key: 'promise',
        code: `import { Component } from '@angular/core';

@Component({ selector: 'app-root', template: '<p>{{ user }}</p>' })
export class App {
  user = 'guest';
  constructor() {
    Promise.resolve('Ada').then((name) => (this.user = name));
  }
}`,
        correct: 'guest',
        wrong: ['Ada', 'guest Ada', 'undefined'],
        why: 'Without zone.js, resolving a promise does not trigger a check. Code that assigned plain fields from `fetch` or promises worked with zones but needs signals in zoneless apps.',
      },
      {
        key: 'mark-for-check',
        code: `import { ChangeDetectorRef, Component, inject } from '@angular/core';

@Component({ selector: 'app-root', template: '<p>{{ status }}</p>' })
export class App {
  private readonly cdr = inject(ChangeDetectorRef);
  status = 'loading';
  constructor() {
    setTimeout(() => {
      this.status = 'done';
      this.cdr.markForCheck();
    }, 10);
  }
}`,
        correct: 'done',
        wrong: ['loading', 'loading done', 'status'],
        why: '`markForCheck()` marks the view dirty and, in a zoneless app, schedules change detection. It works, but a signal says the same thing with less code.',
      },
    ],
  ),
  ...renderFamily(
    'ng-change-detection-on-push',
    4,
    'An `OnPush` child is refreshed when an input gets a new value, not when an object is changed in place.',
    [
      {
        key: 'mutation',
        code: `import { Component, input } from '@angular/core';

@Component({ selector: 'app-card', template: '<p>{{ user().name }}</p>' })
export class Card {
  readonly user = input.required<{ name: string }>();
}

@Component({
  selector: 'app-root',
  imports: [Card],
  template: '<button (click)="rename()">Rename</button><app-card [user]="user" /><span>{{ user.name }}</span>',
})
export class App {
  user = { name: 'Ada' };
  rename() {
    this.user.name = 'Grace';
  }
}`,
        actions: [{ click: 'button' }],
        correct: 'Rename Ada Grace',
        wrong: ['Rename Grace Grace', 'Rename Ada Ada', 'Rename Grace Ada'],
        why: '`Card` uses the Angular 22 default, `OnPush`. The click refreshes `App`, but `user` is the same object reference, so the input did not change and `Card` is skipped.',
      },
      {
        key: 'new-object',
        code: `import { Component, input } from '@angular/core';

@Component({ selector: 'app-card', template: '<p>{{ user().name }}</p>' })
export class Card {
  readonly user = input.required<{ name: string }>();
}

@Component({
  selector: 'app-root',
  imports: [Card],
  template: '<button (click)="rename()">Rename</button><app-card [user]="user" /><span>{{ user.name }}</span>',
})
export class App {
  user = { name: 'Ada' };
  rename() {
    this.user = { ...this.user, name: 'Grace' };
  }
}`,
        actions: [{ click: 'button' }],
        correct: 'Rename Grace Grace',
        wrong: ['Rename Ada Grace', 'Rename Ada Ada', 'Rename Grace Ada'],
        why: 'A new object is a new input value, so the `OnPush` child is marked dirty and re-rendered. Immutable updates are what `OnPush` expects.',
      },
      {
        key: 'eager',
        code: `import { ChangeDetectionStrategy, Component, input } from '@angular/core';

@Component({
  selector: 'app-card',
  changeDetection: ChangeDetectionStrategy.Eager,
  template: '<p>{{ user().name }}</p>',
})
export class Card {
  readonly user = input.required<{ name: string }>();
}

@Component({
  selector: 'app-root',
  imports: [Card],
  template: '<button (click)="rename()">Rename</button><app-card [user]="user" /><span>{{ user.name }}</span>',
})
export class App {
  user = { name: 'Ada' };
  rename() {
    this.user.name = 'Grace';
  }
}`,
        actions: [{ click: 'button' }],
        correct: 'Rename Grace Grace',
        wrong: ['Rename Ada Grace', 'Rename Ada Ada', 'Rename Grace Ada'],
        why: '`Eager` components are checked whenever their parent is, so the mutated name is shown. It hides the mutation problem rather than fixing it, and costs more checks.',
      },
    ],
  ),
  ...renderFamily(
    'ng-change-detection-observables',
    3,
    'An observable value reaches the view only through something Angular watches.',
    [
      {
        key: 'async-pipe',
        code: `import { AsyncPipe } from '@angular/common';
import { Component } from '@angular/core';
import { map, timer } from 'rxjs';

@Component({ selector: 'app-root', imports: [AsyncPipe], template: '<p>{{ message$ | async }}</p>' })
export class App {
  readonly message$ = timer(10).pipe(map(() => 'ready'));
}`,
        correct: 'ready',
        wrong: ['', 'null', 'ready ready'],
        why: 'The `async` pipe subscribes, stores each value and marks the view for check, so the value appears without zone.js.',
      },
      {
        key: 'subscribe-field',
        code: `import { Component } from '@angular/core';
import { map, timer } from 'rxjs';

@Component({ selector: 'app-root', template: '<p>{{ message }}</p>' })
export class App {
  message = 'waiting';
  constructor() {
    timer(10)
      .pipe(map(() => 'ready'))
      .subscribe((m) => (this.message = m));
  }
}`,
        correct: 'waiting',
        wrong: ['ready', 'waiting ready', ''],
        why: 'Assigning a plain field in `subscribe` does not notify Angular in a zoneless app. Use `toSignal`, the `async` pipe, or set a signal in the callback.',
      },
      {
        key: 'to-signal',
        code: `import { Component } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { map, timer } from 'rxjs';

@Component({ selector: 'app-root', template: '<p>{{ message() }}</p>' })
export class App {
  readonly message = toSignal(timer(10).pipe(map(() => 'ready')), { initialValue: 'waiting' });
}`,
        correct: 'ready',
        wrong: ['waiting', 'waiting ready', ''],
        why: '`toSignal` writes each value into a signal, and the template reads it, so the change is scheduled and rendered.',
      },
    ],
  ),
  ...multiSelectFamily(
    'ng-change-detection-schedulers',
    3,
    'Zoneless Angular reacts to notifications, not to any asynchronous work.',
    [
      {
        key: 'zoneless',
        question: 'In a zoneless Angular 22 app, which of these schedule change detection?',
        options: [
          'Setting a signal that a template reads',
          'A `(click)` handler bound in a template',
          'A new value arriving through the `async` pipe',
          'Calling `ChangeDetectorRef.markForCheck()`',
          'A `setTimeout` callback that changes a plain field',
          'A resolved `fetch` that assigns a plain field',
        ],
        correct: [
          'Setting a signal that a template reads',
          'A `(click)` handler bound in a template',
          'A new value arriving through the `async` pipe',
          'Calling `ChangeDetectorRef.markForCheck()`',
        ],
        why: 'Those four notify Angular. Timers and promises are invisible to it without zone.js, so plain-field assignments there are not rendered until something else triggers a check.',
      },
      {
        key: 'on-push-child',
        question: 'Which of these cause an `OnPush` child component to be checked?',
        options: [
          'The parent passes a new object reference to one of its inputs',
          'A signal read in the child’s template changes',
          'A button inside the child’s template is clicked',
          'The parent mutates a property of an object it passed as input',
          'A service the child injected changes a plain field',
        ],
        correct: [
          'The parent passes a new object reference to one of its inputs',
          'A signal read in the child’s template changes',
          'A button inside the child’s template is clicked',
        ],
        why: 'An `OnPush` view is marked dirty by changed inputs, its own template events and signals it reads. In-place mutation and plain service fields are not noticed.',
      },
    ],
  ),
  ...blankFamily(
    'ng-change-detection-blanks',
    2,
    'The strategy is a component option; zone.js is an opt-in provider.',
    [
      {
        key: 'eager',
        prompt:
          'Complete the option so this legacy component is checked on every pass, like before Angular 22.',
        template: `import { ChangeDetectionStrategy, Component } from '@angular/core';

@Component({
  selector: 'app-legacy-grid',
  template: '<p>grid</p>',
  changeDetection: ChangeDetectionStrategy.{{blank:strategy}},
})
export class LegacyGrid {}`,
        blanks: { strategy: ['Eager', 'Default'] },
        why: '`Eager` checks the component whenever its parent is checked. `Default` is a deprecated alias for the same value.',
      },
      {
        key: 'zone',
        prompt:
          'Complete the app config so a legacy app that relies on zone.js keeps working in Angular 22.',
        template: `import { ApplicationConfig, provideZoneChangeDetection } from '@angular/core';

export const appConfig: ApplicationConfig = {
  providers: [{{blank:fn}}({ eventCoalescing: true })],
};`,
        blanks: { fn: ['provideZoneChangeDetection'] },
        why: 'Zoneless is the default; `provideZoneChangeDetection()` (with `zone.js` loaded) opts back into zone-based scheduling during a migration.',
      },
    ],
  ),
  ...scenarioFamily(
    'ng-change-detection-ng0100',
    4,
    'The development-mode check runs bindings a second time and compares.',
    [
      {
        key: 'meaning',
        scenario: 'In development, the console shows:',
        code: plain(
          "NG0100: ExpressionChangedAfterItHasBeenCheckedError: Expression has changed after it was checked. Previous value: 'false'. Current value: 'true'.",
        ),
        question: 'What does this error mean?',
        correct:
          'A binding produced a different value in the development-mode verification pass right after the check',
        wrong: [
          'The template contains a syntax error the compiler missed',
          'A signal was set inside a `computed`',
          'The production build removed a binding that the template needs',
        ],
        why: 'In development mode Angular re-checks the bindings after a pass. If a value changed in between, the view and the data disagree, and `NG0100` points to the binding. Production skips the check, so the bug just shows stale data.',
      },
      {
        key: 'child-writes-parent',
        scenario:
          'A child component’s `ngOnInit` sets `parent.title = "Edit"` on its parent component, whose template has already rendered `{{ title }}` in that pass. Development mode reports `NG0100`.',
        question: 'What is the best fix?',
        correct:
          'Make `title` a signal the child sets, or derive the title from shared state instead',
        wrong: [
          'Wrap the assignment in `setTimeout` to delay it',
          'Call `enableProdMode()` so the error disappears',
          'Move the assignment to the child’s `ngAfterViewInit`',
        ],
        why: 'Changing data the parent already rendered breaks one-way data flow. A signal tells Angular to re-render; `setTimeout` and production mode only hide the symptom.',
      },
      {
        key: 'getter',
        scenario:
          'A template binds `{{ now() }}`, where `now()` returns `new Date().toISOString()`. In development the console shows `NG0100` from time to time.',
        question: 'Why?',
        correct:
          'The method returns a new value on every call, so the verification pass sees a different value',
        wrong: [
          'Templates cannot call methods; only properties are allowed',
          'Dates must be formatted with the `date` pipe to be bound',
          'The method is called before the component is constructed',
        ],
        why: 'Bindings must be stable within one pass. Store the time in a signal updated by a timer, and bind to that.',
      },
    ],
  ),
  ...scenarioFamily(
    'ng-change-detection-migration',
    5,
    'Find code that relied on zone.js to notice changes.',
    [
      {
        key: 'third-party-callback',
        scenario:
          'After removing zone.js, a map widget’s `onMarkerClick` callback (registered with the library, not in a template) sets `this.selected = marker.name`, but the side panel does not update.',
        question: 'What is the right fix?',
        correct: 'Store `selected` in a signal and set it in the callback',
        wrong: [
          'Add `ChangeDetectionStrategy.Eager` to the side panel',
          'Call `ngOnInit()` again from the callback',
          'Run the callback inside `setTimeout`',
        ],
        why: 'Library callbacks are not template events, so nothing notifies Angular. Setting a signal does; `Eager` only changes which views are checked once a check runs.',
      },
      {
        key: 'tests',
        scenario:
          'A team migrating to zoneless finds component tests that set a plain field and then call `fixture.detectChanges()` pass, while the same flow in the browser shows stale data.',
        question: 'What does this mean?',
        correct:
          'The tests force a check that the app never gets; the component must notify Angular, for example with a signal',
        wrong: [
          'Test runners always use zone.js, so the browser is misconfigured',
          '`detectChanges()` is broken in zoneless apps and should be removed',
          'The browser caches templates and needs a hard reload',
        ],
        why: 'Calling `detectChanges()` manually hides missing notifications. Prefer `await fixture.whenStable()` and signals, so tests exercise the same scheduling as the app.',
      },
      {
        key: 'heavy-list',
        scenario:
          'A dashboard has 2,000 rows. Profiling shows every row being checked each time one row’s status changes, because the row component sets `changeDetection: ChangeDetectionStrategy.Eager`.',
        question: 'What is the most effective change?',
        correct: 'Remove `Eager` (use `OnPush`), and pass rows as immutable objects or signals',
        wrong: [
          'Call `detectChanges()` on every row after each update',
          'Wrap each row in `@defer` so it is checked later',
          'Switch the app back to zone.js change detection',
        ],
        why: 'With `OnPush`, only rows whose inputs or signals changed are checked. That requires new references for changed rows instead of mutating them in place.',
      },
    ],
  ),
];
