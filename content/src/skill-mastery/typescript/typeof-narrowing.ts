import type { QuestionSource } from '@pracstack/content-model';
import { text, ts } from '../helpers';

export const typeofNarrowingQuestions: readonly QuestionSource[] = [
  {
    id: 'ts-narrowing-typeof-branch',
    version: 1,
    difficulty: 1,
    format: 'multiple-choice',
    prompt: text('Inside the `if` block, what is the type of `value`?'),
    code: ts(`function show(value: string | number) {
  if (typeof value === 'string') {
    // here
  }
}`),
    options: [
      { id: 'a', text: '`string`' },
      { id: 'b', text: '`number`' },
      { id: 'c', text: '`string | number`' },
      { id: 'd', text: '`unknown`' },
    ],
    selection: 'single',
    answer: { correct: ['a'] },
    hints: ['A `typeof` check narrows the union inside the branch.'],
    explanation: text(
      'The check `typeof value === "string"` narrows `string | number` to `string` inside the block.',
    ),
  },
  {
    id: 'ts-narrowing-typeof-branch-v2',
    family: 'ts-narrowing-typeof-branch',
    version: 1,
    difficulty: 1,
    format: 'multiple-choice',
    prompt: text('Inside the `else` block, what is the type of `input`?'),
    code: ts(`function read(input: string | number | boolean) {
  if (typeof input === 'boolean') {
    // ...
  } else {
    // here
  }
}`),
    options: [
      { id: 'a', text: '`boolean`' },
      { id: 'b', text: '`string | number | boolean`' },
      { id: 'c', text: '`unknown`' },
      { id: 'd', text: '`string | number`' },
    ],
    selection: 'single',
    answer: { correct: ['d'] },
    hints: ['The `else` branch gets whatever the `if` check did not match.'],
    explanation: text(
      'Narrowing works in both branches: the `if` block gets `boolean`, and the `else` block gets the remaining members, `string | number`.',
    ),
  },
  {
    id: 'ts-narrowing-typeof-number',
    version: 1,
    difficulty: 2,
    format: 'fill-in-blank',
    prompt: text('Complete the check so the function compiles.'),
    template: ts(`function double(x: number | string): number {
  if (typeof x === {{blank:kind}}) {
    return x * 2;
  }
  return Number(x) * 2;
}`),
    answer: { blanks: { kind: { accepted: ["'number'", '"number"'] } } },
    hints: ['`typeof` compares against a string such as `"string"` or `"boolean"`.'],
    explanation: text(
      'Comparing `typeof x` with the string `"number"` narrows `x` to `number`, so `x * 2` type-checks.',
    ),
  },
  {
    id: 'ts-narrowing-typeof-number-v2',
    family: 'ts-narrowing-typeof-number',
    version: 1,
    difficulty: 2,
    format: 'fill-in-blank',
    prompt: text('Complete the check so the function compiles.'),
    template: ts(`function shout(x: string | number): string {
  if (typeof x === {{blank:kind}}) {
    return x.toUpperCase() + '!';
  }
  return x.toFixed(0) + '!';
}`),
    answer: { blanks: { kind: { accepted: ["'string'", '"string"'] } } },
    hints: ['Which member of the union has a `toUpperCase` method?'],
    explanation: text(
      'Comparing `typeof x` with `"string"` narrows `x` to `string` in the `if` block, and to `number` after it, so both `toUpperCase` and `toFixed` type-check.',
    ),
  },
  {
    id: 'ts-narrowing-truthiness',
    version: 1,
    difficulty: 3,
    format: 'predict-output',
    prompt: text('What does this program print?'),
    code: ts(`function describe(value: string | number | null): string {
  if (!value) return 'empty';
  return typeof value === 'number' ? 'number' : 'text';
}
console.log([describe(0), describe('a'), describe(null), describe(7)].join(','));`),
    answer: { output: 'empty,text,empty,number' },
    hints: ['Which values are falsy in JavaScript?'],
    explanation: text(
      '`0`, `""` and `null` are all falsy, so `describe(0)` returns `"empty"` even though `0` is a number. Truthiness checks can narrow away more than you intend.',
    ),
  },
  {
    id: 'ts-narrowing-truthiness-v2',
    family: 'ts-narrowing-truthiness',
    version: 1,
    difficulty: 3,
    format: 'predict-output',
    prompt: text('What does this program print?'),
    code: ts(`function label(name: string | undefined): string {
  if (name) return name.toUpperCase();
  return name === '' ? 'blank' : 'missing';
}
console.log([label('ann'), label(''), label(undefined), label('0')].join(','));`),
    answer: { output: 'ANN,blank,missing,0' },
    hints: [
      'Only the empty string is falsy; any other string is truthy, whatever it contains.',
      'After `if (name)`, `name` can still be `""` or `undefined`.',
    ],
    explanation: text(
      '`"ann"` is truthy and is upper-cased. `""` and `undefined` are both falsy, so they reach the second line, which tells them apart. `"0"` is a non-empty string, so it is truthy even though the number `0` is falsy.',
    ),
  },
  {
    id: 'ts-narrowing-typeof-null',
    version: 1,
    difficulty: 4,
    format: 'multiple-choice',
    prompt: text('Why does TypeScript report an error on `x.length`?'),
    code: ts(`function len(x: string[] | null): number {
  if (typeof x === 'object') {
    return x.length;
  }
  return 0;
}`),
    options: [
      { id: 'a', text: '`typeof null` is `"object"`, so `x` is still `string[] | null`' },
      { id: 'b', text: 'Arrays have `typeof` equal to `"array"`' },
      { id: 'c', text: '`length` does not exist on arrays' },
      { id: 'd', text: '`typeof` cannot be used with arrays' },
    ],
    selection: 'single',
    answer: { correct: ['a'] },
    hints: ['Try `typeof null` in a console.'],
    explanation: text(
      'Both arrays and `null` have `typeof` equal to `"object"`, so the check does not remove `null`. Use `x !== null` or `Array.isArray(x)` instead.',
    ),
  },
  {
    id: 'ts-narrowing-typeof-null-v2',
    family: 'ts-narrowing-typeof-null',
    version: 1,
    difficulty: 4,
    format: 'multiple-choice',
    prompt: text('What does `kind(null)` return?'),
    code: ts(`function kind(x: unknown): string {
  if (typeof x === 'object') return 'object';
  if (x === null) return 'null';
  return typeof x;
}`),
    options: [
      { id: 'a', text: "`'null'`" },
      { id: 'b', text: "`'undefined'`" },
      { id: 'c', text: "`'object'`" },
      { id: 'd', text: 'It throws a `TypeError`' },
    ],
    selection: 'single',
    answer: { correct: ['c'] },
    hints: ['Which check runs first, and what is `typeof null`?'],
    explanation: text(
      '`typeof null` is `"object"`, so `null` is caught by the first check and the `x === null` line is never reached for it. Check for `null` before checking for objects.',
    ),
  },
  {
    id: 'ts-narrowing-pad',
    version: 1,
    difficulty: 5,
    format: 'predict-output',
    prompt: text('What does this program print?'),
    code: ts(`function pad(value: string | number): string {
  if (typeof value === 'number') {
    return value.toFixed(1);
  }
  return value.padStart(4, '*');
}
console.log(pad(3), pad('ab'), pad(2.25));`),
    answer: { output: '3.0 **ab 2.3' },
    hints: [
      'Numbers take the first branch; strings the second.',
      '`toFixed(1)` rounds to one decimal place.',
    ],
    explanation: text(
      'Numbers are formatted with one decimal place: `3` becomes `"3.0"` and `2.25` rounds to `"2.3"`. The string `"ab"` is padded on the left to length 4.',
    ),
  },
  {
    id: 'ts-narrowing-pad-v2',
    family: 'ts-narrowing-pad',
    version: 1,
    difficulty: 5,
    format: 'predict-output',
    prompt: text('What does this program print?'),
    code: ts(`function fmt(value: string | number | boolean): string {
  if (typeof value === 'boolean') return value ? 'yes' : 'no';
  if (typeof value === 'number') return value.toFixed(2);
  return value.trim().slice(0, 3);
}
console.log(fmt(1.005), fmt('  hello '), fmt(false));`),
    answer: { output: '1.00 hel no' },
    hints: [
      'Each `typeof` check removes one member of the union for the lines after it.',
      '`1.005` cannot be stored exactly in binary floating point.',
    ],
    explanation: text(
      '`1.005` is stored as slightly less than 1.005, so `toFixed(2)` gives `"1.00"`. The string is trimmed to `"hello"` and cut to its first three characters, and `false` becomes `"no"`.',
    ),
  },
];
