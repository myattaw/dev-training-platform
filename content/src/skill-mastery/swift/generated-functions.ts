import type { QuestionSource } from '@pracstack/content-model';
import { functionsAdvancedFamilies } from './advanced';
import { generatedOutputs } from '../generated';
import { closuresFamilies, functionsFamilies } from './flow-functions';
import { ints, list, strLiteral, strs, sw, tagged, written } from './generated-helpers';

/**
 * Generated versions of the Swift functions and closures output questions
 * (see ../generated.ts). Each `render` follows the program step by step
 * (default arguments, `inout` copy-back, autoclosure evaluation, captured
 * variables); the build runs every program on the real Swift toolchain.
 */

const functionQuestions = [...functionsFamilies, ...functionsAdvancedFamilies];

const NAMES = ['ana', 'bo', 'cyrus', 'dee', 'eliza', 'finn', 'gus', 'hana'] as const;

export const functionsGenerated: readonly QuestionSource[] = [
  // Variadic parameters with a default argument.
  ...generatedOutputs({
    family: 'swift-default-variadic',
    difficulty: 2,
    language: 'swift',
    hints: [
      'A variadic parameter arrives as an array (possibly empty); an omitted argument uses its default.',
    ],
    count: 7,
    exclude: written(functionQuestions, 'swift-default-variadic'),
    params: (r) => {
      const bonus = r.int(1, 10);
      const calls = [0, 1, 2].map(() => ({
        values: Array.from({ length: r.int(0, 3) }, () => r.int(1, 20)),
        bonus: r.chance(0.4) ? r.int(0, 5) : undefined,
      }));
      if (!calls.some((c) => c.bonus === undefined) || !calls.some((c) => c.values.length === 0))
        return undefined;
      return { bonus, calls };
    },
    render: ({ bonus, calls }) => {
      const results = calls.map((c) => c.values.reduce((a, b) => a + b, c.bonus ?? bonus));
      const callCode = (c: (typeof calls)[number]) =>
        `total(${[...c.values.map(String), ...(c.bonus === undefined ? [] : [`bonus: ${c.bonus}`])].join(', ')})`;
      return {
        code: sw`func total(_ values: Int..., bonus: Int = ${bonus}) -> Int {
    values.reduce(bonus, +)
}
${calls.map((c) => `print(${callCode(c)})`).join('\n')}`,
        output: results.join('\n'),
        why: `\`values\` is an array of the arguments, and the sum starts from \`bonus\`. ${calls
          .map(
            (c, i) =>
              `\`${callCode(c)}\`: ${c.values.length ? `[${c.values.join(', ')}]` : 'no values (an empty array)'} plus ${c.bonus === undefined ? `the default bonus ${bonus}` : `bonus ${c.bonus}`} = ${results[i]}`,
          )
          .join('. ')}.`,
      };
    },
  }),
  // inout: changes are copied back to the caller.
  ...generatedOutputs({
    family: 'swift-inout',
    difficulty: 3,
    language: 'swift',
    hints: [
      'An `inout` parameter is copied in, can be modified, and is copied back to the caller when the function returns.',
    ],
    count: 8,
    exclude: written(functionQuestions, 'swift-inout'),
    params: (r) => ({
      values: Array.from({ length: 3 }, () => r.int(1, 9)),
      i: r.int(0, 2),
      j: r.int(0, 2),
      g: r.int(3, 5),
      total: r.int(5, 20),
      f: r.int(2, 4),
      plain: r.chance(0.5),
    }),
    render: ({ values, i, j, g, total, f, plain }) => {
      const out = [...values];
      out[i] = out[i]! * 2;
      out[j] = out[j]! * g;
      const t = plain ? total : total * f;
      return {
        code: plain
          ? sw`func scale(_ x: inout Int, by factor: Int = 2) { x *= factor }
func scaled(_ x: Int, by factor: Int) -> Int { x * factor }
var values = ${ints(values)}
scale(&values[${i}])
scale(&values[${j}], by: ${g})
var total = ${total}
_ = scaled(total, by: ${f})
print(values, total)`
          : sw`func scale(_ x: inout Int, by factor: Int = 2) { x *= factor }
var values = ${ints(values)}
scale(&values[${i}])
scale(&values[${j}], by: ${g})
var total = ${total}
scale(&total, by: ${f})
print(values, total)`,
        output: `${ints(out)} ${t}`,
        why: `\`scale(&values[${i}])\` doubles element ${i} (the default factor is 2), and \`scale(&values[${j}], by: ${g})\` multiplies element ${j} by ${g}${i === j ? ' again' : ''}: ${ints(out)}. ${plain ? `\`scaled\` takes \`total\` by value and its result is discarded, so \`total\` stays ${total}.` : `\`scale(&total, by: ${f})\` writes ${total} × ${f} = ${t} back into \`total\`.`}`,
      };
    },
  }),
  // A dictionary of functions.
  ...generatedOutputs({
    family: 'swift-function-types',
    difficulty: 4,
    language: 'swift',
    hints: ['Functions are values: they can be stored in a dictionary and looked up by key.'],
    count: 7,
    exclude: written(functionQuestions, 'swift-function-types'),
    params: (r) => ({
      symbols: r.sample(['+', '-', '*', '/', '%'] as const, 3),
      a: r.int(4, 15),
      b: r.int(2, 9),
    }),
    render: ({ symbols, a, b }) => {
      const run = (s: string): string | undefined =>
        s === '+'
          ? String(a + b)
          : s === '-'
            ? String(a - b)
            : s === '*'
              ? String(a * b)
              : undefined;
      const lines = symbols.map((s) => `${s} ${run(s) ?? 'unsupported'}`);
      const missing = symbols.filter((s) => run(s) === undefined);
      return {
        interesting: missing.length > 0 && missing.length < 3,
        code: sw`func add(_ a: Int, _ b: Int) -> Int { a + b }
func subtract(_ a: Int, _ b: Int) -> Int { a - b }
func multiply(_ a: Int, _ b: Int) -> Int { a * b }
let operations: [String: (Int, Int) -> Int] = ["+": add, "-": subtract, "*": multiply]
for symbol in ${strLiteral(symbols)} {
    if let op = operations[symbol] {
        print(symbol, op(${a}, ${b}))
    } else {
        print(symbol, "unsupported")
    }
}`,
        output: lines.join('\n'),
        why: `The loop follows the array's order. A dictionary lookup returns an Optional function: for ${list(symbols.filter((s) => run(s) !== undefined).map((s) => `"${s}"`))} it finds one and calls it with ${a} and ${b}; there is no entry for ${list(missing.map((s) => `"${s}"`))}, so \`if let\` falls through to "unsupported".`,
      };
    },
  }),
  // Functions returning and composing functions.
  ...tagged(
    'c',
    generatedOutputs({
      family: 'swift-function-types',
      difficulty: 4,
      language: 'swift',
      hints: ['`compose(f, g)` here calls `f` first, then passes its result to `g`.'],
      count: 7,
      exclude: written(functionQuestions, 'swift-function-types'),
      params: (r) => ({ k: r.int(1, 9), m: r.int(2, 5), x: r.int(1, 12) }),
      render: ({ k, m, x }) => {
        const first = (x + k) * m;
        const second = x * m + k;
        return {
          code: sw`func makeScaler(_ factor: Int) -> (Int) -> Int {
    { $0 * factor }
}
func compose(_ f: @escaping (Int) -> Int, _ g: @escaping (Int) -> Int) -> (Int) -> Int {
    { g(f($0)) }
}
let add: (Int) -> Int = { $0 + ${k} }
let times = makeScaler(${m})
print(compose(add, times)(${x}), compose(times, add)(${x}))`,
          output: `${first} ${second}`,
          why: `\`makeScaler(${m})\` returns a closure that multiplies by ${m}. \`compose(add, times)\` adds first: (${x} + ${k}) × ${m} = ${first}. \`compose(times, add)\` multiplies first: ${x} × ${m} + ${k} = ${second}.`,
        };
      },
    }),
  ),
  // @autoclosure: evaluated only when called.
  ...generatedOutputs({
    family: 'swift-autoclosure',
    difficulty: 4,
    language: 'swift',
    hints: [
      'An `@autoclosure` parameter wraps the argument expression in a closure, so it is evaluated only if and when the function calls it.',
    ],
    count: 7,
    exclude: written(functionQuestions, 'swift-autoclosure'),
    params: (r) => {
      const calls = Array.from({ length: r.int(3, 4) }, () => ({
        on: r.chance(0.5),
        n: r.int(1, 9),
      }));
      if (!calls.some((c) => c.on) || !calls.some((c) => !c.on)) return undefined;
      return { calls, k: r.int(2, 5) };
    },
    render: ({ calls, k }) => {
      const out = calls.flatMap((c) => (c.on ? [`computing ${c.n}`, `value ${c.n * k}`] : []));
      return {
        code: sw`func expensive(_ n: Int) -> Int {
    print("computing \(n)")
    return n * ${k}
}
func debugLog(_ enabled: Bool, _ value: @autoclosure () -> Int) {
    if enabled { print("value \(value())") }
}
${calls.map((c) => `debugLog(${c.on}, expensive(${c.n}))`).join('\n')}`,
        output: out.join('\n'),
        why: `\`expensive(n)\` is not called at the call site: \`@autoclosure\` wraps it, and \`debugLog\` calls it only when \`enabled\` is \`true\`. So only ${list(calls.filter((c) => c.on).map((c) => `expensive(${c.n})`))} run${calls.filter((c) => c.on).length === 1 ? 's' : ''}, each printing "computing" just before the value it returns (n × ${k}) is printed.`,
      };
    },
  }),
];

export const closuresGenerated: readonly QuestionSource[] = [
  // Trailing closures, $0/$1 and operator functions as sort orders.
  ...generatedOutputs({
    family: 'swift-closure-syntax',
    difficulty: 1,
    language: 'swift',
    hints: [
      'Closures can drop parameter types, `return` and even parameter names (`$0`, `$1`) when the context makes them clear.',
    ],
    count: 7,
    exclude: written(closuresFamilies, 'swift-closure-syntax'),
    params: (r) => {
      const tens = r.sample([1, 2, 3, 4, 5, 6, 7, 8, 9], 4);
      const ones = r.sample([0, 1, 2, 3, 4, 5, 6, 7, 8, 9], 4);
      return {
        values: tens.map((t, i) => t * 10 + ones[i]!),
        key: r.pick(['last', 'tens'] as const),
        second: r.pick(['>', '<'] as const),
      };
    },
    render: ({ values, key, second }) => {
      const byKey =
        key === 'last'
          ? [...values].sort((a, b) => (a % 10) - (b % 10))
          : [...values].sort((a, b) => Math.trunc(b / 10) - Math.trunc(a / 10));
      const plain = [...values].sort((a, b) => (second === '<' ? a - b : b - a));
      const interesting = ints(byKey) !== ints(plain);
      return {
        interesting,
        code: sw`let prices = ${ints(values)}
let a = prices.sorted { ${key === 'last' ? '$0 % 10 < $1 % 10' : '$0 / 10 > $1 / 10'} }
let b = prices.sorted(by: ${second})
print(a)
print(b)`,
        output: `${ints(byKey)}\n${ints(plain)}`,
        why: `The trailing closure compares ${key === 'last' ? 'last digits (`% 10`), smallest first' : 'tens digits (`/ 10`), largest first'}: ${ints(byKey)}. \`sorted(by: ${second})\` passes the \`${second}\` operator function itself as the comparison, so it sorts ${second === '<' ? 'ascending' : 'descending'}: ${ints(plain)}.`,
      };
    },
  }),
  // filter / map / reduce, in either order.
  ...generatedOutputs({
    family: 'swift-map-filter-reduce',
    difficulty: 2,
    language: 'swift',
    hints: [
      '`map` transforms every element, `filter` keeps matching ones, `reduce` combines them into one value.',
    ],
    count: 8,
    exclude: written(closuresFamilies, 'swift-map-filter-reduce'),
    params: (r) => ({
      orders: Array.from({ length: 5 }, () => r.int(2, 40)),
      limit: r.int(10, 25),
      k: r.int(2, 3),
      mapFirst: r.chance(0.5),
    }),
    render: ({ orders, limit, k, mapFirst }) => {
      const mapped = mapFirst ? orders.map((o) => o * k) : orders;
      const kept = mapped.filter((o) => o >= limit);
      const final = mapFirst ? kept : kept.map((o) => o * k);
      const total = final.reduce((a, b) => a + b, 0);
      const changes = mapFirst
        ? orders.filter((o) => o < limit && o * k >= limit).length > 0
        : orders.some((o) => o < limit && o * k >= limit);
      return {
        interesting: changes && final.length > 0 && kept.length < mapped.length,
        code: sw`let orders = ${ints(orders)}
let total = orders
${mapFirst ? `    .map { $0 * ${k} }\n    .filter { $0 >= ${limit} }` : `    .filter { $0 >= ${limit} }\n    .map { $0 * ${k} }`}
    .reduce(0, +)
print(total)`,
        output: String(total),
        why: mapFirst
          ? `\`map\` runs first, so the filter sees the multiplied values ${ints(mapped)} and keeps ${ints(kept)} (at least ${limit}). \`reduce(0, +)\` adds them: ${total}.`
          : `\`filter\` runs first on the original values and keeps ${ints(kept)} (at least ${limit}); \`map\` then multiplies them by ${k}: ${ints(final)}. \`reduce(0, +)\` adds them: ${total}.`,
      };
    },
  }),
  // The same three operations on strings.
  ...tagged(
    's',
    generatedOutputs({
      family: 'swift-map-filter-reduce',
      difficulty: 2,
      language: 'swift',
      hints: ['`reduce` with a starting value of `""` builds a string step by step.'],
      count: 7,
      exclude: written(closuresFamilies, 'swift-map-filter-reduce'),
      params: (r) => ({ names: r.sample(NAMES, r.int(3, 4)), n: r.int(2, 4) }),
      render: ({ names, n }) => {
        const lengths = names.map((s) => s.length);
        const long = names.filter((s) => s.length > n).map((s) => s.toUpperCase());
        const initials = names.map((s) => s[0]).join('');
        return {
          interesting: long.length > 0 && long.length < names.length,
          code: sw`let names = ${strLiteral(names)}
let lengths = names.map { $0.count }
let long = names.filter { $0.count > ${n} }.map { $0.uppercased() }
let initials = names.reduce("") { $0 + $1.prefix(1) }
print(lengths, long, initials)`,
          output: `${ints(lengths)} ${strs(long)} ${initials}`,
          why: `\`map\` gives the lengths ${ints(lengths)}. \`filter\` keeps the names longer than ${n} characters before \`map\` uppercases them: ${strs(long)}. \`reduce\` starts from "" and appends each first letter: "${initials}".`,
        };
      },
    }),
  ),
  // Each counter closure captures its own variable.
  ...generatedOutputs({
    family: 'swift-capturing-values',
    difficulty: 3,
    language: 'swift',
    hints: [
      'Each call of `makeCounter` creates a new `count` variable, captured by its own closure.',
    ],
    count: 7,
    exclude: written(closuresFamilies, 'swift-capturing-values'),
    params: (r) => {
      const calls = Array.from({ length: r.int(4, 5) }, () => r.pick(['a', 'b'] as const));
      if (!calls.includes('a') || !calls.includes('b')) return undefined;
      return { calls, stepA: r.int(1, 3), stepB: r.int(1, 5) };
    },
    render: ({ calls, stepA, stepB }) => {
      const counts = { a: 0, b: 0 };
      const results = calls.map((c) => (counts[c] += c === 'a' ? stepA : stepB));
      return {
        code: sw`func makeCounter(step: Int) -> () -> Int {
    var count = 0
    return {
        count += step
        return count
    }
}
let a = makeCounter(step: ${stepA})
let b = makeCounter(step: ${stepB})
print(${calls.map((c) => `${c}()`).join(', ')})`,
        output: results.join(' '),
        why: `\`a\` and \`b\` each captured their own \`count\`, which lives on between calls. \`a\` adds ${stepA} per call and \`b\` adds ${stepB}, independently, so the calls in order return ${results.join(', ')}.`,
      };
    },
  }),
  // Closures capture the variable, not a copy of its value.
  ...tagged(
    's',
    generatedOutputs({
      family: 'swift-capturing-values',
      difficulty: 3,
      language: 'swift',
      hints: ['A closure captures variables, not just their values at creation time.'],
      count: 7,
      exclude: written(closuresFamilies, 'swift-capturing-values'),
      params: (r) => {
        const steps = Array.from({ length: r.int(4, 6) }, () =>
          r.pick(['add', 'add', 'report', 'reset'] as const),
        );
        if (!steps.includes('reset') || steps.filter((s) => s === 'report').length < 2)
          return undefined;
        if (steps[steps.length - 1] !== 'report') steps.push('report');
        return { steps, start: r.int(0, 5), k: r.int(2, 10), reset: r.int(1, 9) };
      },
      render: ({ steps, start, k, reset }) => {
        let total = start;
        const out: string[] = [];
        const lines = steps.map((s) => {
          if (s === 'add') {
            total += k;
            return 'add()';
          }
          if (s === 'reset') {
            total = reset;
            return `total = ${reset}`;
          }
          out.push(`total ${total}`);
          return 'report()';
        });
        return {
          code: sw`var total = ${start}
let add = { total += ${k} }
let report = { print("total", total) }
${lines.join('\n')}`,
          output: out.join('\n'),
          why: `Both closures capture the variable \`total\` itself, not its value when they were created. So \`add\` changes the same variable that \`report\` reads, and the direct assignment \`total = ${reset}\` is seen by both: the reports show ${list(out.map((o) => o.slice(6)))}.`,
        };
      },
    }),
  ),
];
