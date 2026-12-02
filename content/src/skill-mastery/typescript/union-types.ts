import type { QuestionSource } from '@pracstack/content-model';
import { text, ts } from '../helpers';

export const unionTypesQuestions: readonly QuestionSource[] = [
  {
    id: 'ts-unions-assignable-values',
    version: 1,
    difficulty: 1,
    format: 'multiple-choice',
    prompt: text('Which value can not be assigned to `id`?'),
    code: ts('let id: string | number;'),
    options: [
      { id: 'a', text: '`42`' },
      { id: 'b', text: "`'abc'`" },
      { id: 'c', text: '`true`' },
      { id: 'd', text: '`-1`' },
    ],
    selection: 'single',
    answer: { correct: ['c'] },
    hints: ['A union accepts a value of any one of its member types.'],
    explanation: text(
      '`string | number` accepts strings and numbers. `true` is a `boolean`, which is not in the union.',
    ),
  },
  {
    id: 'ts-unions-assignable-values-v2',
    family: 'ts-unions-assignable-values',
    version: 1,
    difficulty: 1,
    format: 'multiple-choice',
    prompt: text('Which value can not be assigned to `done`?'),
    code: ts('let done: boolean | null;'),
    options: [
      { id: 'a', text: '`null`' },
      { id: 'b', text: '`false`' },
      { id: 'c', text: '`true`' },
      { id: 'd', text: '`0`' },
    ],
    selection: 'single',
    answer: { correct: ['d'] },
    hints: ['A union accepts a value of any one of its member types, and nothing else.'],
    explanation: text(
      '`boolean | null` accepts `true`, `false` and `null`. `0` is a `number`, which is not in the union, even though it is falsy.',
    ),
  },
  {
    id: 'ts-unions-operator',
    version: 1,
    difficulty: 2,
    format: 'fill-in-blank',
    prompt: text('Complete the parameter type so `format` accepts a string or a number.'),
    template: ts(`function format(value: string {{blank:op}} number): string {
  return String(value);
}`),
    answer: { blanks: { op: { accepted: ['|'] } } },
    hints: ['Union types combine member types with a single symbol.'],
    explanation: text('`string | number` is a union type: the value may be either type.'),
  },
  {
    id: 'ts-unions-operator-v2',
    family: 'ts-unions-operator',
    version: 1,
    difficulty: 2,
    format: 'fill-in-blank',
    prompt: text(
      'Complete the union so `result` can start empty with `null` and later hold a string.',
    ),
    template: ts(`let result: string | {{blank:type}} = null;
result = 'loaded';`),
    answer: { blanks: { type: { accepted: ['null'] } } },
    hints: ['With `strict` mode, the empty value must be listed in the union itself.'],
    explanation: text(
      '`string | null` allows both the initial `null` and the later string. Under `strictNullChecks`, `null` is not part of `string`, so it has to be added to the union.',
    ),
  },
  {
    id: 'ts-unions-literal-types',
    version: 1,
    difficulty: 3,
    format: 'multiple-choice',
    prompt: text('Which assignment compiles?'),
    code: ts("type Size = 'sm' | 'md' | 'lg';"),
    options: [
      { id: 'a', text: "`const s: Size = 'md';`" },
      { id: 'b', text: "`const s: Size = 'medium';`" },
      { id: 'c', text: "`const s: Size = 'MD';`" },
      { id: 'd', text: "`const s: Size = '';`" },
    ],
    selection: 'single',
    answer: { correct: ['a'] },
    hints: ['A string literal type matches exactly one string, including its case.'],
    explanation: text(
      '`Size` is a union of three string literal types. Only those exact strings are allowed, so `"md"` compiles and `"medium"`, `"MD"` and `""` do not.',
    ),
  },
  {
    id: 'ts-unions-literal-types-v2',
    family: 'ts-unions-literal-types',
    version: 1,
    difficulty: 3,
    format: 'multiple-choice',
    prompt: text('Which assignment compiles?'),
    code: ts("type Direction = 'up' | 'down';"),
    options: [
      { id: 'a', text: "`let s = 'up'; const d: Direction = s;`" },
      { id: 'b', text: "`const d: Direction = 'Down';`" },
      { id: 'c', text: "`const d: Direction = 'left';`" },
      { id: 'd', text: "`const d: Direction = 'down';`" },
    ],
    selection: 'single',
    answer: { correct: ['d'] },
    // The compiler confirms only d compiles.
    typeCheck: { kind: 'options-compile', prelude: "type Direction = 'up' | 'down';" },
    hints: [
      'A string literal type matches exactly one string, including its case.',
      'What type does TypeScript infer for a `let` initialized with a string?',
    ],
    explanation: text(
      'Only the exact strings `"up"` and `"down"` are allowed, so `"down"` compiles while `"Down"` and `"left"` do not. `let s = "up"` is inferred as `string`, and a `string` is not assignable to `Direction` even when its current value happens to match.',
    ),
  },
  {
    id: 'ts-unions-record-counts',
    version: 1,
    difficulty: 4,
    format: 'predict-output',
    prompt: text('What does this program print?'),
    code: ts(`type Shape = 'circle' | 'square';

const shapes: Shape[] = ['circle', 'square', 'circle'];
const counts = shapes.reduce<Record<Shape, number>>(
  (acc, shape) => ({ ...acc, [shape]: acc[shape] + 1 }),
  { circle: 0, square: 0 },
);
console.log(JSON.stringify(counts));`),
    answer: { output: '{"circle":2,"square":1}' },
    hints: ['`reduce` starts from `{ circle: 0, square: 0 }` and adds one per element.'],
    explanation: text(
      'Each element increments its own key. "circle" appears twice and "square" once. `JSON.stringify` keeps the key order of the initial object.',
    ),
  },
  {
    id: 'ts-unions-record-counts-v2',
    family: 'ts-unions-record-counts',
    version: 1,
    difficulty: 4,
    format: 'predict-output',
    prompt: text('What does this program print?'),
    code: ts(`type Level = 'info' | 'warn' | 'error';

const logs: Level[] = ['warn', 'info', 'warn', 'warn'];
const counts: Record<Level, number> = { error: 0, info: 0, warn: 0 };
for (const level of logs) counts[level]++;
console.log(JSON.stringify(counts));`),
    answer: { output: '{"error":0,"info":1,"warn":3}' },
    hints: ['`Record<Level, number>` needs a key for every member of the union, even unused ones.'],
    explanation: text(
      '"warn" appears three times and "info" once, and "error" stays at 0 because every key starts in the object literal. `JSON.stringify` follows the order the keys were written in: error, info, warn.',
    ),
  },
  {
    id: 'ts-unions-widening',
    version: 1,
    difficulty: 5,
    format: 'multiple-choice',
    prompt: text('What is the type of `config.mode`?'),
    code: ts("const config = { mode: 'dark' };"),
    options: [
      { id: 'a', text: '`string`' },
      { id: 'b', text: "`'dark'`" },
      { id: 'c', text: "`'dark' | 'light'`" },
      { id: 'd', text: '`any`' },
    ],
    selection: 'single',
    answer: { correct: ['a'] },
    hints: ['Object properties are mutable, so TypeScript widens their literal types.'],
    explanation: text(
      'Because `config.mode` could be reassigned, TypeScript widens the literal `"dark"` to `string`. Writing `{ mode: "dark" } as const` would keep the literal type `"dark"`.',
    ),
  },
  {
    id: 'ts-unions-widening-v2',
    family: 'ts-unions-widening',
    version: 1,
    difficulty: 5,
    format: 'multiple-choice',
    prompt: text('What is the type of `theme.mode`?'),
    code: ts("const theme = { mode: 'light' } as const;"),
    options: [
      { id: 'a', text: '`string`' },
      { id: 'b', text: "`'light' | 'dark'`" },
      { id: 'c', text: '`any`' },
      { id: 'd', text: "`'light'`" },
    ],
    selection: 'single',
    answer: { correct: ['d'] },
    typeCheck: {
      kind: 'type-equals',
      prelude: "const theme = { mode: 'light' } as const;",
      expression: 'theme.mode',
    },
    hints: ['`as const` makes every property `readonly`.'],
    explanation: text(
      '`as const` makes `mode` a `readonly` property, so it can never be reassigned and TypeScript keeps the literal type `"light"` instead of widening it to `string`.',
    ),
  },
];
