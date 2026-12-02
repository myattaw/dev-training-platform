import type { QuestionSource } from '@pracstack/content-model';
import { text, ts } from '../helpers';

export const discriminatedUnionsQuestions: readonly QuestionSource[] = [
  {
    id: 'ts-discriminated-literal-tag',
    version: 1,
    difficulty: 1,
    format: 'multiple-choice',
    prompt: text('What is the type of the `kind` property in this object type?'),
    code: ts("type Circle = { kind: 'circle'; radius: number };"),
    options: [
      { id: 'a', text: "The literal type `'circle'`" },
      { id: 'b', text: '`string`' },
      { id: 'c', text: '`any`' },
      { id: 'd', text: '`Circle`' },
    ],
    selection: 'single',
    answer: { correct: ['a'] },
    hints: ['In a type annotation, a string in quotes is a literal type.'],
    explanation: text(
      '`kind: "circle"` declares a property whose only allowed value is the string `"circle"`.',
    ),
  },
  {
    id: 'ts-discriminated-literal-tag-v2',
    family: 'ts-discriminated-literal-tag',
    version: 1,
    difficulty: 1,
    format: 'multiple-choice',
    prompt: text('What is the type of `reply.success`?'),
    code: ts(`type Success = { success: true; data: string };
declare const reply: Success;`),
    options: [
      { id: 'a', text: '`boolean`' },
      { id: 'b', text: '`true`' },
      { id: 'c', text: '`any`' },
      { id: 'd', text: '`Success`' },
    ],
    selection: 'single',
    answer: { correct: ['b'] },
    typeCheck: {
      kind: 'type-equals',
      prelude: `type Success = { success: true; data: string };
declare const reply: Success;`,
      expression: 'reply.success',
    },
    hints: ['`true` and `false` can be used as types on their own, not only as values.'],
    explanation: text(
      'In a type, `true` is the boolean literal type whose only value is `true`. It is narrower than `boolean`, which is `true | false`, and that is what lets it serve as a discriminant.',
    ),
  },
  {
    id: 'ts-discriminated-definition',
    version: 1,
    difficulty: 2,
    format: 'multiple-choice',
    prompt: text('What makes `Result` a discriminated union?'),
    code: ts(`type Result =
  | { ok: true; value: number }
  | { ok: false; error: string };`),
    options: [
      { id: 'a', text: 'Every member has a shared property (`ok`) with a different literal type' },
      { id: 'b', text: 'Both members are object types' },
      { id: 'c', text: 'It uses the `|` operator' },
      { id: 'd', text: 'The members have different numbers of properties' },
    ],
    selection: 'single',
    answer: { correct: ['a'] },
    hints: ['Think about how TypeScript can tell the members apart.'],
    explanation: text(
      'The shared `ok` property has a distinct literal type in each member, so checking it tells TypeScript exactly which member you have.',
    ),
  },
  {
    id: 'ts-discriminated-definition-v2',
    family: 'ts-discriminated-definition',
    version: 1,
    difficulty: 2,
    format: 'multiple-choice',
    prompt: text('Which of these types is a discriminated union?'),
    options: [
      { id: 'a', text: '`{ type: string; body: string } | { type: string; url: string }`' },
      { id: 'b', text: '`{ body: string } | { url: string }`' },
      { id: 'c', text: "`{ type: 'text'; body: string } | { type: 'image'; url: string }`" },
      { id: 'd', text: '`string | number`' },
    ],
    selection: 'single',
    answer: { correct: ['c'] },
    hints: ['The members need a common property whose type is a different literal in each member.'],
    explanation: text(
      'Only the `"text"` / `"image"` union has a shared `type` property with a distinct literal type per member. A `type: string` tag cannot tell the members apart, and a union with no common property has nothing to switch on.',
    ),
  },
  {
    id: 'ts-discriminated-switch-tag',
    version: 1,
    difficulty: 3,
    format: 'fill-in-blank',
    prompt: text('Complete the `switch` so each branch can use the right properties.'),
    template: ts(`type Shape =
  | { kind: 'circle'; radius: number }
  | { kind: 'square'; side: number };

function area(shape: Shape): number {
  switch (shape.{{blank:tag}}) {
    case 'circle':
      return Math.PI * shape.radius ** 2;
    case 'square':
      return shape.side ** 2;
  }
}`),
    answer: { blanks: { tag: { accepted: ['kind'] } } },
    hints: ['Switch on the property whose type differs between the members.'],
    explanation: text(
      'Switching on the discriminant `kind` narrows `shape` in each `case`, so `radius` and `side` are available where they exist.',
    ),
  },
  {
    id: 'ts-discriminated-switch-tag-v2',
    family: 'ts-discriminated-switch-tag',
    version: 1,
    difficulty: 3,
    format: 'fill-in-blank',
    prompt: text('Complete the check so `p.last4` can be used inside the `if` block.'),
    template: ts(`type Payment =
  | { method: 'card'; last4: string }
  | { method: 'cash' };

function receipt(p: Payment): string {
  if (p.method === {{blank:tag}}) {
    return \`card ending \${p.last4}\`;
  }
  return 'paid in cash';
}`),
    answer: { blanks: { tag: { accepted: ["'card'", '"card"'] } } },
    hints: ['Compare the discriminant with the literal of the member that has `last4`.'],
    explanation: text(
      'Comparing `p.method` with `"card"` narrows `p` to the card member, the only one with a `last4` property.',
    ),
  },
  {
    id: 'ts-discriminated-describe-events',
    version: 1,
    difficulty: 4,
    format: 'predict-output',
    prompt: text('What does this program print?'),
    code: ts(`type UiEvent =
  | { type: 'click'; x: number; y: number }
  | { type: 'key'; key: string };

function describe(e: UiEvent): string {
  switch (e.type) {
    case 'click':
      return \`click@\${e.x},\${e.y}\`;
    case 'key':
      return \`key:\${e.key}\`;
  }
}

const events: UiEvent[] = [
  { type: 'key', key: 'A' },
  { type: 'click', x: 1, y: 2 },
];
console.log(events.map(describe).join(' | '));`),
    answer: { output: 'key:A | click@1,2' },
    hints: ['Each event is described by its own `case`.'],
    explanation: text(
      'The key event prints `key:A` and the click event prints `click@1,2`, joined with `" | "`.',
    ),
  },
  {
    id: 'ts-discriminated-describe-events-v2',
    family: 'ts-discriminated-describe-events',
    version: 1,
    difficulty: 4,
    format: 'predict-output',
    prompt: text('What does this program print?'),
    code: ts(`type Area =
  | { kind: 'rect'; w: number; h: number }
  | { kind: 'circle'; r: number };

function size(a: Area): number {
  switch (a.kind) {
    case 'rect':
      return a.w * a.h;
    case 'circle':
      return Math.round(Math.PI * a.r ** 2);
  }
}

const areas: Area[] = [
  { kind: 'circle', r: 2 },
  { kind: 'rect', w: 3, h: 4 },
  { kind: 'circle', r: 1 },
];
const sizes = areas.map(size);
console.log(sizes.join(' + '), '=', sizes.reduce((t, n) => t + n, 0));`),
    answer: { output: '13 + 12 + 3 = 28' },
    hints: [
      'Each element is measured by its own `case`.',
      '`Math.round` rounds the circle areas to whole numbers.',
    ],
    explanation: text(
      'The circles give `Math.round(12.57)` = 13 and `Math.round(3.14)` = 3, and the rectangle gives 3 × 4 = 12. `console.log` separates its arguments with spaces.',
    ),
  },
  {
    id: 'ts-discriminated-exhaustive-never',
    version: 1,
    difficulty: 5,
    format: 'multiple-choice',
    prompt: text('What does TypeScript report for this function?'),
    code: ts(`type Status = 'idle' | 'loading' | 'done';

function label(s: Status): string {
  switch (s) {
    case 'idle':
      return 'Idle';
    case 'loading':
      return 'Loading';
    default: {
      const unreachable: never = s;
      return unreachable;
    }
  }
}`),
    options: [
      { id: 'a', text: "An error: type `'done'` is not assignable to type `never`" },
      { id: 'b', text: 'No error' },
      { id: 'c', text: 'An error: `s` is possibly `undefined`' },
      { id: 'd', text: 'An error: the function lacks a return statement' },
    ],
    selection: 'single',
    answer: { correct: ['a'] },
    hints: ['Which value of `Status` can reach the `default` branch?'],
    explanation: text(
      'The `"done"` case is missing, so `s` has type `"done"` in the `default` branch, and `"done"` is not assignable to `never`. This is the exhaustiveness-check pattern: the error points you at the unhandled case.',
    ),
  },
  {
    id: 'ts-discriminated-exhaustive-never-v2',
    family: 'ts-discriminated-exhaustive-never',
    version: 1,
    difficulty: 5,
    format: 'multiple-choice',
    prompt: text('Does this code compile with `strict` mode?'),
    code: ts(`type Msg =
  | { type: 'ping' }
  | { type: 'data'; payload: string }
  | { type: 'close'; code: number };

function handle(msg: Msg): string {
  switch (msg.type) {
    case 'ping':
      return 'pong';
    case 'data':
      return msg.payload;
    case 'close':
      return \`closed \${msg.code}\`;
    default: {
      const unreachable: never = msg;
      return unreachable;
    }
  }
}`),
    options: [
      { id: 'a', text: 'No: `msg` is not assignable to `never` in the `default` branch' },
      { id: 'b', text: 'No: the function lacks an ending return statement' },
      { id: 'c', text: 'Yes' },
      { id: 'd', text: 'No: `payload` does not exist on type `Msg`' },
    ],
    selection: 'single',
    answer: { correct: ['c'] },
    typeCheck: { kind: 'compiles' },
    hints: ['After the three `case`s, which members of `Msg` are left for `default`?'],
    explanation: text(
      'Every member of `Msg` has its own `case`, so `msg` is narrowed to `never` in `default` and the assignment is allowed. Each `case` also narrows `msg`, so `payload` and `code` are available. Adding a fourth member later would turn the `never` line into an error.',
    ),
  },
];
