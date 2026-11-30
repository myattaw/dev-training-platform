import type { LessonSource } from '@pracstack/content-model';
import { doc, fragment, ts } from '../helpers';

const VERSIONS = 'TypeScript 5.5 and later (written for TypeScript 6.0 with `strict` enabled)';

export const typescriptLessons: readonly LessonSource[] = [
  // ------------------------------------------------------------------ Primitive types
  {
    skillId: 'ts-primitive-types',
    version: 1,
    versions: VERSIONS,
    summary:
      'The primitive types (`string`, `number`, `boolean`, `null`, `undefined` and friends) are the vocabulary every other TypeScript type is built from, so knowing how they are written, inferred and checked prevents most beginner errors.',
    objectives: [
      'Annotate variables with the lowercase primitive types and know when inference makes the annotation unnecessary.',
      'Predict whether TypeScript infers a general type such as `number` or a literal type such as `42`.',
      'Explain how `strict` mode treats `null` and `undefined`, and handle possibly missing values with `??` and checks.',
      'Use the runtime `typeof` operator and know the values it returns, including its quirks.',
      'Avoid the classic `number` pitfalls: floating-point rounding, `NaN` and text conversion.',
    ],
    introduction: [
      {
        kind: 'paragraph',
        text: 'JavaScript has seven primitive kinds of value, and TypeScript names each with a lowercase type: `string`, `number`, `boolean`, `bigint`, `symbol`, `null` and `undefined`. You will use the first three constantly, and `null` and `undefined` whenever a value may be missing.',
      },
      {
        kind: 'paragraph',
        text: 'You can write a type after a colon (an annotation), but most of the time you do not need to: TypeScript infers the type from the initial value. The inferred type then guards every later assignment.',
      },
      {
        kind: 'code',
        caption: 'Annotation and inference side by side.',
        code: ts(
          `let title: string = 'Quarterly report'; // annotated
let pageCount = 12; // inferred: number
let published = false; // inferred: boolean
const edition = 3; // inferred: the literal type 3

pageCount = pageCount + 1;
published = true;
console.log(typeof title, typeof pageCount, typeof published, edition);`,
          'string number boolean 3',
        ),
      },
      {
        kind: 'paragraph',
        text: 'Notice the difference between `let` and `const`. A `let` variable can be reassigned, so TypeScript widens its type to the general primitive (`number`). A `const` can never change, so TypeScript keeps the exact value as a literal type (`3`). The literal type is still a `number`, so it can be used anywhere a `number` is expected.',
      },
      {
        kind: 'paragraph',
        text: 'With `strict` enabled (the default in new projects), `strictNullChecks` is on: `null` and `undefined` are separate types, and a variable accepts them only if its type says so, for example `string | null`. This is the single biggest safety feature of the type checker, because it turns "cannot read properties of undefined" crashes into compile errors.',
      },
      {
        kind: 'note',
        tone: 'warning',
        text: 'Always use the lowercase names. `String`, `Number` and `Boolean` with a capital letter are the types of the rarely used wrapper objects (created with `new Number(5)`), not the primitives.',
      },
    ],
    concepts: [
      {
        term: 'One number type',
        text: '`number` is a 64-bit floating-point value, the same as JavaScript. There is no `int`, `float` or `double`: `7`, `-0.5`, `Infinity` and even `NaN` are all of type `number`. For integers larger than `Number.MAX_SAFE_INTEGER`, use `bigint` literals such as `10n`.',
      },
      {
        term: 'Inference and widening',
        text: 'TypeScript infers a type from the initializer. For `let` it widens literals to their primitive (`let city = "Rome"` is a `string`); for `const` primitives it keeps the literal (`const city = "Rome"` has type `"Rome"`). Object properties and array elements can change, so they are widened too, even inside a `const`.',
        code: ts(`const port = 8080; // type: 8080
let retries = 3; // type: number
const server = { host: 'localhost', secure: false }; // { host: string; secure: boolean }
const sizes = [1, 2, 3]; // number[]
const fixedSizes = [1, 2, 3] as const; // readonly [1, 2, 3]

retries = port;
server.host = 'example.com';
sizes.push(fixedSizes[0]);`),
      },
      {
        term: '`null` and `undefined` under strict mode',
        text: 'With `strictNullChecks`, a `string` can never hold `null` or `undefined`. Write a union such as `string | undefined` when a value may be missing, then deal with the missing case before use: compare with `===`, supply a fallback with `??`, or read through `?.` (which produces `undefined` instead of throwing).',
      },
      {
        term: 'Runtime `typeof`',
        text: 'In an expression, `typeof value` runs in JavaScript and returns one of eight strings: `"string"`, `"number"`, `"bigint"`, `"boolean"`, `"symbol"`, `"undefined"`, `"object"` or `"function"`. Two quirks matter: `typeof null` is `"object"` (a bug kept for compatibility), and arrays are also `"object"`.',
      },
      {
        term: 'Arrays of primitives',
        text: 'An array of numbers is written `number[]` or, equivalently, `Array<number>`. Add `readonly` (`readonly number[]`) when the code should not change the array.',
      },
    ],
    syntax: [
      {
        title: 'Annotations',
        code: fragment(
          'typescript',
          `let name: string = 'Lin';
let total: number = 0;
let active: boolean = true;
let middleName: string | null = null;   // may be missing
let ids: number[] = [];                 // or Array<number>
let big: bigint = 9007199254740993n;`,
        ),
        text: 'The annotation goes after the variable name and a colon. Leave it out when the initializer already says what you mean.',
      },
    ],
    examples: [
      {
        title: 'What `typeof` returns at runtime',
        goal: 'See the string `typeof` produces for each kind of value, including the surprising ones.',
        code: ts(
          `const samples: unknown[] = ['42', 42, 42n, false, undefined, null, Symbol('id'), () => 0, [4, 2]];
console.log(samples.map((value) => typeof value).join(', '));`,
          'string, number, bigint, boolean, undefined, object, symbol, function, object',
        ),
        steps: [
          'The array is typed `unknown[]` so it can hold any value; `typeof` works on all of them.',
          'Primitives report their own name: `"string"`, `"number"`, `"bigint"`, `"boolean"`, `"undefined"` and `"symbol"`.',
          'Functions report `"function"`, even though they are objects.',
          '`null` and the array both report `"object"`. To test for them, use `value === null` and `Array.isArray(value)` instead.',
        ],
      },
      {
        title: 'A value that may be missing',
        goal: 'Look up a discount that may not exist and handle the missing case without a crash.',
        code: ts(
          `const discounts: { [code: string]: number } = { SPRING: 10, WELCOME: 15 };

function findDiscount(code: string): number | undefined {
  return discounts[code];
}

const known = findDiscount('WELCOME');
const missing = findDiscount('NOPE');

console.log(known ?? 0, missing ?? 0);
console.log(missing === undefined ? 'no discount' : \`\${missing}% off\`);`,
          '15 0\nno discount',
        ),
        steps: [
          'The return type `number | undefined` tells every caller that the discount may be absent.',
          'Using `missing` directly in arithmetic (`missing * 2`) would be a compile error under `strict`: it is possibly `undefined`.',
          '`??` gives a fallback only for `null` and `undefined`, so a real discount of `0` would be kept.',
          'An explicit `=== undefined` check narrows the type, so the template literal in the other branch is known to use a `number`.',
        ],
      },
      {
        title: 'Floating point and text conversion',
        goal: 'Understand why decimal arithmetic and parsing behave as they do.',
        code: ts(
          `const subtotal = 0.7 + 0.1;
console.log(subtotal);
console.log(subtotal === 0.8, Math.abs(subtotal - 0.8) < Number.EPSILON);
console.log(subtotal.toFixed(2));

console.log(Number('3.5'), Number('3.5 kg'), parseFloat('3.5 kg'), Number('  '));
const bad = Number('abc');
console.log(bad === bad, Number.isNaN(bad));`,
          '0.7999999999999999\nfalse true\n0.80\n3.5 NaN 3.5 0\nfalse true',
        ),
        steps: [
          'Binary floating point cannot store `0.7` or `0.1` exactly, so their sum is a tiny bit below `0.8`.',
          'Compare decimals with a tolerance such as `Number.EPSILON`, or round for display with `toFixed`, which returns a string.',
          '`Number(text)` converts the whole string or gives `NaN`; `parseFloat` and `parseInt` read a leading number and stop at the first invalid character. A blank string converts to `0`.',
          '`NaN` is never equal to anything, not even itself, so test for it with `Number.isNaN`.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Using the capitalized wrapper types',
        text: '`Number`, `String` and `Boolean` describe wrapper objects. They accept primitives, but a primitive type does not accept them, which leads to confusing errors in calls. Annotate with `number`, `string` and `boolean`.',
        wrong: fragment('typescript', 'let quantity: Number = 4;'),
        right: ts('let quantity: number = 4;\nquantity += 1;'),
      },
      {
        title: 'Looking for an integer type',
        text: 'Developers coming from Java or C# write `int` or `float` and get "cannot find name". TypeScript has only `number` (plus `bigint` for very large integers). If a value must be a whole number, check it with `Number.isInteger` at runtime.',
      },
      {
        title: 'Assigning `null` to a type that does not allow it',
        text: 'Under `strict`, `null` and `undefined` are not part of `string` or `number`. Put them in the type when the value can really be missing, and handle the missing case where it is used.',
        wrong: fragment(
          'typescript',
          'let nickname: string = null; // error under strictNullChecks',
        ),
        right: ts(`let nickname: string | null = null;
const shown = nickname ?? 'anonymous';
nickname = shown.toUpperCase();`),
      },
      {
        title: 'Silencing the checker with `!`',
        text: 'The non-null assertion `value!` tells the compiler a value is defined without checking anything at runtime. If you are wrong, the crash simply moves to runtime. Prefer a check, a `??` fallback or `?.`, and keep `!` for cases you can prove.',
      },
      {
        title: 'Comparing decimals with `===`',
        text: 'Arithmetic on decimals produces rounding noise, so `===` can fail for values that look equal. Compare with a tolerance, round for display, or count in whole units (cents instead of dollars) when exact results matter.',
      },
    ],
    api: [
      {
        name: 'typeof (expression)',
        signature:
          "typeof value // 'string' | 'number' | 'bigint' | 'boolean' | 'symbol' | 'undefined' | 'object' | 'function'",
        summary: 'Runtime operator that names the kind of a value.',
      },
      {
        name: '??',
        signature: 'value ?? fallback',
        summary: 'Uses `fallback` only when `value` is `null` or `undefined`.',
      },
      {
        name: '?.',
        signature: 'value?.property',
        summary: 'Reads a property, or gives `undefined` when `value` is `null` or `undefined`.',
      },
      {
        name: 'Number / parseInt / parseFloat',
        signature: "Number('12'), parseInt('12px', 10), parseFloat('1.5em')",
        summary:
          '`Number` converts a whole string (or gives `NaN`); the parse functions read a leading number.',
      },
      {
        name: 'Number.isNaN / Number.isInteger',
        signature: 'Number.isNaN(x), Number.isInteger(x)',
        summary: 'Reliable tests for `NaN` and for whole numbers.',
      },
      {
        name: 'toFixed',
        signature: 'value.toFixed(digits): string',
        summary: 'Rounds a number to a fixed number of decimals and returns a string.',
      },
    ],
    patterns: [
      {
        title: 'Parse at the edge, trust inside',
        text: 'Values from forms, URLs and environment variables arrive as strings. Convert and validate them once, at the boundary, returning `number | null` (or throwing), so the rest of the code works with real numbers.',
        code: ts(
          `function parseQuantity(input: string): number | null {
  const value = Number(input.trim());
  return input.trim() !== '' && Number.isInteger(value) && value > 0 ? value : null;
}

const quantity = parseQuantity('3') ?? 1;
console.log(quantity, parseQuantity('2.5'), parseQuantity(''));`,
          '3 null null',
        ),
      },
      {
        title: 'Let inference do the local work',
        text: 'Annotate function parameters, return types of exported functions and empty initial values (`let names: string[] = []`). Let TypeScript infer everything else; extra annotations add noise without adding safety.',
      },
    ],
    docs: [
      doc(
        'TypeScript Handbook: Everyday Types',
        'https://www.typescriptlang.org/docs/handbook/2/everyday-types.html',
      ),
      doc(
        'TypeScript Handbook: Type Inference',
        'https://www.typescriptlang.org/docs/handbook/type-inference.html',
      ),
      doc(
        'TSConfig reference: strictNullChecks',
        'https://www.typescriptlang.org/tsconfig/#strictNullChecks',
      ),
    ],
  },

  // ------------------------------------------------------------------ Union and literal types
  {
    skillId: 'ts-union-types',
    version: 1,
    versions: VERSIONS,
    summary:
      'Union types say a value is one of several types, and literal types pin a value to exact strings or numbers, which together let you describe real data precisely and catch typos at compile time.',
    objectives: [
      'Write union types with `|` and predict which values they accept.',
      'Restrict values to a fixed set with unions of string or number literal types.',
      'Know which properties and operators are allowed on a value of a union type before narrowing.',
      'Explain when TypeScript widens literal types and keep them with an annotation or `as const`.',
      'Recognize unions that TypeScript creates for you, such as the `undefined` in the result of `find`.',
    ],
    introduction: [
      {
        kind: 'paragraph',
        text: 'A union type, written `A | B`, describes a value that is either an `A` or a `B`. A literal type is a type with exactly one value, such as `"email"` or `404`. Combine the two and you can say "one of these exact strings", which is how TypeScript models options, modes and states.',
      },
      {
        kind: 'code',
        caption:
          'A union of literals for the channel, and a union of primitives for the recipient.',
        code: ts(
          `type Channel = 'email' | 'sms' | 'push';
type Recipient = string | number; // an address, or a numeric user id

function notify(channel: Channel, to: Recipient): string {
  return \`\${channel} -> \${to}\`;
}

console.log(notify('sms', '+15550100'));
console.log(notify('push', 9001));`,
          'sms -> +15550100\npush -> 9001',
        ),
      },
      {
        kind: 'paragraph',
        text: 'Calling `notify("fax", 1)` or `notify("Email", 1)` is a compile error: literal types match exactly, including case. Your editor also offers the three channels as completions.',
      },
      {
        kind: 'paragraph',
        text: 'The cost of a union is that you can only do what every member allows. On a `string | number` you may call `toString()`, because both types have it, but not `toUpperCase()`, which only strings have. To use a member-specific feature you first narrow the value with a check, which the next skill covers in depth.',
      },
      {
        kind: 'note',
        tone: 'tip',
        text: 'Types disappear when TypeScript compiles to JavaScript. At runtime, a value of type `Channel` is an ordinary string; the union only limits which strings the compiler lets you write.',
      },
    ],
    concepts: [
      {
        term: 'Union type',
        text: '`A | B | C` accepts a value of any one member type and nothing else. A value of type `string | number` can be `"x"` or `7`, but not `true` or `[7]`.',
      },
      {
        term: 'Literal types',
        text: 'A string, number or boolean written in a type position is a literal type: `"left"`, `0`, `true`. A union of literals works like a lightweight enum that costs nothing at runtime. `boolean` itself is just `true | false`.',
      },
      {
        term: 'Shared members only',
        text: 'Before narrowing, a union exposes only the properties and methods that every member has, with the union of their types. Operators are checked the same way: `+` with a `string | number` operand is rejected because the compiler cannot tell addition from concatenation.',
      },
      {
        term: 'Widening and `as const`',
        text: 'Mutable places (a `let`, an object property, an array element) get widened types, so `{ level: "debug" }` has a `level` of type `string`, not `"debug"`. Keep the literal by annotating the variable with a type that uses the union, or by adding `as const`, which also makes the properties `readonly`.',
      },
      {
        term: 'Unions from inference',
        text: 'TypeScript builds unions for you. A conditional expression has the union of its branches, `array.find(...)` returns `T | undefined` because nothing may match, and (since TypeScript 5.5) `filter` with a callback like `(x) => x !== null` removes `null` from the element type.',
        code: ts(
          `const temperatures = [18, 22, 31, 27];
const firstHot = temperatures.find((t) => t > 30); // number | undefined
const firstFreezing = temperatures.find((t) => t < 0);
console.log(firstHot ?? 'none', firstFreezing ?? 'none');

const readings = [12, null, 15, null, 9]; // (number | null)[]
const valid = readings.filter((r) => r !== null); // number[]
console.log(valid.reduce((sum, r) => sum + r, 0));`,
          '31 none\n36',
        ),
      },
    ],
    syntax: [
      {
        title: 'Writing unions',
        code: fragment(
          'typescript',
          `type Id = string | number;
type Align = 'left' | 'center' | 'right';
type DiceRoll = 1 | 2 | 3 | 4 | 5 | 6;
type MaybeDate = Date | null;

// A leading bar is allowed, which reads well for long unions:
type Level =
  | 'debug'
  | 'info'
  | 'error';`,
        ),
      },
    ],
    examples: [
      {
        title: 'What a union lets you use',
        goal: 'Call members that every type in the union shares, without any checks.',
        code: ts(
          `function lengthOf(value: string | readonly number[]): number {
  return value.length; // strings and arrays both have length
}

function toLabel(value: number | bigint): string {
  return value.toString(); // both have toString
}

console.log(lengthOf('tea'), lengthOf([4, 8, 15]), toLabel(12n));`,
          '3 3 12',
        ),
        steps: [
          '`length` exists on `string` and on `readonly number[]`, both as a `number`, so it is available on the union.',
          '`toString()` exists on `number` and `bigint`, so `toLabel` compiles without narrowing.',
          'Something like `value.toFixed(1)` in `toLabel` would fail: `bigint` has no `toFixed`. That call needs a `typeof` check first.',
        ],
      },
      {
        title: 'A complete lookup table for a literal union',
        goal: 'Map every priority to a response time, and let the compiler insist that no priority is forgotten.',
        code: ts(
          `type Priority = 'low' | 'normal' | 'urgent';

const responseHours: Record<Priority, number> = { low: 72, normal: 24, urgent: 2 };

const tickets: Priority[] = ['normal', 'urgent', 'low', 'urgent'];
const totalHours = tickets.reduce((sum, p) => sum + responseHours[p], 0);
console.log(totalHours);`,
          '100',
        ),
        steps: [
          '`Record<Priority, number>` is an object type with one `number` property per member of the union.',
          'If someone adds `"critical"` to `Priority`, the table stops compiling until it gets a `critical` entry.',
          'Indexing with a `Priority` is always safe, so `responseHours[p]` is a `number`: 24 + 2 + 72 + 2 = 100.',
        ],
      },
      {
        title: 'Keeping literal types in objects',
        goal: 'Pass a setting stored in an object to a function that accepts only certain strings.',
        code: ts(
          `type Mode = 'light' | 'dark';

function applyMode(mode: Mode): string {
  return \`applied \${mode}\`;
}

const widened = { mode: 'dark' }; // mode: string
const frozen = { mode: 'dark' } as const; // mode: 'dark' (readonly)
const annotated: { mode: Mode } = { mode: 'dark' }; // mode: Mode

console.log(applyMode(frozen.mode), applyMode(annotated.mode), widened.mode.length);`,
          'applied dark applied dark 4',
        ),
        steps: [
          '`widened.mode` is a `string`, because the property could later be set to any string. `applyMode(widened.mode)` would not compile.',
          '`as const` keeps the literal type `"dark"` and marks the property `readonly`.',
          'Annotating the object with a type that uses `Mode` keeps the property writable but limited to the two modes.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Calling a method that only one member has',
        text: 'A union only offers what all members share. Narrow first, then use the member-specific method.',
        wrong: fragment(
          'typescript',
          `function initials(value: string | number) {
  return value.slice(0, 2); // error: slice does not exist on number
}`,
        ),
        right: ts(`function initials(value: string | number): string {
  return typeof value === 'string' ? value.slice(0, 2) : String(value);
}`),
      },
      {
        title: 'Using `+` on a union operand',
        text: '`a + 1` where `a` is `string | number` is rejected: at runtime it could add or concatenate. Convert explicitly with `Number(a)` or `String(a)`, or narrow first.',
      },
      {
        title: 'Typing a fixed set of values as `string`',
        text: 'A parameter typed `string` accepts typos like `"urgnet"` and the wrong case like `"Low"`. A literal union catches both at compile time and documents the allowed values in one place.',
      },
      {
        title: 'Losing the literal type to widening',
        text: 'Values copied out of an object or a `let` variable are usually widened to `string`, so passing them to a parameter of a literal union fails with "string is not assignable". Annotate the source with the union type, or use `as const`.',
      },
      {
        title: 'Forgetting the `undefined` that `find` adds',
        text: '`find` returns `undefined` when no element matches, and the compiler requires you to handle it. Use `??`, `?.` or an explicit check instead of a `!` assertion.',
      },
    ],
    api: [
      {
        name: 'A | B',
        signature: 'type T = A | B',
        summary: 'A value of type `A` or of type `B`.',
      },
      {
        name: 'Literal type',
        signature: "type Dir = 'north' | 'south'",
        summary: 'A type with exactly one value; unions of literals form a closed set.',
      },
      {
        name: 'as const',
        signature: "const obj = { kind: 'a' } as const",
        summary: 'Keeps literal types and makes properties and arrays `readonly`.',
      },
      {
        name: 'Record<K, V>',
        signature: 'Record<Union, Value>',
        summary: 'An object with one property of type `V` for every key in the union `K`.',
      },
      {
        name: 'Array.prototype.find',
        signature: 'find(predicate): T | undefined',
        summary: 'Returns the first match, or `undefined`, which appears in the result type.',
      },
    ],
    patterns: [
      {
        title: 'Options as literal unions',
        text: 'Component inputs, API parameters and configuration (`"asc" | "desc"`, `"sm" | "md" | "lg"`) are typically literal unions. They are cheap, readable in error messages and give editor completion for free.',
      },
      {
        title: 'One source of truth for values and type',
        text: 'When you also need the list at runtime (for a dropdown or validation), declare the array `as const` and derive the union from it, so the two never drift apart.',
        code: ts(
          `const SORT_FIELDS = ['name', 'price', 'rating'] as const;
type SortField = (typeof SORT_FIELDS)[number]; // 'name' | 'price' | 'rating'

function isSortField(value: string): value is SortField {
  return (SORT_FIELDS as readonly string[]).includes(value);
}

const fromQuery = 'price';
console.log(isSortField(fromQuery), isSortField('color'));`,
          'true false',
        ),
      },
    ],
    docs: [
      doc(
        'TypeScript Handbook: Everyday Types (unions and literal types)',
        'https://www.typescriptlang.org/docs/handbook/2/everyday-types.html',
      ),
      doc(
        'TypeScript Handbook: Type Inference',
        'https://www.typescriptlang.org/docs/handbook/type-inference.html',
      ),
      doc(
        'TypeScript Handbook: Narrowing',
        'https://www.typescriptlang.org/docs/handbook/2/narrowing.html',
      ),
    ],
  },

  // ------------------------------------------------------------------ typeof and truthiness narrowing
  {
    skillId: 'ts-typeof-narrowing',
    version: 1,
    versions: VERSIONS,
    summary:
      'Narrowing is how TypeScript follows your `if`, `return` and `throw` statements to work out a more specific type, so checks like `typeof x === "string"` unlock member-specific code safely.',
    objectives: [
      'Narrow a union with `typeof` checks and predict the type in each branch, including the `else` branch.',
      'Use early `return` and `throw` so the rest of a function sees the narrowed type.',
      'Recognize which values are falsy and avoid truthiness checks that throw away `0` or the empty string.',
      'Handle the `typeof null === "object"` quirk and arrays with `!== null` and `Array.isArray`.',
      'Choose between `typeof`, equality, `Array.isArray`, `in` and `instanceof` checks.',
    ],
    introduction: [
      {
        kind: 'paragraph',
        text: 'A union type tells you what a value might be. Narrowing tells you what it is at a particular line. TypeScript analyzes the control flow of your code: inside a branch guarded by a check, the variable has the narrower type, and after a branch that returns or throws, the excluded types are gone for good.',
      },
      {
        kind: 'code',
        caption: 'One check, two narrowed types.',
        code: ts(
          `function formatPrice(price: number | string): string {
  if (typeof price === 'string') {
    // here price is a string
    return price.trim();
  }
  // only number is left
  return price.toFixed(2);
}

console.log(formatPrice(' 4.50 '), formatPrice(3));`,
          '4.50 3.00',
        ),
      },
      {
        kind: 'paragraph',
        text: 'The check is ordinary JavaScript, so it also protects you at runtime. TypeScript simply understands what it means: the `typeof` comparison is a type guard. Other guards include equality with `null` or `undefined`, truthiness, `Array.isArray`, the `in` operator and `instanceof`.',
      },
      {
        kind: 'note',
        tone: 'warning',
        text: 'Narrowing only removes types that a check really rules out. `typeof x === "object"` keeps `null` (because `typeof null` is `"object"`), and `if (count)` throws away `0` as well as `undefined`.',
      },
    ],
    concepts: [
      {
        term: '`typeof` type guards',
        text: 'Compare `typeof value` with one of the strings it can return: `"string"`, `"number"`, `"bigint"`, `"boolean"`, `"symbol"`, `"undefined"`, `"object"` or `"function"`. Inside the branch the value has the matching type; in the `else` branch it has whatever is left of the union.',
      },
      {
        term: 'Control-flow narrowing',
        text: 'After `if (check) return ...;` or `if (check) throw ...;`, the rest of the function only runs when the check failed, so TypeScript removes the handled types. An `if` that merely logs something does not narrow the code after it.',
      },
      {
        term: 'Truthiness narrowing',
        text: '`if (value)` removes the falsy values: `false`, `0`, `-0`, `0n`, `NaN`, `""`, `null` and `undefined`. It is a convenient way to drop `null` and `undefined` from an object type, but on numbers and strings it also drops legitimate values.',
      },
      {
        term: 'Equality narrowing',
        text: '`value === null` and `value !== undefined` remove exactly one type. The loose `value == null` (or `!= null`) matches both `null` and `undefined`, which is the one place the loose comparison is idiomatic.',
      },
      {
        term: 'Other guards',
        text: '`Array.isArray(x)` narrows to the array member, `"prop" in x` narrows to the object types that declare `prop`, and `x instanceof Date` narrows to a class instance.',
      },
      {
        term: 'Narrowing inside callbacks',
        text: 'A callback may run later, after a variable has changed. Since TypeScript 5.4 the narrowing carries into a callback for `const` variables and for parameters and `let` variables that are not reassigned after it; otherwise you must check again inside the callback.',
      },
    ],
    syntax: [
      {
        title: 'Common guards',
        code: fragment(
          'typescript',
          `if (typeof x === 'number') { /* x: number */ }
if (x === null) { /* x: null */ }
if (x != null) { /* neither null nor undefined */ }
if (Array.isArray(x)) { /* x: the array member */ }
if ('email' in x) { /* x: members that have email */ }
if (x instanceof Error) { /* x: Error */ }`,
        ),
      },
    ],
    examples: [
      {
        title: 'Early return and throw',
        goal: 'Accept a port as a number or a string, reject a missing one, and end up with a plain `number`.',
        code: ts(
          `function parsePort(input: string | number | undefined): number {
  if (input === undefined) throw new Error('port is required');
  // input: string | number
  if (typeof input === 'number') return input;
  // input: string
  const port = Number.parseInt(input, 10);
  if (Number.isNaN(port)) throw new Error(\`not a number: \${input}\`);
  return port;
}

console.log(parsePort(8080), parsePort('3000'));
try {
  parsePort(undefined);
} catch (e) {
  if (e instanceof Error) console.log(e.message);
}`,
          '8080 3000\nport is required',
        ),
        steps: [
          'The `throw` removes `undefined`: from the next line on, `input` is `string | number`.',
          'The `typeof` check returns numbers straight away, so only `string` reaches `parseInt`.',
          'In the `catch`, the error is `unknown`; `instanceof Error` narrows it so `message` can be read.',
        ],
      },
      {
        title: 'When truthiness is the wrong check',
        goal: 'Describe a stock count where `0` (sold out) and `null` (not known) mean different things.',
        code: ts(
          `function describeStockLoose(count: number | null): string {
  if (!count) return 'unknown';
  return \`\${count} left\`;
}

function describeStock(count: number | null): string {
  if (count === null) return 'unknown';
  if (count === 0) return 'sold out';
  return \`\${count} left\`;
}

console.log(describeStockLoose(0), '|', describeStock(0), '|', describeStock(null), '|', describeStock(5));`,
          'unknown | sold out | unknown | 5 left',
        ),
        steps: [
          'Both functions compile: `!count` does narrow `number | null` to `number` afterward.',
          'But `0` is falsy, so the loose version reports a sold-out item as unknown.',
          'Comparing with `null` removes only `null`, so `0` gets its own branch.',
        ],
      },
      {
        title: 'Telling objects, arrays and `null` apart',
        goal: 'Summarize input that may be text, a list, a key/value map or nothing.',
        code: ts(
          `function summarize(input: string | string[] | { [key: string]: string } | null): string {
  if (input === null) return 'nothing';
  if (typeof input === 'string') return \`text: \${input}\`;
  if (Array.isArray(input)) return \`list of \${input.length}\`;
  return \`map with keys \${Object.keys(input).join('+')}\`;
}

console.log(summarize(null));
console.log(summarize('hi'));
console.log(summarize(['a', 'b']));
console.log(summarize({ a: '1', b: '2' }));`,
          'nothing\ntext: hi\nlist of 2\nmap with keys a+b',
        ),
        steps: [
          'Check `null` first: `typeof null` is `"object"`, so a `typeof` check alone would not remove it.',
          '`typeof` handles the string member.',
          'Arrays are also `"object"`, so `Array.isArray` separates the list from the map.',
          'After three exits only the map is left, so `Object.keys(input)` compiles without a cast.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Expecting `typeof x === "object"` to exclude `null`',
        text: 'Because `typeof null` is `"object"`, the check leaves `null` in the type, and the compiler reports that the value is possibly `null`. Add `x !== null` (or a truthiness check) before or together with it.',
        wrong: fragment(
          'typescript',
          `function size(items: Set<string> | null) {
  if (typeof items === 'object') return items.size; // items is possibly null
  return 0;
}`,
        ),
        right: ts(`function size(items: Set<string> | null): number {
  if (items !== null) return items.size;
  return 0;
}`),
      },
      {
        title: 'Testing arrays with `typeof`',
        text: 'There is no `"array"` result: arrays report `"object"`, and TypeScript flags a comparison with a string `typeof` can never return. Use `Array.isArray(value)`.',
      },
      {
        title: 'Using truthiness on numbers and strings',
        text: '`if (value)` treats `0`, `NaN` and `""` like missing values. When those are valid, compare with `null` or `undefined` explicitly, or use `??` instead of `||` for defaults.',
      },
      {
        title: 'Checking without leaving the branch',
        text: 'An `if` that does not return, throw or reassign leaves the full union in place after it. Either put the member-specific code inside the branch or end the branch with `return`.',
      },
      {
        title: 'Reassigning a variable that a callback relies on',
        text: 'If a `let` variable is assigned again after a callback is created, TypeScript cannot keep its narrowing inside that callback. Copy the narrowed value into a `const` first, then use the `const` in the callback.',
      },
    ],
    api: [
      {
        name: 'typeof',
        signature: "typeof x === 'string'",
        summary: 'Narrows to a primitive type, `function` or `object` (which includes `null`).',
      },
      {
        name: '=== / !==',
        signature: 'x === null, x !== undefined',
        summary: 'Narrows by removing or keeping one exact value.',
      },
      {
        name: '== null',
        signature: 'x == null, x != null',
        summary: 'Matches `null` and `undefined` together.',
      },
      {
        name: 'Array.isArray',
        signature: 'Array.isArray(x): x is any[]',
        summary: 'Narrows to the array members of a union.',
      },
      {
        name: 'in',
        signature: "'key' in x",
        summary: 'Narrows to the object types that declare the property.',
      },
      {
        name: 'instanceof',
        signature: 'x instanceof Date',
        summary: 'Narrows to instances of a class, for example errors in a `catch`.',
      },
    ],
    patterns: [
      {
        title: 'Guard clauses',
        text: 'Handle missing and invalid input at the top of a function with early returns or throws. The main logic below then works with fully narrowed types, with no nesting and no assertions.',
      },
      {
        title: 'Normalizing flexible inputs',
        text: 'Library functions often accept "one or many" (`string | string[]`). Narrow once at the start to a single shape, then write the rest of the function for that shape only.',
        code: ts(
          `function toList(value: string | readonly string[]): readonly string[] {
  return typeof value === 'string' ? [value] : value;
}

console.log(toList('red').length, toList(['red', 'blue']).length);`,
          '1 2',
        ),
      },
    ],
    docs: [
      doc(
        'TypeScript Handbook: Narrowing',
        'https://www.typescriptlang.org/docs/handbook/2/narrowing.html',
      ),
      doc(
        'TypeScript Handbook: Everyday Types',
        'https://www.typescriptlang.org/docs/handbook/2/everyday-types.html',
      ),
    ],
  },

  // ------------------------------------------------------------------ Discriminated unions
  {
    skillId: 'ts-discriminated-unions',
    version: 1,
    versions: VERSIONS,
    summary:
      'A discriminated union is a union of object types that share a literal tag property, which lets TypeScript narrow to the right variant from one check and tell you when a variant is not handled.',
    objectives: [
      'Model data that comes in several variants as a union of object types with a shared literal tag.',
      'Narrow a discriminated union with `switch` or `if` on the tag and use each variant’s own properties.',
      'Make a `switch` exhaustive with a `never` check, so adding a variant produces compile errors where it is not handled.',
      'Recognize tags that do not discriminate, such as a property typed `string`.',
      'Prefer a discriminated union over an object with many optional properties.',
    ],
    introduction: [
      {
        kind: 'paragraph',
        text: 'Real data often comes in variants: a payment is by card, PayPal or invoice, and each variant carries different details. Describe each variant as its own object type, give them all the same property (the tag, or discriminant) with a different literal value, and join them with `|`.',
      },
      {
        kind: 'code',
        caption: 'Three variants, one tag. Each `case` sees only its own variant.',
        code: ts(
          `type PaymentMethod =
  | { method: 'card'; last4: string }
  | { method: 'paypal'; account: string }
  | { method: 'invoice'; dueDays: number };

function describePayment(p: PaymentMethod): string {
  switch (p.method) {
    case 'card':
      return \`card ending \${p.last4}\`;
    case 'paypal':
      return \`PayPal \${p.account}\`;
    case 'invoice':
      return \`invoice, due in \${p.dueDays} days\`;
  }
}

console.log(describePayment({ method: 'card', last4: '4242' }));
console.log(describePayment({ method: 'invoice', dueDays: 30 }));`,
          'card ending 4242\ninvoice, due in 30 days',
        ),
      },
      {
        kind: 'paragraph',
        text: 'Inside `case "card"`, TypeScript knows `p` is the card variant, so `p.last4` is allowed, while `p.dueDays` would be an error. Outside the `switch`, neither is allowed: until the tag is checked, `p` could be any variant.',
      },
      {
        kind: 'paragraph',
        text: 'Because every case returns, TypeScript also knows the end of the function is unreachable, so the `string` return type is satisfied. If a case were missing, the function could fall off the end and the compiler would complain.',
      },
      {
        kind: 'note',
        tone: 'tip',
        text: 'Common tag names are `kind`, `type`, `status` and `state`. Pick one convention per codebase so readers know where to look.',
      },
    ],
    concepts: [
      {
        term: 'Discriminant (tag)',
        text: 'A property that every member of the union has, with a literal type (`"card"`, `404`, `true`, or even `null`) that is different in each member. Checking it tells TypeScript exactly which member you hold.',
      },
      {
        term: 'Narrowing by tag',
        text: '`switch (x.tag)`, `if (x.tag === "a")` and `if (x.ok)` all narrow the whole object, not just the tag. Destructuring the tag into a `const` (for example `const { ok } = result`) still narrows `result` when you check `ok`.',
      },
      {
        term: 'Boolean tags',
        text: 'Two variants can be told apart with `true` and `false` literals, as in `{ ok: true; data: T } | { ok: false; error: string }`. Testing `if (result.ok)` picks the success variant.',
      },
      {
        term: 'Exhaustiveness with `never`',
        text: '`never` is the type with no values. Once every variant is handled, the value in the `default` branch has type `never`. Assigning it to a `never` variable (or passing it to a function that takes `never`) compiles only in that case, so a forgotten variant becomes a compile error.',
      },
      {
        term: 'Tags must be literals',
        text: 'If one member’s tag is typed `string`, that member could also carry any other tag value, so checking the tag cannot rule it out and narrowing stops working.',
      },
    ],
    syntax: [
      {
        title: 'A discriminated union and an exhaustive switch',
        code: fragment(
          'typescript',
          `type Variant =
  | { kind: 'a'; /* properties of a */ }
  | { kind: 'b'; /* properties of b */ };

switch (v.kind) {
  case 'a': /* v is the a variant */ break;
  case 'b': /* v is the b variant */ break;
  default: {
    const unhandled: never = v; // error if a variant is missing
    throw new Error(\`unexpected \${JSON.stringify(unhandled)}\`);
  }
}`,
        ),
      },
    ],
    examples: [
      {
        title: 'A result type with a boolean tag',
        goal: 'Return either a parsed amount or a reason for failure, and force callers to check which.',
        code: ts(
          `type ParseResult =
  | { success: true; amount: number }
  | { success: false; reason: string };

function parseAmount(raw: string): ParseResult {
  const amount = Number(raw);
  return raw.trim() !== '' && Number.isFinite(amount)
    ? { success: true, amount }
    : { success: false, reason: \`"\${raw}" is not a number\` };
}

for (const raw of ['12.5', 'ten']) {
  const result = parseAmount(raw);
  if (result.success) {
    console.log('ok', result.amount * 2);
  } else {
    console.log('error', result.reason);
  }
}`,
          'ok 25\nerror "ten" is not a number',
        ),
        steps: [
          'The return type gives both object literals their literal `success` values, so each matches one variant.',
          '`result.amount` is not accessible until `result.success` has been checked; a caller cannot forget the failure case.',
          'In the `else` branch only the failure variant remains, so `reason` is available.',
        ],
      },
      {
        title: 'An exhaustive switch with a helper',
        goal: 'Render job progress and get a compile error if a new job state is added but not rendered.',
        code: ts(
          `type Job =
  | { state: 'queued'; position: number }
  | { state: 'running'; percent: number }
  | { state: 'failed'; error: string };

function assertNever(value: never): never {
  throw new Error(\`unhandled variant: \${JSON.stringify(value)}\`);
}

function progressText(job: Job): string {
  switch (job.state) {
    case 'queued':
      return \`#\${job.position} in line\`;
    case 'running':
      return \`\${job.percent}%\`;
    case 'failed':
      return \`failed: \${job.error}\`;
    default:
      return assertNever(job);
  }
}

const jobs: Job[] = [
  { state: 'running', percent: 40 },
  { state: 'queued', position: 3 },
];
console.log(jobs.map(progressText).join(', '));`,
          '40%, #3 in line',
        ),
        steps: [
          'After the three cases, nothing is left, so `job` has type `never` in `default` and the call compiles.',
          'Add `{ state: "done"; seconds: number }` to `Job` and `default` receives the done variant, which is not assignable to `never`: the compiler points at the exact `switch` to update.',
          'At runtime `assertNever` also throws if unexpected data (for example from an API) slips through.',
        ],
      },
      {
        title: 'Applying a list of actions',
        goal: 'Update a cart total from a sequence of actions, as a state reducer does.',
        code: ts(
          `type CartAction =
  | { type: 'add'; price: number; qty: number }
  | { type: 'remove'; price: number }
  | { type: 'clear' };

function applyAction(total: number, action: CartAction): number {
  switch (action.type) {
    case 'add':
      return total + action.price * action.qty;
    case 'remove':
      return total - action.price;
    case 'clear':
      return 0;
  }
}

const actions: CartAction[] = [
  { type: 'add', price: 4, qty: 3 },
  { type: 'remove', price: 4 },
  { type: 'add', price: 10, qty: 1 },
];
console.log(actions.reduce(applyAction, 0));`,
          '18',
        ),
        steps: [
          'Each variant carries only the data it needs: `clear` has no payload at all.',
          'The array annotation checks every action literal against the union, so `{ type: "add", price: 4 }` without `qty` would be rejected.',
          'Folding the actions: 0 + 12 = 12, then 12 - 4 = 8, then 8 + 10 = 18.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Reading a variant’s property before checking the tag',
        text: 'A property that exists on only some variants is not available on the union. Check the tag first.',
        wrong: fragment(
          'typescript',
          `function cardDigits(p: PaymentMethod) {
  return p.last4; // error: last4 does not exist on the paypal or invoice variant
}`,
        ),
        right: ts(`type PaymentMethod =
  | { method: 'card'; last4: string }
  | { method: 'invoice'; dueDays: number };

function cardDigits(p: PaymentMethod): string | undefined {
  return p.method === 'card' ? p.last4 : undefined;
}`),
      },
      {
        title: 'Typing a tag as `string`',
        text: 'If one variant declares `type: string`, a check like `x.type === "click"` can match that variant too, so TypeScript cannot narrow. Give every variant a literal tag.',
      },
      {
        title: 'Relying on a `default` that silently swallows new variants',
        text: 'A `default` branch that returns a fallback compiles forever, even after new variants are added. Use the `never` check in `default` so new variants are reported where they are not handled.',
      },
      {
        title: 'Many optional properties instead of variants',
        text: 'A type like `{ loading: boolean; data?: Item[]; error?: string }` allows impossible states, such as data and an error at once. A union of `{ status: "loading" }`, `{ status: "ready"; data: Item[] }` and `{ status: "failed"; error: string }` allows only the real ones.',
      },
    ],
    api: [
      {
        name: 'Discriminated union',
        signature: "type U = { kind: 'a'; ... } | { kind: 'b'; ... }",
        summary: 'Variants that share a tag property with a distinct literal type in each.',
      },
      {
        name: 'switch on the tag',
        signature: 'switch (value.kind) { case ...: }',
        summary: 'Narrows `value` to one variant inside each `case`.',
      },
      {
        name: 'never',
        signature: 'const unhandled: never = value;',
        summary: 'The empty type; only compiles when no variant can reach that line.',
      },
      {
        name: 'assertNever helper',
        signature: 'function assertNever(value: never): never',
        summary: 'Reusable exhaustiveness check that also throws at runtime.',
      },
    ],
    patterns: [
      {
        title: 'Request state in user interfaces',
        text: 'Loading screens are a natural fit: one variant for idle, loading, success (with data) and failure (with an error). Templates and components switch on the status, and the data can only be read in the success branch.',
      },
      {
        title: 'Messages and events',
        text: 'Messages between a worker and the page, WebSocket events and reducer actions are typically a discriminated union on `type`. One handler with an exhaustive `switch` processes them all, and adding a message type shows every handler that must change.',
      },
    ],
    docs: [
      doc(
        'TypeScript Handbook: Discriminated unions',
        'https://www.typescriptlang.org/docs/handbook/2/narrowing.html#discriminated-unions',
      ),
      doc(
        'TypeScript Handbook: Exhaustiveness checking',
        'https://www.typescriptlang.org/docs/handbook/2/narrowing.html#exhaustiveness-checking',
      ),
      doc(
        'TypeScript Handbook: Literal types',
        'https://www.typescriptlang.org/docs/handbook/2/everyday-types.html#literal-types',
      ),
    ],
  },

  // ------------------------------------------------------------------ Object types
  {
    skillId: 'ts-object-types',
    version: 1,
    versions: VERSIONS,
    summary:
      'Interfaces and object type aliases describe the shape of objects: which properties they have, which are optional or read-only, and how shapes combine, which is most of the typing work in a real application.',
    objectives: [
      'Describe objects with `interface` or `type`, using required, optional (`?`) and `readonly` properties.',
      'Explain structural typing and when excess property checking rejects an object literal.',
      'Model dictionaries with index signatures and handle keys that may be missing.',
      'Combine object types with intersections (`&`) and predict the resulting property types.',
      'Know that object types exist only at compile time and what that means for runtime checks.',
    ],
    introduction: [
      {
        kind: 'paragraph',
        text: 'An object type lists property names and their types. You can name it with `interface Book { ... }` or `type Book = { ... }`; for plain object shapes the two are interchangeable. Each property can be marked optional with `?` (it may be left out) or `readonly` (it cannot be assigned after creation).',
      },
      {
        kind: 'code',
        caption: 'An interface with every kind of property.',
        code: ts(
          `interface Book {
  readonly isbn: string;
  title: string;
  pages: number;
  subtitle?: string; // string | undefined
}

const novel: Book = { isbn: '978-0-00-000000-1', title: 'Low Tide', pages: 312 };
novel.pages = 320; // fine: pages is writable
console.log(novel.title, novel.pages, novel.subtitle ?? '(no subtitle)');`,
          'Low Tide 320 (no subtitle)',
        ),
      },
      {
        kind: 'paragraph',
        text: 'TypeScript compares object types by structure, not by name. Any value with the required properties of the right types is a `Book`, whether or not it was declared as one. This structural typing is what lets plain object literals, JSON data and class instances all flow through the same functions.',
      },
      {
        kind: 'note',
        tone: 'warning',
        text: 'Interfaces and type aliases are erased when TypeScript compiles. You cannot write `value instanceof Book` for an interface, and `readonly` does not freeze anything at runtime; it only stops assignments in typed code.',
      },
    ],
    concepts: [
      {
        term: '`interface` and `type`',
        text: 'Both name object shapes. Interfaces can be extended with `extends` and reopened to add members (declaration merging); type aliases can also name unions, tuples and other non-object types. Use either for objects, consistently.',
      },
      {
        term: 'Optional properties',
        text: '`subtitle?: string` means the property may be absent, so reading it gives `string | undefined`. Under `strict`, you must handle `undefined` before using the value in arithmetic or method calls.',
      },
      {
        term: '`readonly`',
        text: 'A `readonly` property cannot be assigned through that type. It is shallow (a `readonly` array property can still be pushed to unless the array is `readonly` too) and compile-time only. Use `readonly T[]` for arrays that must not change; it has no `push` or `splice`.',
      },
      {
        term: 'Excess property checking',
        text: 'When you assign an object literal directly to a typed variable or parameter, TypeScript reports properties the type does not declare, which catches typos. An existing variable with extra properties is still accepted, because structurally it has everything required.',
      },
      {
        term: 'Index signatures',
        text: '`{ [key: string]: number }` describes a dictionary with any string keys. `Record<string, number>` is the same thing. Reading a key that was never set gives `undefined` at runtime, although the type says `number` unless you enable `noUncheckedIndexedAccess`.',
      },
      {
        term: 'Intersections',
        text: '`A & B` has every property of both. When both declare the same property, it must satisfy both types: optional plus required becomes required, and `string` plus `number` becomes `never`, a property no value can have.',
      },
    ],
    syntax: [
      {
        title: 'Declaring object types',
        code: fragment(
          'typescript',
          `interface Point { x: number; y: number }
interface Point3D extends Point { z: number }
type Size = { width: number; height: number };
type Box = Point & Size;                       // intersection
type Scores = { [player: string]: number };   // index signature
interface Options { readonly id: string; label?: string }`,
        ),
      },
    ],
    examples: [
      {
        title: 'Structural typing and excess property checks',
        goal: 'See why an object with extra properties is accepted from a variable but rejected as a literal.',
        code: ts(
          `interface Coordinates {
  lat: number;
  lng: number;
}

function distanceFromEquator(c: Coordinates): number {
  return Math.abs(c.lat);
}

const gpsFix = { lat: -33.9, lng: 18.4, accuracy: 5 };
console.log(distanceFromEquator(gpsFix));
// distanceFromEquator({ lat: -33.9, lng: 18.4, accuracy: 5 });
// error: object literal may only specify known properties`,
          '33.9',
        ),
        steps: [
          '`gpsFix` has `lat` and `lng` as numbers, so it is structurally a `Coordinates`; its extra `accuracy` is ignored.',
          'Written directly as an argument, the same object is a fresh literal. Its extra property can never be read through `Coordinates`, so TypeScript reports it as a likely mistake.',
          'A missing required property is always an error, whether from a literal or a variable.',
        ],
      },
      {
        title: 'A dictionary with an index signature',
        goal: 'Track stock per SKU when the SKUs are not known in advance.',
        code: ts(
          `interface StockLevels {
  [sku: string]: number;
}

const stock: StockLevels = { 'A-100': 4 };
stock['B-200'] = 0;

function available(sku: string): number {
  return stock[sku] ?? 0;
}

console.log(Object.keys(stock).length, available('A-100'), available('Z-999'), stock['Z-999']);`,
          '2 4 0 undefined',
        ),
        steps: [
          'Any string key is allowed, so new SKUs can be added after creation.',
          'The type of `stock[sku]` is `number`, but a key that was never set really gives `undefined`.',
          '`?? 0` makes `available` honest about that; `noUncheckedIndexedAccess` would make the compiler insist on it.',
        ],
      },
      {
        title: 'Building types with intersections',
        goal: 'Add timestamps to an entity type, and require `updatedAt` for edited records.',
        code: ts(
          `type Timestamps = { createdAt: string; updatedAt?: string };
type NoteBody = { id: number; text: string };
type StoredNote = NoteBody & Timestamps;
type EditedNote = StoredNote & { updatedAt: string };

const note: EditedNote = {
  id: 7,
  text: 'Ship it',
  createdAt: '2026-01-02',
  updatedAt: '2026-01-03',
};
console.log(\`\${note.id}: \${note.text} (edited \${note.updatedAt})\`);`,
          '7: Ship it (edited 2026-01-03)',
        ),
        steps: [
          '`StoredNote` has all four properties, with `updatedAt` optional.',
          'Intersecting with `{ updatedAt: string }` makes it required: the property must satisfy both sides.',
          'So `note.updatedAt` is a `string`, not `string | undefined`, and leaving it out would be an error.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Using an optional property as if it were always there',
        text: 'An optional property may be `undefined`, so arithmetic or method calls on it fail under `strict`. Provide a default or check first.',
        wrong: fragment(
          'typescript',
          `interface Pager { pageSize?: number }
const lastIndex = (p: Pager) => p.pageSize - 1; // pageSize is possibly undefined`,
        ),
        right: ts(`interface Pager {
  pageSize?: number;
}
const lastIndex = (p: Pager): number => (p.pageSize ?? 20) - 1;`),
      },
      {
        title: 'Assigning to a `readonly` property',
        text: 'Read-only properties are meant to be replaced, not mutated. Create a new object with spread syntax instead of assigning.',
        wrong: fragment(
          'typescript',
          "settings.theme = 'dark'; // cannot assign: theme is read-only",
        ),
        right: ts(
          `interface Settings {
  readonly theme: 'light' | 'dark';
  readonly fontSizes: readonly number[];
}

const current: Settings = { theme: 'light', fontSizes: [12, 14] };
const next: Settings = { ...current, theme: 'dark', fontSizes: [...current.fontSizes, 16] };
console.log(current.theme, next.theme, next.fontSizes.join('/'));`,
          'light dark 12/14/16',
        ),
      },
      {
        title: 'Expecting types to exist at runtime',
        text: 'Interfaces produce no JavaScript, so `instanceof` with an interface and `readonly` freezing are impossible. Check properties (`"isbn" in value`), use a class when you need `instanceof`, or `Object.freeze` when you need runtime immutability.',
      },
      {
        title: 'Trusting every index signature read',
        text: 'A dictionary type promises a value for any key, but missing keys give `undefined`. Use `??`, `in`, or enable `noUncheckedIndexedAccess` so reads are typed `T | undefined`.',
      },
      {
        title: 'Intersecting incompatible types',
        text: 'Intersecting `{ id: string }` with `{ id: number }` does not produce `string | number`: the property becomes `never` and no object can be created. Use a union, or `Omit` the property from one side first.',
      },
    ],
    api: [
      {
        name: 'interface',
        signature: 'interface Name extends Base { prop: T }',
        summary: 'Names an object shape; can extend other interfaces.',
      },
      {
        name: 'type alias',
        signature: 'type Name = { prop: T }',
        summary: 'Names any type, including object shapes, unions and tuples.',
      },
      { name: '?', signature: 'prop?: T', summary: 'Optional property, read as `T | undefined`.' },
      {
        name: 'readonly',
        signature: 'readonly prop: T, readonly T[]',
        summary: 'Prevents assignment (or array mutation) through the type, at compile time.',
      },
      {
        name: 'Index signature',
        signature: '{ [key: string]: T }',
        summary: 'Any number of properties with string keys and values of type `T`.',
      },
      {
        name: '&',
        signature: 'A & B',
        summary: 'Intersection: a value that is both `A` and `B` at once.',
      },
    ],
    patterns: [
      {
        title: 'API data shapes',
        text: 'Declare interfaces for the JSON your application sends and receives. Optional properties model fields the server may omit, and `readonly` signals data that should be treated as immutable in the client.',
      },
      {
        title: 'Composition over deep hierarchies',
        text: 'Small reusable pieces such as `Timestamps` or `Identifiable` combine with `&` or `extends`, which keeps each type focused and lets functions accept just the part they need (a function that only needs an `id` takes `{ id: number }`).',
      },
    ],
    docs: [
      doc(
        'TypeScript Handbook: Object Types',
        'https://www.typescriptlang.org/docs/handbook/2/objects.html',
      ),
      doc(
        'TypeScript Handbook: Type Compatibility',
        'https://www.typescriptlang.org/docs/handbook/type-compatibility.html',
      ),
      doc(
        'TSConfig reference: noUncheckedIndexedAccess',
        'https://www.typescriptlang.org/tsconfig/#noUncheckedIndexedAccess',
      ),
    ],
  },

  // ------------------------------------------------------------------ Function types
  {
    skillId: 'ts-function-types',
    version: 1,
    versions: VERSIONS,
    summary:
      'Function types describe what a function accepts and returns, including optional, default and rest parameters, so calls are checked at every call site and callbacks fit the code that calls them.',
    objectives: [
      'Annotate parameters and return types, and know when the return type can be inferred.',
      'Use optional, default and rest parameters and predict their values for each call.',
      'Write function type expressions for callbacks and decide whether a function is assignable to one.',
      'Recognize the return types `void`, `never` and `Promise<T>` and where each comes from.',
      'Declare overloads when the return type depends on how a function is called.',
    ],
    introduction: [
      {
        kind: 'paragraph',
        text: 'In a function, each parameter gets a type after its name, and the return type goes after the parameter list. Parameters need annotations because TypeScript does not guess them from how they are used; under `strict`, a parameter without a type is an "implicitly has an any type" error. The return type can usually be inferred from the `return` statements.',
      },
      {
        kind: 'code',
        caption: 'Typed parameters, a default value and an explicit return type.',
        code: ts(
          `function formatDuration(totalSeconds: number, showSeconds = true): string {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return showSeconds ? \`\${minutes}m \${seconds}s\` : \`\${minutes}m\`;
}

console.log(formatDuration(125), '|', formatDuration(125, false));`,
          '2m 5s | 2m',
        ),
      },
      {
        kind: 'paragraph',
        text: '`showSeconds = true` gives the parameter a default, which also makes it optional and infers its type as `boolean`. Every call is checked: `formatDuration("125")` or `formatDuration()` are compile errors.',
      },
      {
        kind: 'paragraph',
        text: 'Functions are values too, so they have types. `(value: string) => boolean` is the type of any function that takes a string and returns a boolean. You use such types for callbacks, event handlers and strategy objects.',
      },
      {
        kind: 'note',
        tone: 'tip',
        text: 'Write the return type on exported functions. If a later change returns the wrong thing, the error appears inside the function instead of at every caller.',
      },
    ],
    concepts: [
      {
        term: 'Return type inference',
        text: 'Without an annotation, the return type is the union of every `return` expression. A function that returns nothing returns `void`. An arrow function or function expression that can only throw returns `never`, and an `async` function always returns a `Promise` of its result.',
        code: ts(`function ratio(part: number, whole: number) {
  if (whole === 0) return undefined;
  return part / whole;
} // returns number | undefined

const stop = (reason: string) => {
  throw new Error(reason);
}; // (reason: string) => never

async function loadTotal() {
  return 99;
} // () => Promise<number>

const halves = ratio(1, 2) ?? 0;
loadTotal().then((n) => (n > halves ? undefined : stop('unexpected')));`),
      },
      {
        term: 'Optional and default parameters',
        text: '`unit?: string` may be omitted and is then `undefined`, so its type is `string | undefined`. `unit = "px"` may be omitted too and then takes the default. A default applies when the argument is missing or explicitly `undefined`, but not when it is `null`.',
      },
      {
        term: 'Rest parameters',
        text: '`...values: number[]` collects any number of remaining arguments into an array, which is empty when none are passed. A rest parameter must come last.',
      },
      {
        term: 'Function type expressions',
        text: '`type Compare = (a: number, b: number) => number` names a function shape. Parameter names in the type are documentation only; what matters is their position and type.',
      },
      {
        term: 'Assignability of functions',
        text: 'A function with fewer parameters can be used where more are passed, because ignoring arguments is harmless (that is why `map((x) => ...)` works). A function that requires more parameters than the caller passes is rejected. A function type returning `void` accepts functions that return a value; the value is ignored.',
      },
      {
        term: 'Overloads',
        text: 'Several signatures written above one implementation let the return type depend on the arguments. Callers see only the overload signatures; the implementation signature must be compatible with all of them.',
      },
    ],
    syntax: [
      {
        title: 'Parameters and return types',
        code: fragment(
          'typescript',
          `function name(required: string, optional?: number, withDefault = 10, ...rest: string[]): ReturnType {}
const arrow = (a: number, b: number): number => a + b;
type Callback = (error: Error | null, data?: string) => void;
async function load(): Promise<string> {}`,
        ),
      },
    ],
    examples: [
      {
        title: 'Optional, default and explicit `undefined`',
        goal: 'Build URLs with an optional host and port, and see which argument values trigger the default.',
        code: ts(
          `function buildUrl(path: string, host = 'example.com', port?: number): string {
  const portPart = port === undefined ? '' : \`:\${port}\`;
  return \`https://\${host}\${portPart}/\${path}\`;
}

console.log(buildUrl('docs'));
console.log(buildUrl('docs', 'localhost', 4200));
console.log(buildUrl('docs', undefined, 8443));`,
          'https://example.com/docs\nhttps://localhost:4200/docs\nhttps://example.com:8443/docs',
        ),
        steps: [
          'The first call leaves out both: `host` takes its default and `port` is `undefined`.',
          '`port` has type `number | undefined`, so the function must check it before using it.',
          'Passing `undefined` for `host` skips it while still giving a `port`; `undefined` triggers the default just like a missing argument.',
        ],
      },
      {
        title: 'Callbacks with a function type',
        goal: 'Run a list of validation rules over a form field.',
        code: ts(
          `type Validator = (value: string, field: string) => string | null;

const required: Validator = (value, field) => (value.trim() === '' ? \`\${field} is required\` : null);
const noSpaces: Validator = (value) => (value.includes(' ') ? 'must not contain spaces' : null);
const maxLength =
  (limit: number): Validator =>
  (value, field) =>
    value.length > limit ? \`\${field} is longer than \${limit}\` : null;

function validate(value: string, field: string, rules: readonly Validator[]): string[] {
  return rules.map((rule) => rule(value, field)).filter((message) => message !== null);
}

const rules = [required, noSpaces, maxLength(5)];
console.log(validate('', 'username', rules).join('; '));
console.log(validate('Bart Simpson', 'username', rules).join('; '));`,
          'username is required\nmust not contain spaces; username is longer than 5',
        ),
        steps: [
          'Annotating `required` with `Validator` types its parameters by context, so no inline annotations are needed.',
          '`noSpaces` ignores the second parameter, which is allowed: a shorter parameter list fits the type.',
          '`maxLength` is a function that returns a `Validator`, configured by its argument.',
          'The `filter` callback removes `null`, and TypeScript infers it as a type predicate, so the result is `string[]`.',
        ],
      },
      {
        title: 'Rest parameters and overloads',
        goal: 'Join any number of path segments, and parse a value differently depending on its type.',
        code: ts(
          `function joinPath(...segments: string[]): string {
  return segments.filter((s) => s !== '').join('/');
}

function repeatValue(value: string): string[];
function repeatValue(value: number, count: number): number[];
function repeatValue(value: string | number, count = 1): (string | number)[] {
  return typeof value === 'string' ? value.split(',') : Array.from({ length: count }, () => value);
}

console.log(joinPath('api', '', 'v2', 'orders'), JSON.stringify(joinPath()));
console.log(repeatValue('a,b,c').length, repeatValue(7, 3).join('+'));`,
          'api/v2/orders ""\n3 7+7+7',
        ),
        steps: [
          '`segments` is an ordinary `string[]`; with no arguments it is empty, and joining an empty array gives `""`.',
          'The two overloads tell callers that a string gives `string[]` and a number (with a count) gives `number[]`.',
          'Calling `repeatValue(7)` without a count does not match any overload, even though the implementation has a default.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Leaving parameters without types',
        text: 'Under `strict`, `function area(w, h)` is an error because both parameters are implicitly `any`. Annotate them. Callbacks passed directly to typed functions (like `items.map((x) => ...)`) are the exception: their parameters get types from context.',
      },
      {
        title: 'Calling an optional callback without checking',
        text: 'An optional function parameter may be `undefined`, so calling it directly is an error. Use optional call syntax.',
        wrong: fragment(
          'typescript',
          `function save(onSaved?: (id: number) => void) {
  onSaved(1); // onSaved is possibly undefined
}`,
        ),
        right: ts(
          `function save(onSaved?: (id: number) => void): void {
  onSaved?.(1);
}

save();
save((id) => console.log('saved', id));`,
          'saved 1',
        ),
      },
      {
        title: 'Expecting a function with extra parameters to fit',
        text: 'If a type promises callers will pass one argument, a function that needs two would receive `undefined` for the second. TypeScript rejects it; make the extra parameter optional or capture it in a closure instead.',
      },
      {
        title: 'Typing callback parameters by guesswork',
        text: 'Callback parameter types must match what the caller actually passes. In `reduce` over a `string[]`, the element parameter is a `string` whatever you annotate it as; annotate the accumulator through the initial value or the type argument (`reduce<number>(...)`).',
      },
      {
        title: 'Expecting `null` to trigger a default parameter',
        text: 'Defaults apply only to `undefined`. If callers may pass `null`, include it in the type and use `??` inside the function.',
      },
    ],
    api: [
      {
        name: 'Function type',
        signature: '(a: A, b: B) => R',
        summary: 'The type of a function value with these parameters and return type.',
      },
      {
        name: 'Optional parameter',
        signature: 'param?: T',
        summary: 'May be omitted; its type is `T | undefined`.',
      },
      {
        name: 'Default parameter',
        signature: 'param = value',
        summary:
          'Used when the argument is missing or `undefined`; the type is inferred from the value.',
      },
      {
        name: 'Rest parameter',
        signature: '...params: T[]',
        summary: 'Collects the remaining arguments into an array.',
      },
      {
        name: 'void / never',
        signature: '(): void, (): never',
        summary:
          '`void`: returns nothing useful. `never`: does not return normally (throws or loops).',
      },
      {
        name: 'Promise<T>',
        signature: 'async function f(): Promise<T>',
        summary: 'The return type of every `async` function.',
      },
      {
        name: 'Optional call',
        signature: 'callback?.(args)',
        summary: 'Calls the function only if it is not `null` or `undefined`.',
      },
    ],
    patterns: [
      {
        title: 'Options objects instead of long parameter lists',
        text: 'Once a function has more than two or three optional parameters, take one object with optional properties instead. Callers name what they pass, and adding an option later does not change positions.',
        code: ts(
          `interface ResizeOptions {
  width: number;
  height?: number;
  keepAspect?: boolean;
}

function describeResize({ width, height = width, keepAspect = true }: ResizeOptions): string {
  return \`\${width}x\${height}\${keepAspect ? ' (aspect kept)' : ''}\`;
}

console.log(describeResize({ width: 300 }), describeResize({ width: 300, height: 100, keepAspect: false }));`,
          '300x300 (aspect kept) 300x100',
        ),
      },
      {
        title: 'Typed event handlers',
        text: 'Define a handler type once (`type Listener<T> = (event: T) => void`) and use it for subscription APIs, so every listener is checked against the event it receives.',
      },
    ],
    docs: [
      doc(
        'TypeScript Handbook: More on Functions',
        'https://www.typescriptlang.org/docs/handbook/2/functions.html',
      ),
      doc(
        'TypeScript Handbook: Type Compatibility (comparing functions)',
        'https://www.typescriptlang.org/docs/handbook/type-compatibility.html',
      ),
    ],
  },

  // ------------------------------------------------------------------ Generics
  {
    skillId: 'ts-generics',
    version: 1,
    versions: VERSIONS,
    summary:
      'Generics let functions and types work with many types while keeping the link between what goes in and what comes out, which is how reusable code stays fully typed instead of falling back to `any`.',
    objectives: [
      'Write generic functions with type parameters and explain why they beat `any`.',
      'Predict the type arguments TypeScript infers from a call, and pass them explicitly when needed.',
      'Restrict type parameters with `extends` constraints so the function can use what the constraint guarantees.',
      'Use `keyof` and indexed access types (`T[K]`) to type property names and their values.',
      'Declare generic interfaces and type aliases, with defaults for their type parameters.',
    ],
    introduction: [
      {
        kind: 'paragraph',
        text: 'Some functions do not care what type they work with: returning the first element, wrapping a value, grouping a list. Typing such a function with `any` makes it accept everything but also return `any`, and the caller loses all type information. A type parameter, written in angle brackets, keeps it.',
      },
      {
        kind: 'code',
        caption: 'The type parameter `T` connects the argument to the result.',
        code: ts(
          `function firstOf<T>(items: readonly T[]): T | undefined {
  return items[0];
}

const word = firstOf(['kiwi', 'lime']); // string | undefined
const digit = firstOf([3, 4]); // number | undefined

console.log(word?.toUpperCase(), digit);`,
          'KIWI 3',
        ),
      },
      {
        kind: 'paragraph',
        text: 'Read `<T>` as "for some type T, chosen by the caller". At each call TypeScript infers `T` from the arguments: from an array of strings it infers `string`, so the result is `string | undefined` and `word.toUpperCase()` is checked properly. With `any`, a typo like `toUpperCasee` would compile and fail at runtime.',
      },
      {
        kind: 'note',
        tone: 'tip',
        text: 'Type parameters are erased when TypeScript compiles. The JavaScript output of `firstOf` is the same function without `<T>`, so generics cost nothing at runtime, and you cannot inspect `T` at runtime either.',
      },
    ],
    concepts: [
      {
        term: 'Type parameters and inference',
        text: 'A function can declare one or more type parameters (`<T>`, `<K, V>`). TypeScript infers them from the arguments, so you rarely write them at the call site. A function taking `(a: A, b: B)` and returning `[A, B]` returns a tuple of whatever was passed in.',
      },
      {
        term: 'Explicit type arguments',
        text: 'You can write `parse<number>(...)` to choose `T` yourself, for example when it cannot be inferred from the arguments. The arguments are then checked against your choice.',
      },
      {
        term: 'Constraints',
        text: '`<T extends { length: number }>` accepts only types that have a numeric `length`, and in return lets the function body use `length`. Without a constraint, `T` could be anything, so only operations valid for every type are allowed.',
      },
      {
        term: '`keyof` and indexed access',
        text: '`keyof T` is the union of the property names of `T`. `T[K]` is the type of property `K`. Together, `<T, K extends keyof T>` types a function that takes an object and one of its keys and returns that key’s exact value type.',
        code: ts(
          `const defaults = { retries: 3, verbose: false };
type DefaultKey = keyof typeof defaults; // 'retries' | 'verbose'
type RetryValue = (typeof defaults)['retries']; // number

const key: DefaultKey = 'verbose';
const retries: RetryValue = defaults.retries + 1;
console.log(key, retries);`,
          'verbose 4',
        ),
      },
      {
        term: 'Generic types and defaults',
        text: 'Interfaces and type aliases can have type parameters too: `interface Box<T> { value: T }`. A default (`<T = string>`) is used when no type argument is given.',
      },
    ],
    syntax: [
      {
        title: 'Declaring and using type parameters',
        code: fragment(
          'typescript',
          `function f<T>(value: T): T                          // generic function
const g = <T,>(value: T): T => value                // generic arrow function
function h<T extends HasId>(item: T): T              // constraint
function get<T, K extends keyof T>(obj: T, key: K): T[K]
interface Page<T, Cursor = string> { items: T[]; next: Cursor | null }
f<number>(5);                                        // explicit type argument`,
        ),
      },
    ],
    examples: [
      {
        title: 'A constraint that unlocks a property',
        goal: 'Return the longer of two values, for anything that has a length.',
        code: ts(
          `function longest<T extends { length: number }>(a: T, b: T): T {
  return b.length > a.length ? b : a;
}

console.log(longest('pear', 'banana'), longest([1, 2, 3], [4]).join(','));
// longest(10, 20); // error: number has no length property`,
          'banana 1,2,3',
        ),
        steps: [
          'The constraint `{ length: number }` is what makes `a.length` legal inside the function.',
          'Strings and arrays both satisfy it, and the result keeps the caller’s type: a string in, a string out.',
          'Numbers have no `length`, so `longest(10, 20)` is rejected at the call site.',
        ],
      },
      {
        title: 'Type-safe property updates with `keyof`',
        goal: 'Copy an object with one property changed, where the key must exist and the value must match its type.',
        code: ts(
          `interface Product {
  sku: string;
  price: number;
  inStock: boolean;
}

function withField<T, K extends keyof T>(obj: T, key: K, value: T[K]): T {
  return { ...obj, [key]: value };
}

const lamp: Product = { sku: 'LMP-1', price: 40, inStock: true };
const onSale = withField(lamp, 'price', 32);
console.log(onSale.price, lamp.price);
// withField(lamp, 'price', 'cheap'); // error: string is not assignable to number
// withField(lamp, 'color', 'red');   // error: 'color' is not a key of Product`,
          '32 40',
        ),
        steps: [
          '`T` is inferred as `Product` from the first argument.',
          '`K extends keyof T` limits the key to `"sku" | "price" | "inStock"`; here `K` is `"price"`.',
          '`T[K]` is then `Product["price"]`, which is `number`, so the value must be a number.',
          'The function returns a new object, so the original `lamp` keeps its price.',
        ],
      },
      {
        title: 'A generic interface with a default',
        goal: 'Describe a page of results whose item type and cursor type vary.',
        code: ts(
          `interface Page<T, Cursor = string> {
  items: T[];
  next: Cursor | null;
}

function paginate<T>(all: readonly T[], size: number, start = 0): Page<T, number> {
  const end = start + size;
  return { items: all.slice(start, end), next: end < all.length ? end : null };
}

const letters = ['a', 'b', 'c', 'd', 'e'];
const page1 = paginate(letters, 2);
const page2 = paginate(letters, 2, page1.next ?? 0);
console.log(page1.items.join(''), page1.next, page2.items.join(''), page2.next);

const apiPage: Page<string> = { items: ['x'], next: 'cursor-2' };
console.log(apiPage.next);`,
          'ab 2 cd 4\ncursor-2',
        ),
        steps: [
          '`paginate` passes its own `T` through to `Page<T, number>`, so `page1.items` is a `string[]`.',
          '`Page<string>` uses the default for `Cursor`, so `next` is `string | null`.',
          'One interface now serves offset-based and cursor-based paging without duplication.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Using `any` where a type parameter belongs',
        text: '`function wrap(value: any): { value: any }` turns off checking for every caller. A type parameter keeps the caller’s type flowing through: `function wrap<T>(value: T): { value: T }`.',
      },
      {
        title: 'Using properties of an unconstrained type parameter',
        text: 'Inside a generic function, `T` might be any type at all, so `value.id` is an error. Add a constraint that guarantees the property.',
        wrong: fragment(
          'typescript',
          `function idOf<T>(item: T) {
  return item.id; // error: property id does not exist on type T
}`,
        ),
        right: ts(
          `function idOf<T extends { id: number }>(item: T): number {
  return item.id;
}

console.log(idOf({ id: 12, title: 'Report' }));`,
          '12',
        ),
      },
      {
        title: 'An explicit type argument that disagrees with the argument',
        text: 'Writing `wrapValue<string>(42)` fixes `T` as `string` and the number argument is rejected. Usually you should let inference work and only write type arguments when inference cannot.',
      },
      {
        title: 'Trying to use `T` at runtime',
        text: '`typeof T`, `new T()` or `if (T === String)` do not exist in JavaScript, because types are erased. Pass a value instead, such as a factory function `() => T` or a parser.',
      },
      {
        title: 'Type parameters used only once',
        text: 'A type parameter is useful only when it links two places (a parameter and the result, or two parameters). `function log<T>(value: T): void` gains nothing over `function log(value: unknown): void`.',
      },
    ],
    api: [
      {
        name: '<T>',
        signature: 'function f<T>(x: T): T',
        summary: 'Declares a type parameter, inferred at each call.',
      },
      {
        name: 'extends (constraint)',
        signature: '<T extends Shape>',
        summary:
          'Only types assignable to `Shape` are allowed; the body may use `Shape`’s members.',
      },
      {
        name: 'keyof',
        signature: 'keyof T',
        summary: 'The union of the property names of `T`.',
      },
      {
        name: 'Indexed access',
        signature: 'T[K]',
        summary: 'The type of property `K` of `T`.',
      },
      {
        name: 'typeof (type position)',
        signature: 'typeof value',
        summary: 'The type of an existing value, often combined with `keyof`.',
      },
      {
        name: 'Default type argument',
        signature: 'interface Box<T = string>',
        summary: 'Used when no type argument is given.',
      },
    ],
    patterns: [
      {
        title: 'Typed data access layers',
        text: 'A generic `fetchJson<T>(url): Promise<T>` or a repository `Repository<T extends { id: string }>` writes the plumbing once while every caller gets its own entity type. (The type argument is a promise about the data, so validate external data before trusting it.)',
      },
      {
        title: 'Collection helpers',
        text: 'Helpers like grouping, indexing by key or mapping object values are written once with type parameters and reused across every entity type in an application.',
        code: ts(
          `function indexBy<T, K extends keyof T>(items: readonly T[], key: K): Map<T[K], T> {
  return new Map(items.map((item) => [item[key], item]));
}

const staff = [
  { code: 'E1', city: 'Lyon' },
  { code: 'E2', city: 'Porto' },
];
console.log(indexBy(staff, 'code').get('E2')?.city);`,
          'Porto',
        ),
      },
    ],
    docs: [
      doc(
        'TypeScript Handbook: Generics',
        'https://www.typescriptlang.org/docs/handbook/2/generics.html',
      ),
      doc(
        'TypeScript Handbook: Keyof Type Operator',
        'https://www.typescriptlang.org/docs/handbook/2/keyof-types.html',
      ),
      doc(
        'TypeScript Handbook: Indexed Access Types',
        'https://www.typescriptlang.org/docs/handbook/2/indexed-access-types.html',
      ),
    ],
  },

  // ------------------------------------------------------------------ Utility types
  {
    skillId: 'ts-utility-types',
    version: 1,
    versions: VERSIONS,
    summary:
      'Utility types such as `Partial`, `Pick`, `Omit`, `Record` and `ReturnType` build new types from existing ones, so related shapes stay in sync with a single source of truth instead of being copied by hand.',
    objectives: [
      'Derive variants of an object type with `Partial`, `Required`, `Readonly`, `Pick` and `Omit`.',
      'Describe dictionaries and lookup tables with `Record`.',
      'Filter union types with `Exclude`, `Extract` and `NonNullable`.',
      'Extract types from functions with `ReturnType`, `Parameters` and `Awaited`, using `typeof` to refer to a function.',
      'Know that utility types act only at compile time and are shallow.',
    ],
    introduction: [
      {
        kind: 'paragraph',
        text: 'An application often needs several versions of the same shape: the full record, the data a form submits (no `id` yet), the fields an edit may change, the few fields a list shows. Writing each by hand means four copies to keep in sync. Utility types are built-in generic types that compute those variants from one definition.',
      },
      {
        kind: 'code',
        caption: 'Four related types from one interface.',
        code: ts(
          `interface Article {
  id: number;
  title: string;
  body: string;
  tags: string[];
}

type ArticleDraft = Omit<Article, 'id'>; // what a form submits
type ArticlePatch = Partial<ArticleDraft>; // what an edit sends
type ArticleCard = Pick<Article, 'id' | 'title'>; // what a list shows

function applyPatch(article: Article, patch: ArticlePatch): Article {
  return { ...article, ...patch };
}

const draft: ArticleDraft = { title: 'Hello', body: '...', tags: [] };
const saved: Article = { id: 1, ...draft };
const updated = applyPatch(saved, { title: 'Hello again' });
const card: ArticleCard = { id: updated.id, title: updated.title };
console.log(JSON.stringify(card));`,
          '{"id":1,"title":"Hello again"}',
        ),
      },
      {
        kind: 'paragraph',
        text: 'If `Article` gains a property, every derived type follows automatically. Utility types are ordinary generic type aliases (mostly mapped and conditional types), so you can hover over them in an editor to see the computed result.',
      },
      {
        kind: 'note',
        tone: 'warning',
        text: 'Utility types change only what the compiler allows. `Readonly<T>` does not freeze an object, and `Partial<T>` does not add any runtime checks.',
      },
    ],
    concepts: [
      {
        term: 'Property modifiers: `Partial`, `Required`, `Readonly`',
        text: '`Partial<T>` makes every property optional, `Required<T>` removes every `?`, and `Readonly<T>` marks every property `readonly`. All three are shallow: nested objects keep their own modifiers.',
      },
      {
        term: 'Selecting properties: `Pick` and `Omit`',
        text: '`Pick<T, "a" | "b">` keeps only the listed properties; `Omit<T, "a">` keeps all the others. The remaining properties keep their optional and `readonly` modifiers. `Pick` checks that the keys exist in `T`; `Omit` does not.',
      },
      {
        term: '`Record<K, V>`',
        text: 'An object type with a property of type `V` for every key in `K`. With a literal union as `K`, every key is required; with `string`, it is an open dictionary.',
      },
      {
        term: 'Filtering unions',
        text: '`Exclude<U, X>` removes the members of `U` that are assignable to `X`, `Extract<U, X>` keeps only those, and `NonNullable<U>` removes `null` and `undefined`.',
      },
      {
        term: 'Types from functions',
        text: '`ReturnType<F>` is what a function type returns, `Parameters<F>` is a tuple of its parameter types (with names and optional markers), and `Awaited<T>` is what `await` produces, unwrapping nested promises. They take a type, so refer to a function value with `typeof`: `ReturnType<typeof createUser>`.',
      },
    ],
    syntax: [
      {
        title: 'The common utility types',
        code: fragment(
          'typescript',
          `Partial<T>            Required<T>            Readonly<T>
Pick<T, Keys>         Omit<T, Keys>          Record<Keys, Value>
Exclude<Union, X>     Extract<Union, X>      NonNullable<Union>
ReturnType<typeof fn> Parameters<typeof fn>  Awaited<Promise<T>>`,
        ),
      },
    ],
    examples: [
      {
        title: 'A complete table with `Record`',
        goal: 'Store a seat limit for every plan and print them all.',
        code: ts(
          `type Plan = 'free' | 'team' | 'enterprise';

const seatLimit: Record<Plan, number> = { free: 1, team: 25, enterprise: 500 };

for (const [plan, seats] of Object.entries(seatLimit)) {
  console.log(\`\${plan}: \${seats}\`);
}

const upgradeTarget: Plan = 'team';
console.log(seatLimit[upgradeTarget] > seatLimit.free);`,
          'free: 1\nteam: 25\nenterprise: 500\ntrue',
        ),
        steps: [
          'Leaving out `enterprise`, or adding a key that is not a `Plan`, is a compile error.',
          'Indexing with a `Plan` always gives a `number`.',
          '`Object.entries` and `Object.keys` type the keys as `string`, not `Plan`: at runtime an object may carry more properties than its type mentions.',
        ],
      },
      {
        title: 'Deriving types from functions',
        goal: 'Reuse a function’s result and parameter types without writing them out again.',
        code: ts(
          `function createSession(userId: string, ttlMinutes = 30) {
  return { userId, expiresAt: Date.now() + ttlMinutes * 60_000, roles: ['reader'] };
}

type Session = ReturnType<typeof createSession>;
type SessionArgs = Parameters<typeof createSession>; // [userId: string, ttlMinutes?: number]

async function loadSession(id: string): Promise<Session> {
  return createSession(id);
}
type LoadedSession = Awaited<ReturnType<typeof loadSession>>; // Session

function createLoggedSession(...args: SessionArgs): LoadedSession {
  console.log('creating session for', args[0]);
  return createSession(...args);
}

const session = createLoggedSession('u-42', 5);
console.log(session.roles.join(','), session.expiresAt > Date.now());`,
          'creating session for u-42\nreader true',
        ),
        steps: [
          '`typeof createSession` turns the function value into a type, which `ReturnType` and `Parameters` need.',
          '`Session` is `{ userId: string; expiresAt: number; roles: string[] }`, inferred from the function body.',
          '`Parameters` keeps the optional marker, so `createLoggedSession("u-42")` is valid too.',
          '`ReturnType<typeof loadSession>` is `Promise<Session>`; `Awaited` unwraps it to `Session`.',
        ],
      },
      {
        title: 'Filtering unions',
        goal: 'Derive narrower status types from a full list and drop missing values from an array.',
        code: ts(
          `type Status = 'draft' | 'review' | 'published' | 'archived';
type Editable = Exclude<Status, 'published' | 'archived'>; // 'draft' | 'review'
type Live = Extract<Status, 'published' | 'scheduled'>; // 'published'

function canEdit(status: Status): status is Editable {
  return status === 'draft' || status === 'review';
}

const statuses: Status[] = ['draft', 'published', 'review', 'archived'];
const editable: Editable[] = statuses.filter(canEdit);
const live: Live = 'published';
console.log(editable.join(' '), live);

const maybeAuthors: (string | null | undefined)[] = ['Kim', null, 'Ravi', undefined];
const authors: NonNullable<(typeof maybeAuthors)[number]>[] = maybeAuthors.filter((a) => a != null);
console.log(authors.join(' & '));`,
          'draft review published\nKim & Ravi',
        ),
        steps: [
          '`Exclude` removes the two read-only statuses; `Extract` keeps only members present in both lists, so `"scheduled"` disappears.',
          'The type predicate `status is Editable` lets `filter` return `Editable[]`.',
          '`(typeof maybeAuthors)[number]` is the element type, and `NonNullable` strips `null` and `undefined` from it, leaving `string`.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Expecting `Readonly` to freeze the object',
        text: '`Readonly<T>` stops assignments in typed code only; the JavaScript object can still change. Use `Object.freeze` when you need runtime protection (its return type is already `Readonly<T>`).',
      },
      {
        title: 'Forgetting that the modifiers are shallow',
        text: '`Partial<Order>` makes `items` optional, but each item inside keeps all its required properties; `Readonly<Order>` still lets you push to `order.items`. Use `readonly` arrays in the base type, or write a recursive type, when you need deep behavior.',
      },
      {
        title: 'A typo in `Omit` keys',
        text: '`Omit` accepts any key, so `Omit<User, "emial">` compiles and silently omits nothing. `Pick` checks its keys. If this matters, define a stricter helper.',
        right: ts(
          `type StrictOmit<T, K extends keyof T> = Omit<T, K>;

interface Account {
  id: number;
  email: string;
}
type PublicAccount = StrictOmit<Account, 'email'>; // a typo here is now an error
const shown: PublicAccount = { id: 3 };
console.log(shown.id);`,
          '3',
        ),
      },
      {
        title: 'Passing a function instead of its type',
        text: '`ReturnType<createSession>` is an error, because `createSession` is a value. Write `ReturnType<typeof createSession>`.',
      },
      {
        title: 'Expecting `Object.keys` to return the `Record` keys',
        text: '`Object.keys` and `Object.entries` always type keys as `string`. Keep a typed array of the keys (`const plans = ["free", "team"] as const`) when you need to iterate them with their literal types.',
      },
    ],
    api: [
      { name: 'Partial<T>', summary: 'Every property optional.' },
      { name: 'Required<T>', summary: 'Every property required (removes `?`).' },
      { name: 'Readonly<T>', summary: 'Every property `readonly`, at compile time only.' },
      {
        name: 'Pick<T, K>',
        summary: 'Only the properties named in `K` (which must be keys of `T`).',
      },
      { name: 'Omit<T, K>', summary: 'Every property except those named in `K`.' },
      { name: 'Record<K, V>', summary: 'An object with a `V` property for each key in `K`.' },
      { name: 'Exclude<U, X>', summary: 'Members of the union `U` not assignable to `X`.' },
      { name: 'Extract<U, X>', summary: 'Members of the union `U` assignable to `X`.' },
      { name: 'NonNullable<T>', summary: '`T` without `null` and `undefined`.' },
      {
        name: 'ReturnType<F>',
        signature: 'ReturnType<typeof fn>',
        summary: 'The return type of a function type.',
      },
      {
        name: 'Parameters<F>',
        signature: 'Parameters<typeof fn>',
        summary: 'A labeled tuple of a function type’s parameters.',
      },
      {
        name: 'Awaited<T>',
        signature: 'Awaited<Promise<T>>',
        summary: 'The value `await` produces, unwrapping nested promises.',
      },
    ],
    patterns: [
      {
        title: 'Create, update and view models',
        text: 'Keep one entity interface and derive the rest: `Omit<Entity, "id" | "createdAt">` for creation, `Partial<...>` for patches and `Pick<...>` for summaries. Database or API changes then ripple through the types automatically.',
      },
      {
        title: 'Types that follow the implementation',
        text: 'When a factory function or an API client already defines a shape, derive the type with `ReturnType` and `Awaited` instead of declaring it separately, so the two can never disagree.',
      },
    ],
    docs: [
      doc(
        'TypeScript Handbook: Utility Types',
        'https://www.typescriptlang.org/docs/handbook/utility-types.html',
      ),
      doc(
        'TypeScript Handbook: Typeof Type Operator',
        'https://www.typescriptlang.org/docs/handbook/2/typeof-types.html',
      ),
      doc(
        'TypeScript Handbook: Mapped Types',
        'https://www.typescriptlang.org/docs/handbook/2/mapped-types.html',
      ),
    ],
  },
];
