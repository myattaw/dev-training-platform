import type { QuestionSource } from '@pracstack/content-model';
import { text, ts } from '../helpers';

export const primitiveTypesQuestions: readonly QuestionSource[] = [
  {
    id: 'ts-primitives-inferred-number',
    version: 1,
    difficulty: 1,
    format: 'multiple-choice',
    prompt: text('What type does TypeScript infer for `count`?'),
    code: ts('let count = 5;'),
    options: [
      { id: 'a', text: '`number`' },
      { id: 'b', text: '`Number`' },
      { id: 'c', text: '`int`' },
      { id: 'd', text: '`any`' },
    ],
    selection: 'single',
    answer: { correct: ['a'] },
    hints: ['TypeScript has a single primitive type for all numbers, written in lower case.'],
    explanation: text(
      'TypeScript infers `number` from the initial value. There is no separate integer type, and the capitalized `Number` is the wrapper object type, which you should almost never use.',
    ),
  },
  {
    id: 'ts-primitives-inferred-number-v2',
    family: 'ts-primitives-inferred-number',
    version: 1,
    difficulty: 1,
    format: 'multiple-choice',
    prompt: text('What type does TypeScript infer for `title`?'),
    code: ts("let title = 'Intro';"),
    options: [
      { id: 'a', text: '`String`' },
      { id: 'b', text: "`'Intro'`" },
      { id: 'c', text: '`string`' },
      { id: 'd', text: '`any`' },
    ],
    selection: 'single',
    answer: { correct: ['c'] },
    typeCheck: { kind: 'type-equals', prelude: "let title = 'Intro';", expression: 'title' },
    hints: [
      'A `let` variable can be reassigned later, so its type is not limited to this one value.',
    ],
    explanation: text(
      'A `let` initialized with a string is inferred as the primitive `string`, so it can later hold any other string. `const` would keep the literal type `"Intro"`, and the capitalized `String` is the wrapper object type.',
    ),
  },
  {
    id: 'ts-primitives-boolean-annotation',
    version: 1,
    difficulty: 2,
    format: 'fill-in-blank',
    prompt: text('Complete the type annotation.'),
    template: ts('let isDone: {{blank:type}} = false;'),
    answer: { blanks: { type: { accepted: ['boolean'] } } },
    hints: ['`true` and `false` belong to this primitive type.'],
    explanation: text('`false` is a `boolean`. Primitive type names are written in lower case.'),
  },
  {
    id: 'ts-primitives-boolean-annotation-v2',
    family: 'ts-primitives-boolean-annotation',
    version: 1,
    difficulty: 2,
    format: 'fill-in-blank',
    prompt: text('Complete the type annotation.'),
    template: ts('let price: {{blank:type}} = 19.99;'),
    answer: { blanks: { type: { accepted: ['number'] } } },
    hints: ['Whole numbers and decimals share one primitive type.'],
    explanation: text(
      '`19.99` is a `number`. TypeScript has no separate type for decimals or integers.',
    ),
  },
  {
    id: 'ts-primitives-typeof-values',
    version: 1,
    difficulty: 3,
    format: 'predict-output',
    prompt: text('What does this program print?'),
    code: ts(`const kinds = [typeof 42, typeof 'hi', typeof true, typeof undefined];
console.log(kinds.join(' '));`),
    answer: { output: 'number string boolean undefined' },
    hints: ['At runtime, `typeof` returns a string naming the JavaScript type.'],
    explanation: text(
      'The runtime `typeof` operator returns `"number"`, `"string"`, `"boolean"` and `"undefined"` for these values.',
    ),
  },
  {
    id: 'ts-primitives-typeof-values-v2',
    family: 'ts-primitives-typeof-values',
    version: 1,
    difficulty: 3,
    format: 'predict-output',
    prompt: text('What does this program print?'),
    code: ts(`const values: unknown[] = [null, [1, 2], () => 1, 10n];
console.log(values.map((v) => typeof v).join(' '));`),
    answer: { output: 'object object function bigint' },
    hints: [
      '`typeof` has no separate result for `null` or for arrays.',
      'A number literal ending in `n` is a `bigint`.',
    ],
    explanation: text(
      '`typeof null` is `"object"` (a long-standing JavaScript quirk), arrays are objects, functions report `"function"`, and `10n` is a `bigint`.',
    ),
  },
  {
    id: 'ts-primitives-strict-assignments',
    version: 1,
    difficulty: 4,
    format: 'multiple-choice',
    prompt: text('With `strict` mode enabled, which declarations compile? Select all that apply.'),
    options: [
      { id: 'a', text: '`let n: number = null;`' },
      { id: 'b', text: '`let u: undefined = undefined;`' },
      { id: 'c', text: '`let s: string = String(1);`' },
      { id: 'd', text: "`let b: boolean = 'true';`" },
    ],
    selection: 'multiple',
    answer: { correct: ['b', 'c'] },
    // The compiler confirms exactly b and c compile.
    typeCheck: { kind: 'options-compile' },
    hints: [
      'Under `strictNullChecks`, `null` is its own type.',
      '`String(value)` always returns a string.',
    ],
    explanation: text(
      '`null` is not assignable to `number` under `strictNullChecks`, and the string `"true"` is not a `boolean`. `undefined` is a valid value of type `undefined`, and `String(1)` returns a `string`.',
    ),
  },
  {
    id: 'ts-primitives-strict-assignments-v2',
    family: 'ts-primitives-strict-assignments',
    version: 1,
    difficulty: 4,
    format: 'multiple-choice',
    prompt: text('With `strict` mode enabled, which declarations compile? Select all that apply.'),
    options: [
      { id: 'a', text: '`let s: string = undefined;`' },
      { id: 'b', text: "`let n: number = Number('5');`" },
      { id: 'c', text: '`let flag: boolean = 0;`' },
      { id: 'd', text: '`let big: bigint = 5n;`' },
    ],
    selection: 'multiple',
    answer: { correct: ['b', 'd'] },
    // The compiler confirms exactly b and d compile.
    typeCheck: { kind: 'options-compile' },
    hints: [
      'Under `strictNullChecks`, `undefined` is its own type.',
      'TypeScript does not treat `0` and `1` as booleans.',
    ],
    explanation: text(
      '`undefined` is not assignable to `string` under `strictNullChecks`, and `0` is a `number`, not a `boolean`. `Number(value)` always returns a `number`, and `5n` is a `bigint` literal.',
    ),
  },
  {
    id: 'ts-primitives-floating-point',
    version: 1,
    difficulty: 5,
    format: 'predict-output',
    prompt: text('What does this program print?'),
    code: ts(`const sum = 0.1 + 0.2;
console.log(sum === 0.3, sum.toFixed(2) === '0.30');`),
    answer: { output: 'false true' },
    hints: ['`number` is a 64-bit floating-point value.'],
    explanation: text(
      '`0.1 + 0.2` is `0.30000000000000004` in binary floating point, so it is not exactly `0.3`. Rounding with `toFixed(2)` gives the string `"0.30"`.',
    ),
  },
  {
    id: 'ts-primitives-floating-point-v2',
    family: 'ts-primitives-floating-point',
    version: 1,
    difficulty: 5,
    format: 'predict-output',
    prompt: text('What does this program print?'),
    code: ts(`const max = Number.MAX_SAFE_INTEGER;
console.log(max + 1 === max + 2, Number.isSafeInteger(max + 1));`),
    answer: { output: 'true false' },
    hints: [
      '`Number.MAX_SAFE_INTEGER` is 2^53 - 1.',
      'Above 2^53, not every integer can be stored in a 64-bit float.',
    ],
    explanation: text(
      '`max + 1` is 2^53, which is exact, but 2^53 + 1 cannot be represented and rounds to 2^53, so both sides are equal. 2^53 is already past the safe range, so `isSafeInteger` returns `false`. Use `bigint` for larger whole numbers.',
    ),
  },
];
