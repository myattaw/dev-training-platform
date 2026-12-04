import type { QuestionSource } from '@pracstack/content-model';
import { generatedOutputs, type Rng } from '../generated';
import { lambdasFamilies, optionalFamilies, streamsFamilies } from './functional';

/**
 * Generated versions of the Java lambda, stream and Optional output questions
 * (see ../generated.ts). Each `render` works out the answer with the same
 * semantics as the Java program (integer arithmetic only, no hash ordering);
 * the build then compiles and runs every program on the real JDK and fails if
 * it prints anything else.
 */

/** Outputs of the hand-written questions of a family: generated versions never repeat them. */
const handWritten = (questions: readonly QuestionSource[], family: string): string[] =>
  questions.flatMap((q) =>
    q.family === family && q.format === 'predict-output' ? [q.answer.output] : [],
  );

/** Ids of a second (third, …) template of a family start with a letter, so they never clash. */
const tagged =
  (letter: string) =>
  (questions: readonly QuestionSource[]): QuestionSource[] =>
    questions.map((q) => ({ ...q, id: q.id.replace('-gen-', `-gen-${letter}`) }));

/** `List.toString()` in Java. */
const jlist = (items: readonly (string | number)[]): string => `[${items.join(', ')}]`;
/** A Java string literal (the values used here need no escaping). */
const lit = (s: string): string => `"${s}"`;
const list = (items: readonly string[]): string =>
  items.length <= 1
    ? (items[0] ?? '')
    : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);
const distinctInts = (r: Rng, n: number, min: number, max: number): number[] => {
  const pool = Array.from({ length: max - min + 1 }, (_, i) => min + i);
  return r.sample(pool, n);
};
const compare = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);

// ================================================================ lambdas

const FUNCTIONAL_HINTS = [
  '`Predicate<T>` tests (`test`), `Function<T, R>` transforms (`apply`), `Consumer<T>` accepts (`accept`) and `Supplier<T>` provides (`get`).',
];
const METHOD_REF_HINTS = [
  '`Type::instanceMethod` uses the first argument as the receiver; `object::method` binds a specific object.',
  '`Type::new` refers to a constructor.',
];

const MULTIPLIERS: Record<number, string> = {
  2: 'twice',
  3: 'triple',
  4: 'quadruple',
  5: 'timesFive',
};

interface Combo {
  readonly code: string;
  readonly test: (large: boolean, even: boolean) => boolean;
  readonly words: string;
}

const combos = (t: number): readonly Combo[] => [
  {
    code: 'large.and(even)',
    test: (l, e) => l && e,
    words: `greater than ${t} and even`,
  },
  { code: 'large.or(even)', test: (l, e) => l || e, words: `greater than ${t} or even (or both)` },
  { code: 'large.negate()', test: (l) => !l, words: `not greater than ${t}` },
  {
    code: 'large.and(even.negate())',
    test: (l, e) => l && !e,
    words: `greater than ${t} and odd`,
  },
  {
    code: 'large.negate().or(even)',
    test: (l, e) => !l || e,
    words: `at most ${t}, or even`,
  },
  {
    code: 'even.negate().and(large.negate())',
    test: (l, e) => !e && !l,
    words: `odd and at most ${t}`,
  },
];

type Step = 'upper' | 'lower' | 'strip' | 'prefix';
const STEP_CODE: Record<Step, string> = {
  upper: 'String::toUpperCase',
  lower: 'String::toLowerCase',
  strip: 'String::strip',
  prefix: 'prefix::concat',
};
const STEP_NAME: Record<Step, string> = {
  upper: 'upper',
  lower: 'lower',
  strip: 'strip',
  prefix: 'withPrefix',
};
const applyStep = (step: Step, s: string, prefix: string): string =>
  step === 'upper'
    ? s.toUpperCase()
    : step === 'lower'
      ? s.toLowerCase()
      : step === 'strip'
        ? s.trim()
        : prefix + s;

type Reducer = 'max' | 'min' | 'sum';
const REDUCER_CODE: Record<Reducer, string> = {
  max: 'Math::max',
  min: 'Math::min',
  sum: 'Integer::sum',
};
const reduceStep = (op: Reducer, a: number, b: number): number =>
  op === 'max' ? Math.max(a, b) : op === 'min' ? Math.min(a, b) : a + b;

export const lambdasGenerated: readonly QuestionSource[] = [
  ...generatedOutputs({
    family: 'java-functional-interfaces',
    difficulty: 1,
    language: 'java',
    hints: [
      ...FUNCTIONAL_HINTS,
      '`f.andThen(g)` runs `f` first and then `g`; `f.compose(g)` runs `g` first.',
    ],
    count: 8,
    exclude: handWritten(lambdasFamilies, 'java-functional-interfaces'),
    params: (r) => ({
      a: r.int(1, 9),
      b: r.int(2, 5),
      n: r.int(2, 12),
      add: r.pick(['addFee', 'addTax', 'addBonus', 'addShipping']),
      andThenFirst: r.chance(0.5),
    }),
    render: ({ a, b, n, add, andThenFirst }) => {
      const mul = MULTIPLIERS[b]!;
      const andThen = (n + a) * b;
      const compose = n * b + a;
      const lines = andThenFirst
        ? [`${add}.andThen(${mul}).apply(${n})`, `${add}.compose(${mul}).apply(${n})`]
        : [`${add}.compose(${mul}).apply(${n})`, `${add}.andThen(${mul}).apply(${n})`];
      const results = andThenFirst ? [andThen, compose] : [compose, andThen];
      return {
        code: `import java.util.function.Function;

public class Main {
    public static void main(String[] args) {
        Function<Integer, Integer> ${add} = x -> x + ${a};
        Function<Integer, Integer> ${mul} = x -> x * ${b};
        System.out.println(${lines[0]});
        System.out.println(${lines[1]});
    }
}`,
        output: results.join('\n'),
        why: `\`${add}.andThen(${mul})\` runs \`${add}\` first and then \`${mul}\`: (${n} + ${a}) × ${b} = ${andThen}. \`${add}.compose(${mul})\` runs \`${mul}\` first: ${n} × ${b} + ${a} = ${compose}.`,
      };
    },
  }),
  ...tagged('p')(
    generatedOutputs({
      family: 'java-functional-interfaces',
      difficulty: 1,
      language: 'java',
      hints: [
        ...FUNCTIONAL_HINTS,
        '`and`, `or` and `negate` combine predicates into new predicates.',
      ],
      count: 8,
      exclude: handWritten(lambdasFamilies, 'java-functional-interfaces'),
      params: (r) => {
        const values = distinctInts(r, 5, 1, 30);
        const t = r.pick([5, 10, 12, 15, 20]);
        const [c1, c2] = r.sample(combos(t), 2) as [Combo, Combo];
        return { values, t, c1, c2 };
      },
      render: ({ values, t, c1, c2 }) => {
        const pick = (c: Combo) => values.filter((v) => c.test(v > t, v % 2 === 0));
        const r1 = pick(c1);
        const r2 = pick(c2);
        return {
          interesting: jlist(r1) !== jlist(r2) && (r1.length > 0 || r2.length > 0),
          code: `import java.util.ArrayList;
import java.util.List;
import java.util.function.Predicate;

public class Main {
    static List<Integer> select(List<Integer> values, Predicate<Integer> rule) {
        List<Integer> out = new ArrayList<>();
        for (int v : values) if (rule.test(v)) out.add(v);
        return out;
    }

    public static void main(String[] args) {
        List<Integer> values = List.of(${values.join(', ')});
        Predicate<Integer> large = v -> v > ${t};
        Predicate<Integer> even = v -> v % 2 == 0;
        System.out.println(select(values, ${c1.code}));
        System.out.println(select(values, ${c2.code}));
    }
}`,
          output: `${jlist(r1)}\n${jlist(r2)}`,
          why: `\`${c1.code}\` keeps the values that are ${c1.words}: ${jlist(r1)}. \`${c2.code}\` keeps the values that are ${c2.words}: ${jlist(r2)}. Each combined predicate is a new \`Predicate\`; \`select\` keeps the original order.`,
        };
      },
    }),
  ),
  ...generatedOutputs({
    family: 'java-method-references',
    difficulty: 2,
    language: 'java',
    hints: [...METHOD_REF_HINTS, '`first.andThen(second)` applies `first` and then `second`.'],
    count: 8,
    exclude: handWritten(lambdasFamilies, 'java-method-references'),
    params: (r) => ({
      steps: r.sample(['upper', 'lower', 'strip', 'prefix'] as const, 2) as [Step, Step],
      words: r.sample([' a1', 'b2 ', 'Pen', ' Ink ', 'cd', 'X9'], r.int(2, 3)),
      prefix: r.pick(['sku-', 'ID:', 'item-']),
    }),
    render: ({ steps, words, prefix }) => {
      const [s1, s2] = steps;
      const run = (a: Step, b: Step, w: string) => applyStep(b, applyStep(a, w, prefix), prefix);
      const results = words.map((w) => run(s1, s2, w));
      const swapped = words.map((w) => run(s2, s1, w));
      const traces = words.map(
        (w) =>
          `${JSON.stringify(w)} → ${JSON.stringify(applyStep(s1, w, prefix))} → ${JSON.stringify(run(s1, s2, w))}`,
      );
      const bound = steps.includes('prefix')
        ? ` \`prefix::concat\` is bound to the \`prefix\` object, so it computes \`prefix.concat(s)\` (the prefix goes in front), while the \`String::\` references call the method on each element.`
        : ' Each `String::` reference calls the method on the element itself.';
      return {
        interesting: results.join() !== swapped.join(),
        code: `import java.util.List;
import java.util.function.Function;

public class Main {
    public static void main(String[] args) {
        String prefix = ${lit(prefix)};
        Function<String, String> ${STEP_NAME[s1]} = ${STEP_CODE[s1]};
        Function<String, String> ${STEP_NAME[s2]} = ${STEP_CODE[s2]};
        List.of(${words.map(lit).join(', ')}).stream()
            .map(${STEP_NAME[s1]}.andThen(${STEP_NAME[s2]}))
            .forEach(s -> System.out.println("[" + s + "]"));
    }
}`,
        output: results.map((s) => `[${s}]`).join('\n'),
        why: `\`${STEP_NAME[s1]}.andThen(${STEP_NAME[s2]})\` applies \`${STEP_CODE[s1]}\` first, then \`${STEP_CODE[s2]}\`: ${traces.join('; ')}.${bound} In the other order the results would differ.`,
      };
    },
  }),
  ...tagged('r')(
    generatedOutputs({
      family: 'java-method-references',
      difficulty: 2,
      language: 'java',
      hints: [
        ...METHOD_REF_HINTS,
        '`reduce(identity, op)` starts from `identity`, which must not change the result.',
      ],
      count: 8,
      exclude: handWritten(lambdasFamilies, 'java-method-references'),
      params: (r) => ({
        op: r.pick(['max', 'min', 'sum'] as const),
        identity: r.pick([0, 1, 10, 100]),
        values: distinctInts(r, r.int(3, 4), 2, 60),
        texts: r.sample(['07', '+3', '-4', '12', '0010', '5'], r.int(2, 3)),
      }),
      render: ({ op, identity, values, texts }) => {
        const result = values.reduce((acc, v) => reduceStep(op, acc, v), identity);
        const natural = values.reduce((acc, v) => reduceStep(op, acc, v));
        const sum = texts.reduce((acc, t) => acc + Number.parseInt(t, 10), 0);
        const opWord =
          op === 'sum'
            ? 'adds two values'
            : `keeps the ${op === 'max' ? 'larger' : 'smaller'} of two values`;
        const identityNote =
          result === natural
            ? `The identity ${identity} does not change the result here.`
            : `The identity ${identity} is not neutral for \`${REDUCER_CODE[op]}\`, so it changes the result: without it, the answer would be ${natural}.`;
        return {
          code: `import java.util.List;
import java.util.function.BinaryOperator;

public class Main {
    public static void main(String[] args) {
        BinaryOperator<Integer> combine = ${REDUCER_CODE[op]};
        System.out.println(List.of(${values.join(', ')}).stream().reduce(${identity}, combine));
        System.out.println(List.of(${texts.map(lit).join(', ')}).stream().mapToInt(Integer::parseInt).sum());
    }
}`,
          output: `${result}\n${sum}`,
          why: `\`${REDUCER_CODE[op]}\` is a static method reference that ${opWord}, and \`reduce\` starts from the identity ${identity}: the result is ${result}. ${identityNote} \`Integer::parseInt\` accepts leading zeros and a sign, so ${texts.map(lit).join(', ')} add up to ${sum}.`,
        };
      },
    }),
  ),
];

// ================================================================ streams

const STATUSES = ['PAID', 'NEW', 'CANCELLED'] as const;
const PRODUCTS = ['pen', 'ink', 'paper', 'pad', 'clip', 'tape'] as const;
const REGIONS = ['EU', 'US', 'APAC'] as const;

/** `Map.toString()` of a sorted map (TreeMap). */
const jmap = (entries: readonly (readonly [string, string | number])[]): string =>
  `{${entries.map(([k, v]) => `${k}=${v}`).join(', ')}}`;

type Terminal = 'forEach' | 'findFirst' | 'limit';
interface Filter {
  readonly code: string;
  readonly test: (n: number) => boolean;
  readonly words: string;
}

export const streamsGenerated: readonly QuestionSource[] = [
  ...generatedOutputs({
    family: 'java-stream-pipelines',
    difficulty: 1,
    language: 'java',
    hints: [
      'A stream pipeline has a source, zero or more intermediate operations (`filter`, `map`) and one terminal operation (`toList`, `count`, `sum`).',
    ],
    count: 6,
    exclude: handWritten(streamsFamilies, 'java-stream-pipelines'),
    params: (r) => {
      const orders = Array.from({ length: r.int(4, 5) }, () => ({
        status: r.pick(STATUSES),
        total: r.int(2, 60) * 5,
      }));
      const [summed, counted] = r.sample(STATUSES, 2) as [string, string];
      return { orders, summed, counted };
    },
    render: ({ orders, summed, counted }) => {
      const matching = orders.filter((o) => o.status === summed);
      const sum = matching.reduce((a, o) => a + o.total, 0);
      const count = orders.filter((o) => o.status === counted).length;
      return {
        interesting: matching.length >= 1 && matching.length < orders.length,
        code: `import java.util.List;

public class Main {
    public static void main(String[] args) {
        List<Order> orders = List.of(
${orders.map((o) => `            new Order(${lit(o.status)}, ${o.total})`).join(',\n')});
        int total = orders.stream()
            .filter(o -> o.status().equals(${lit(summed)}))
            .mapToInt(Order::total)
            .sum();
        long count = orders.stream().filter(o -> o.status().equals(${lit(counted)})).count();
        System.out.println(total + " " + count);
    }
}

record Order(String status, int total) {}`,
        output: `${sum} ${count}`,
        why: `The first pipeline keeps the ${summed} orders (${matching.map((o) => o.total).join(' + ')}) and sums their totals: ${sum}. The second counts the ${counted} orders: ${count}. Each pipeline starts a new stream from the list.`,
      };
    },
  }),
  ...tagged('s')(
    generatedOutputs({
      family: 'java-stream-pipelines',
      difficulty: 1,
      language: 'java',
      hints: [
        'Intermediate operations run in the order they are written: `skip(n)` drops the first n elements that reach it, `limit(n)` keeps at most n.',
      ],
      count: 6,
      exclude: handWritten(streamsFamilies, 'java-stream-pipelines'),
      params: (r) => ({
        numbers: distinctInts(r, r.int(6, 8), 1, 20),
        k: r.pick([2, 3]),
        m: r.pick([2, 10]),
        skip: r.int(0, 2),
        limit: r.int(1, 3),
      }),
      render: ({ numbers, k, m, skip, limit }) => {
        const kept = numbers.filter((n) => n % k === 0);
        const mapped = kept.map((n) => n * m);
        const result = mapped.slice(skip, skip + limit);
        return {
          interesting:
            result.length > 0 && (skip > 0 || mapped.length - skip > limit) && kept.length >= 2,
          code: `import java.util.List;

public class Main {
    public static void main(String[] args) {
        List<Integer> numbers = List.of(${numbers.join(', ')});
        System.out.println(numbers.stream()
            .filter(n -> n % ${k} == 0)
            .map(n -> n * ${m})
            .skip(${skip})
            .limit(${limit})
            .toList());
    }
}`,
          output: jlist(result),
          why: `\`filter\` keeps the multiples of ${k}: ${jlist(kept)}. \`map\` multiplies them by ${m}: ${jlist(mapped)}. ${skip === 0 ? '`skip(0)` drops nothing' : `\`skip(${skip})\` drops the first ${skip === 1 ? 'element' : `${skip} elements`}`}, and \`limit(${limit})\` keeps at most ${limit} of the rest: ${jlist(result)}.`,
        };
      },
    }),
  ),
  ...generatedOutputs({
    family: 'java-flatmap-distinct-sorted',
    difficulty: 2,
    language: 'java',
    hints: [
      '`flatMap` replaces each element with a stream and concatenates the results.',
      '`distinct` removes duplicates using `equals`; `sorted` uses natural order unless you pass a comparator.',
    ],
    count: 6,
    exclude: handWritten(streamsFamilies, 'java-flatmap-distinct-sorted'),
    params: (r) => ({
      orders: Array.from({ length: 3 }, () => r.sample(PRODUCTS, r.int(0, 3))),
    }),
    render: ({ orders }) => {
      const all = orders.flat();
      const distinct = [...new Set(all)].sort(compare);
      return {
        interesting: distinct.length < all.length && distinct.length >= 2,
        code: `import java.util.List;

public class Main {
    public static void main(String[] args) {
        List<Order> orders = List.of(
${orders.map((o) => `            new Order(List.of(${o.map(lit).join(', ')}))`).join(',\n')});
        System.out.println(orders.stream().flatMap(o -> o.products().stream()).count());
        System.out.println(orders.stream()
            .flatMap(o -> o.products().stream())
            .distinct()
            .sorted()
            .toList());
    }
}

record Order(List<String> products) {}`,
        output: `${all.length}\n${jlist(distinct)}`,
        why: `\`flatMap\` concatenates the products of all orders into one stream of ${all.length} names (${all.join(', ')})${orders.some((o) => o.length === 0) ? '; the empty order contributes nothing' : ''}. \`distinct\` then drops the repeats and \`sorted\` orders the rest alphabetically: ${jlist(distinct)}.`,
      };
    },
  }),
  ...tagged('c')(
    generatedOutputs({
      family: 'java-flatmap-distinct-sorted',
      difficulty: 2,
      language: 'java',
      hints: [
        '`Comparator.comparing(key)` sorts by that key; `thenComparing` only breaks ties.',
        '`distinct` removes duplicates using `equals`.',
      ],
      count: 6,
      exclude: handWritten(streamsFamilies, 'java-flatmap-distinct-sorted'),
      params: (r) => {
        const pool = ['b-10', 'a-2', 'c-1', 'aa-3', 'b-2', 'd-100', 'c-20', 'a-10'];
        const items = r.sample(pool, r.int(4, 5));
        items.splice(r.int(0, items.length), 0, r.pick(items));
        return { items, variant: r.int(0, 2) };
      },
      render: ({ items, variant }) => {
        const comparators = [
          {
            code: 'Comparator.comparing(String::length).thenComparing(Comparator.naturalOrder())',
            cmp: (a: string, b: string) => a.length - b.length || compare(a, b),
            words: 'shortest first, ties in alphabetical order',
          },
          {
            code: 'Comparator.comparing(String::length).thenComparing(Comparator.reverseOrder())',
            cmp: (a: string, b: string) => a.length - b.length || compare(b, a),
            words: 'shortest first, ties in reverse alphabetical order',
          },
          {
            code: 'Comparator.comparing(String::length, Comparator.reverseOrder()).thenComparing(Comparator.naturalOrder())',
            cmp: (a: string, b: string) => b.length - a.length || compare(a, b),
            words: 'longest first, ties in alphabetical order',
          },
        ];
        const c = comparators[variant]!;
        const result = [...new Set(items)].sort(c.cmp);
        const lengths = new Set(result.map((s) => s.length));
        return {
          interesting: lengths.size < result.length,
          code: `import java.util.Comparator;
import java.util.List;

public class Main {
    public static void main(String[] args) {
        List<String> skus = List.of(${items.map(lit).join(', ')});
        System.out.println(skus.stream()
            .distinct()
            .sorted(${c.code})
            .toList());
    }
}`,
          output: jlist(result),
          why: `\`distinct\` drops the repeated SKU, then the comparator sorts by length, ${c.words}: ${jlist(result)}. \`thenComparing\` is consulted only for SKUs of the same length.`,
        };
      },
    }),
  ),
  ...generatedOutputs({
    family: 'java-stream-reduce',
    difficulty: 2,
    language: 'java',
    hints: [
      '`reduce(identity, accumulator)` returns a value; `reduce(accumulator)` returns an `Optional` because the stream may be empty.',
    ],
    count: 7,
    exclude: handWritten(streamsFamilies, 'java-stream-reduce'),
    params: (r) => ({
      amounts: Array.from({ length: r.int(3, 4) }, () => r.int(2, 12)),
      identity: r.pick([0, 5, 10]),
      t: r.pick([5, 8, 10, 12]),
    }),
    render: ({ amounts, identity, t }) => {
      const sum = amounts.reduce((a, b) => a + b, identity);
      const big = amounts.filter((a) => a > t);
      const opt = big.length ? `Optional[${big.reduce((a, b) => a + b)}]` : 'Optional.empty';
      const product = amounts.reduce((a, b) => a * b, 1);
      return {
        code: `import java.util.List;

public class Main {
    public static void main(String[] args) {
        List<Integer> amounts = List.of(${amounts.join(', ')});
        System.out.println(amounts.stream().reduce(${identity}, Integer::sum));
        System.out.println(amounts.stream().filter(a -> a > ${t}).reduce(Integer::sum));
        System.out.println(amounts.stream().reduce(1, (a, b) -> a * b));
    }
}`,
        output: `${sum}\n${opt}\n${product}`,
        why: `${identity === 0 ? 'Starting from `0`' : `The sum starts from the identity ${identity}, which is not neutral, so it is added once`}: ${identity} + ${amounts.join(' + ')} = ${sum}. ${
          big.length
            ? `${big.join(' + ')} ${big.length === 1 ? 'is the only amount' : 'are the amounts'} greater than ${t}; \`reduce\` without an identity returns their sum as an \`Optional\`, printed as \`${opt}\`.`
            : `No amount is greater than ${t}, so \`reduce\` without an identity has nothing to combine and returns \`Optional.empty\`.`
        } The product starts from 1: ${amounts.join(' × ')} = ${product}.`,
      };
    },
  }),
  ...generatedOutputs({
    family: 'java-collectors-grouping',
    difficulty: 3,
    language: 'java',
    hints: [
      '`groupingBy(classifier)` builds a `Map<K, List<T>>`; a second collector (`counting`, `summingInt`, `mapping`) changes what each group holds.',
      'Pass `TreeMap::new` as the map factory when the key order matters.',
    ],
    count: 7,
    exclude: handWritten(streamsFamilies, 'java-collectors-grouping'),
    params: (r) => ({
      orders: Array.from({ length: r.int(4, 6) }, () => ({
        region: r.pick(REGIONS),
        total: r.int(1, 30) * 10,
      })),
    }),
    render: ({ orders }) => {
      const keys = [...new Set(orders.map((o) => o.region))].sort(compare);
      const counts = keys.map((k) => [k, orders.filter((o) => o.region === k).length] as const);
      const sums = keys.map(
        (k) => [k, orders.filter((o) => o.region === k).reduce((a, o) => a + o.total, 0)] as const,
      );
      return {
        interesting: keys.length >= 2 && counts.some(([, n]) => n >= 2),
        code: `import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import java.util.stream.Collectors;

public class Main {
    public static void main(String[] args) {
        List<Order> orders = List.of(
${orders.map((o) => `            new Order(${lit(o.region)}, ${o.total})`).join(',\n')});
        Map<String, Long> counts = orders.stream().collect(
            Collectors.groupingBy(Order::region, TreeMap::new, Collectors.counting()));
        Map<String, Integer> sums = orders.stream().collect(
            Collectors.groupingBy(Order::region, TreeMap::new, Collectors.summingInt(Order::total)));
        System.out.println(counts);
        System.out.println(sums);
    }
}

record Order(String region, int total) {}`,
        output: `${jmap(counts)}\n${jmap(sums)}`,
        why: `Both collectors group by region into a \`TreeMap\`, so the keys print in alphabetical order (${keys.join(', ')}); regions without orders do not appear. \`counting()\` gives the number of orders per region and \`summingInt\` adds their totals: ${sums.map(([k, s]) => `${k} ${s}`).join(', ')}.`,
      };
    },
  }),
  ...generatedOutputs({
    family: 'java-stream-laziness',
    difficulty: 4,
    language: 'java',
    hints: [
      'Intermediate operations do nothing until a terminal operation runs. Then each element flows through the whole pipeline before the next one starts.',
      'Short-circuiting operations (`findFirst`, `anyMatch`, `limit`) stop pulling elements as soon as the result is known.',
    ],
    count: 8,
    exclude: handWritten(streamsFamilies, 'java-stream-laziness'),
    params: (r) => {
      const t = r.int(2, 6);
      const filters: Filter[] = [
        { code: `n > ${t}`, test: (n) => n > t, words: `greater than ${t}` },
        { code: 'n % 2 == 1', test: (n) => n % 2 === 1, words: 'odd' },
        { code: 'n % 2 == 0', test: (n) => n % 2 === 0, words: 'even' },
      ];
      return {
        numbers: distinctInts(r, r.int(4, 5), 1, 9),
        filter: r.pick(filters),
        terminal: r.pick(['forEach', 'findFirst', 'limit'] as const) as Terminal,
      };
    },
    render: ({ numbers, filter, terminal }) => {
      const lines: string[] = [];
      const passed: number[] = [];
      const visited: number[] = [];
      for (const n of numbers) {
        visited.push(n);
        lines.push(`filter ${n}`);
        if (!filter.test(n)) continue;
        lines.push(`map ${n}`);
        passed.push(n);
        if (terminal !== 'findFirst') lines.push(`got ${n * 10}`);
        if (terminal === 'findFirst' || (terminal === 'limit' && passed.length === 2)) break;
      }
      if (terminal === 'findFirst') lines.push(`first ${passed.length ? passed[0]! * 10 : -1}`);
      const rejected = visited.filter((n) => !filter.test(n));
      const unvisited = numbers.slice(visited.length);
      const tail =
        terminal === 'findFirst'
          ? `.findFirst()
            .orElse(-1);
        System.out.println("first " + first);`
          : terminal === 'limit'
            ? `.limit(2)
            .forEach(n -> System.out.println("got " + n));`
            : `.forEach(n -> System.out.println("got " + n));`;
      const stop =
        unvisited.length === 0
          ? ''
          : ` ${terminal === 'findFirst' ? '`findFirst`' : '`limit(2)`'} has its result after ${visited[visited.length - 1]}, so ${list(unvisited.map(String))} ${unvisited.length === 1 ? 'is' : 'are'} never even filtered.`;
      return {
        interesting: rejected.length > 0 && (terminal === 'forEach' || unvisited.length > 0),
        code: `import java.util.List;

public class Main {
    public static void main(String[] args) {
        ${terminal === 'findFirst' ? 'int first = ' : ''}List.of(${numbers.join(', ')}).stream()
            .filter(n -> {
                System.out.println("filter " + n);
                return ${filter.code};
            })
            .map(n -> {
                System.out.println("map " + n);
                return n * 10;
            })
            ${tail}
    }
}`,
        output: lines.join('\n'),
        why: `Elements go through the pipeline one at a time: each is filtered, and only if it is ${filter.words} is it mapped${terminal === 'findFirst' ? '' : ' and printed'} before the next element starts. ${cap(list(rejected.map(String)))} ${rejected.length === 1 ? 'fails' : 'fail'} the filter, so \`map\` never sees ${rejected.length === 1 ? 'it' : 'them'}.${stop}${terminal === 'findFirst' && passed.length === 0 ? ' Nothing matches, so `orElse(-1)` supplies the result.' : ''}`,
      };
    },
  }),
];

// ================================================================ Optional

const USERS: readonly string[] = ['ada', 'grace', 'linus', 'alan', 'joan'];

type OptOp = 'orElse' | 'isEmpty' | 'ifPresent' | 'length';

export const optionalGenerated: readonly QuestionSource[] = [
  ...generatedOutputs({
    family: 'java-optional-basics',
    difficulty: 1,
    language: 'java',
    hints: [
      '`Optional.ofNullable(x)` is empty for `null`.',
      '`orElse` returns the value, or the fallback when empty; `ifPresent` runs its action only when there is a value.',
    ],
    count: 7,
    exclude: handWritten(optionalFamilies, 'java-optional-basics'),
    params: (r) => {
      const ids = r.sample([1, 2, 3, 4, 5], 2).sort();
      const names = r.sample(USERS, 2);
      const emails = new Map(ids.map((id, i) => [id, `${names[i]}@example.com`]));
      const ops = Array.from({ length: 4 }, () => ({
        op: r.pick(['orElse', 'isEmpty', 'ifPresent', 'length'] as const) as OptOp,
        id: r.int(1, 5),
      }));
      return { emails, ops };
    },
    render: ({ emails, ops }) => {
      const out: string[] = [];
      const notes: string[] = [];
      for (const { op, id } of ops) {
        const e = emails.get(id);
        const has = e !== undefined;
        if (op === 'orElse') {
          out.push(e ?? '-');
          notes.push(`\`findEmail(${id}).orElse("-")\` prints ${has ? `\`${e}\`` : '`-`'}`);
        } else if (op === 'isEmpty') {
          out.push(String(!has));
          notes.push(`\`findEmail(${id}).isEmpty()\` is \`${!has}\``);
        } else if (op === 'ifPresent') {
          if (has) out.push(`send to ${e}`);
          notes.push(
            has
              ? `\`ifPresent\` for ${id} prints \`send to ${e}\``
              : `\`ifPresent\` for ${id} prints nothing, because the optional is empty`,
          );
        } else {
          out.push(String(has ? e.length : 0));
          notes.push(
            has
              ? `\`map(String::length)\` for ${id} gives ${e.length}`
              : `\`map\` on the empty optional for ${id} does nothing, so \`orElse(0)\` gives 0`,
          );
        }
      }
      const call = ({ op, id }: { op: OptOp; id: number }) =>
        op === 'orElse'
          ? `System.out.println(findEmail(${id}).orElse("-"));`
          : op === 'isEmpty'
            ? `System.out.println(findEmail(${id}).isEmpty());`
            : op === 'ifPresent'
              ? `findEmail(${id}).ifPresent(e -> System.out.println("send to " + e));`
              : `System.out.println(findEmail(${id}).map(String::length).orElse(0));`;
      const present = ops.filter((o) => emails.has(o.id)).length;
      const ids = [...emails.keys()];
      return {
        interesting: present > 0 && present < ops.length && new Set(ops.map((o) => o.op)).size >= 3,
        code: `import java.util.Map;
import java.util.Optional;

public class Main {
    static final Map<Integer, String> EMAILS = Map.of(${[...emails].map(([id, e]) => `${id}, ${lit(e)}`).join(', ')});

    static Optional<String> findEmail(int customerId) {
        return Optional.ofNullable(EMAILS.get(customerId));
    }

    public static void main(String[] args) {
${ops.map((o) => `        ${call(o)}`).join('\n')}
    }
}`,
        output: out.join('\n'),
        why: `Only customers ${ids.join(' and ')} have an email; for any other id \`EMAILS.get\` returns \`null\` and \`ofNullable\` gives an empty optional. ${cap(notes.join('; '))}.`,
      };
    },
  }),
  ...generatedOutputs({
    family: 'java-optional-transformations',
    difficulty: 2,
    language: 'java',
    hints: [
      '`map` transforms the value if present; `filter` keeps it only if a condition holds.',
      'An empty optional skips every step until `orElse`.',
    ],
    count: 7,
    exclude: handWritten(optionalFamilies, 'java-optional-transformations'),
    params: (r) => ({
      t: r.pick([0, 5, 10, 20]),
      inputs: Array.from({ length: 3 }, () =>
        r.chance(0.25) ? null : r.pick([0, 5, 10, 15, 20, 25, 30]),
      ),
      unit: r.pick(['% off', ' points', ' EUR off']),
      fallback: r.pick(['no discount', 'none', '-']),
    }),
    render: ({ t, inputs, unit, fallback }) => {
      const label = (p: number | null) => (p !== null && p > t ? `${p}${unit}` : fallback);
      const notes = inputs.map((p) =>
        p === null
          ? 'the empty optional skips `filter` and `map`'
          : p > t
            ? `${p} passes the filter and is mapped to \`${p}${unit}\``
            : `${p} is not greater than ${t}, so \`filter\` empties the optional`,
      );
      return {
        interesting:
          inputs.some((p) => p !== null && p > t) && inputs.some((p) => p !== null && p <= t),
        code: `import java.util.Optional;

public class Main {
    static String label(Optional<Integer> value) {
        return value
            .filter(v -> v > ${t})
            .map(v -> v + ${lit(unit)})
            .orElse(${lit(fallback)});
    }

    public static void main(String[] args) {
${inputs.map((p) => `        System.out.println(label(${p === null ? 'Optional.empty()' : `Optional.of(${p})`}));`).join('\n')}
    }
}`,
        output: inputs.map(label).join('\n'),
        why: `${cap(notes.join('; '))}. Whenever the optional is empty, \`orElse\` returns \`${fallback}\`.`,
      };
    },
  }),
  ...tagged('f')(
    generatedOutputs({
      family: 'java-optional-transformations',
      difficulty: 2,
      language: 'java',
      hints: [
        'Use `flatMap` when the function itself returns an `Optional`; `map` would wrap it in a second `Optional`.',
      ],
      count: 7,
      exclude: handWritten(optionalFamilies, 'java-optional-transformations'),
      params: (r) => {
        const people = r.sample(USERS, 5);
        const managers = new Map([
          [people[0]!, people[1]!],
          [people[2]!, people[3]!],
        ]);
        const emails = new Map(
          r
            .sample([people[1]!, people[3]!, people[4]!], r.int(1, 2))
            .map((u) => [u, `${u}@example.com`]),
        );
        const flat = r.sample(people, 2);
        const mapped = r.pick(people);
        return { managers, emails, flat, mapped };
      },
      render: ({ managers, emails, flat, mapped }) => {
        const chain = (u: string) => {
          const m = managers.get(u);
          return m === undefined ? undefined : (emails.get(m) ?? null);
        };
        const flatOut = flat.map((u) => chain(u) ?? 'none');
        const m = chain(mapped);
        const mapOut =
          m === undefined
            ? 'Optional.empty'
            : m === null
              ? 'Optional[Optional.empty]'
              : `Optional[Optional[${m}]]`;
        const explain = (u: string) => {
          const mg = managers.get(u);
          if (mg === undefined)
            return `\`${u}\` has no manager, so \`flatMap\` is skipped and the result is \`none\``;
          const e = emails.get(mg);
          return e
            ? `the manager of \`${u}\` is \`${mg}\`, whose email is ${e}`
            : `the manager of \`${u}\` is \`${mg}\`, who has no email, so \`flatMap\` returns an empty optional and the result is \`none\``;
        };
        return {
          interesting: flatOut.includes('none') && flatOut.some((o) => o !== 'none'),
          code: `import java.util.Map;
import java.util.Optional;

public class Main {
    static final Map<String, String> MANAGER = Map.of(${[...managers].map(([k, v]) => `${lit(k)}, ${lit(v)}`).join(', ')});
    static final Map<String, String> EMAIL = Map.of(${[...emails].map(([k, v]) => `${lit(k)}, ${lit(v)}`).join(', ')});

    static Optional<String> managerOf(String user) { return Optional.ofNullable(MANAGER.get(user)); }
    static Optional<String> emailOf(String user) { return Optional.ofNullable(EMAIL.get(user)); }

    public static void main(String[] args) {
${flat.map((u) => `        System.out.println(managerOf(${lit(u)}).flatMap(Main::emailOf).orElse("none"));`).join('\n')}
        System.out.println(managerOf(${lit(mapped)}).map(Main::emailOf));
    }
}`,
          output: [...flatOut, mapOut].join('\n'),
          why: `${cap(flat.map(explain).join('; '))}. The last line uses \`map\` with a function that returns an \`Optional\`, so ${
            m === undefined
              ? `\`${mapped}\` has no manager and the result is just \`Optional.empty\``
              : `the result is an optional inside an optional: \`${mapOut}\``
          }.`,
        };
      },
    }),
  ),
  ...generatedOutputs({
    family: 'java-orelse-vs-orelseget',
    difficulty: 3,
    language: 'java',
    hints: [
      'Arguments are evaluated before a method is called, so the argument of `orElse` is computed even when it is not needed.',
      '`orElseGet` takes a `Supplier` and calls it only when the `Optional` is empty.',
    ],
    count: 7,
    exclude: handWritten(optionalFamilies, 'java-orelse-vs-orelseget'),
    params: (r) => ({
      ops: Array.from({ length: r.int(3, 4) }, () => ({
        some: r.chance(0.5),
        lazy: r.chance(0.5),
      })),
      value: r.pick(['cached', 'saved', 'from-db']),
    }),
    render: ({ ops, value }) => {
      let counter = 0;
      const out: string[] = [];
      const notes: string[] = [];
      for (const { some, lazy } of ops) {
        const name = `${some ? 'some' : 'none'}.${lazy ? 'orElseGet' : 'orElse'}`;
        if (!lazy || !some) {
          counter++;
          out.push(some ? value : `id-${counter}`);
          notes.push(
            some
              ? `\`${name}\` calls \`newId()\` (counter ${counter}) but returns \`${value}\``
              : `\`${name}\` calls \`newId()\` and returns \`id-${counter}\``,
          );
        } else {
          out.push(value);
          notes.push(`\`${name}\` never calls the supplier`);
        }
      }
      out.push(String(counter));
      const call = ({ some, lazy }: { some: boolean; lazy: boolean }) =>
        `        System.out.println(${some ? 'some' : 'none'}.${lazy ? 'orElseGet(Main::newId)' : 'orElse(newId())'});`;
      return {
        interesting: ops.some((o) => o.some && !o.lazy) && ops.some((o) => o.lazy),
        code: `import java.util.Optional;

public class Main {
    static int counter = 0;

    static String newId() {
        counter++;
        return "id-" + counter;
    }

    public static void main(String[] args) {
        Optional<String> none = Optional.empty();
        Optional<String> some = Optional.of(${lit(value)});
${ops.map(call).join('\n')}
        System.out.println(counter);
    }
}`,
        output: out.join('\n'),
        why: `${cap(notes.join('; '))}. \`orElse(newId())\` always runs \`newId()\` first, because it is an argument; \`orElseGet\` runs it only for an empty optional. So \`counter\` ends at ${counter}.`,
      };
    },
  }),
  ...tagged('o')(
    generatedOutputs({
      family: 'java-orelse-vs-orelseget',
      difficulty: 3,
      language: 'java',
      hints: [
        '`or(supplier)` calls the supplier only when the optional is empty.',
        'A method call in an argument (`orElse(load())`) always runs, before `orElse` is called.',
      ],
      count: 7,
      exclude: handWritten(optionalFamilies, 'java-orelse-vs-orelseget'),
      params: (r) => {
        const keys = r.sample(['k1', 'k2', 'u7', 'p3'], 2);
        return {
          keys,
          cached: r.sample(keys, r.int(0, 2)),
          lazy: keys.map(() => r.chance(0.5)),
        };
      },
      render: ({ keys, cached, lazy }) => {
        const out: string[] = [];
        const notes: string[] = [];
        keys.forEach((k, i) => {
          const hit = cached.includes(k);
          out.push(`cache ${k}`);
          if (!lazy[i] || !hit) out.push(`database ${k}`);
          out.push(hit ? `cached-${k}` : `db-${k}`);
          notes.push(
            lazy[i]
              ? hit
                ? `\`${k}\` is cached, so \`or\` never calls its supplier`
                : `\`${k}\` is not cached, so \`or\` asks the database`
              : hit
                ? `\`${k}\` is cached, but \`orElse(fromDatabase(...))\` already queried the database before \`orElse\` ran`
                : `\`${k}\` is not cached, and \`orElse\` returns the database value it was given`,
          );
        });
        const line = (k: string, i: number) =>
          lazy[i]
            ? `        System.out.println(fromCache(${lit(k)}).or(() -> fromDatabase(${lit(k)})).orElseThrow());`
            : `        System.out.println(fromCache(${lit(k)}).orElse(fromDatabase(${lit(k)}).orElseThrow()));`;
        return {
          interesting: lazy.some((l) => l) && cached.length > 0,
          code: `import java.util.Map;
import java.util.Optional;

public class Main {
    static final Map<String, String> CACHE = Map.of(${cached.length ? cached.map((k) => `${lit(k)}, ${lit(`cached-${k}`)}`).join(', ') : ''});

    static Optional<String> fromCache(String key) {
        System.out.println("cache " + key);
        return Optional.ofNullable(CACHE.get(key));
    }

    static Optional<String> fromDatabase(String key) {
        System.out.println("database " + key);
        return Optional.of("db-" + key);
    }

    public static void main(String[] args) {
${keys.map(line).join('\n')}
    }
}`,
          output: out.join('\n'),
          why: `The receiver \`fromCache(...)\` is always evaluated first. ${cap(notes.join('; '))}.`,
        };
      },
    }),
  ),
];
