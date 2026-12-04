import type { QuestionSource } from '@pracstack/content-model';
import { generatedOutputs, type Rng } from '../generated';
import { concurrencyFamilies } from './concurrency';
import { enterpriseDesignFamilies, jsonValidationFamilies } from './enterprise';
import { testingFamilies } from './testing';

/**
 * Generated versions of the Java testing, concurrency, enterprise design and
 * JSON/validation output questions (see ../generated.ts). Each `render` works
 * out the answer with the program's own rules; concurrency programs only print
 * results that do not depend on scheduling (joined threads, futures read in
 * order, atomic totals). The build runs every program on the real JDK (with
 * JUnit, Jackson 3 and Hibernate Validator) and fails on any difference.
 */

const handWritten = (questions: readonly QuestionSource[], family: string): string[] =>
  questions.flatMap((q) =>
    q.family === family && q.format === 'predict-output' ? [q.answer.output] : [],
  );

const tagged =
  (letter: string) =>
  (questions: readonly QuestionSource[]): QuestionSource[] =>
    questions.map((q) => ({ ...q, id: q.id.replace('-gen-', `-gen-${letter}`) }));

const jlist = (items: readonly (string | number)[]): string => `[${items.join(', ')}]`;
const lit = (s: string): string => `"${s}"`;
const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);
const andList = (items: readonly string[]): string =>
  items.length <= 1
    ? (items[0] ?? '')
    : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
const compare = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);
const sorted = (items: readonly string[]): string[] => [...items].sort(compare);
const plural = (n: number, word: string): string => `${n} ${word}${n === 1 ? '' : 's'}`;
const range = (from: number, to: number): number[] =>
  Array.from({ length: to - from + 1 }, (_, i) => from + i);

// ================================================================ testing

const RUNNER_NOTE =
  'The `main` method runs the test class with the JUnit Platform launcher and prints a summary. What does it print?';

/** A program whose `main` runs one JUnit test class and prints "<n> passed, <m> failed". */
function junit(testClass: string, rest: string, imports: readonly string[] = []): string {
  return `import org.junit.jupiter.api.*;
import org.junit.platform.launcher.core.LauncherDiscoveryRequestBuilder;
import org.junit.platform.launcher.core.LauncherFactory;
import org.junit.platform.launcher.listeners.SummaryGeneratingListener;
${imports.map((i) => `${i}\n`).join('')}import static org.junit.jupiter.api.Assertions.*;
import static org.junit.platform.engine.discovery.DiscoverySelectors.selectClass;

public class Main {
    public static void main(String[] args) {
        var listener = new SummaryGeneratingListener();
        LauncherFactory.create().execute(
            LauncherDiscoveryRequestBuilder.request().selectors(selectClass(${testClass}.class)).build(), listener);
        var summary = listener.getSummary();
        System.out.println(summary.getTestsSucceededCount() + " passed, " + summary.getTestsFailedCount() + " failed");
    }
}

${rest}`;
}

const summary = (passed: number, failed: number): string => `${passed} passed, ${failed} failed`;

type CalcKind = 'total' | 'exact' | 'trunc' | 'noAssert';
interface CalcTest {
  readonly kind: CalcKind;
  readonly a: number;
  readonly b: number;
}

const calcTest = (r: Rng, kind: CalcKind): CalcTest | undefined => {
  if (kind === 'total' || kind === 'noAssert')
    return { kind, a: r.int(2, 40) * 25, b: r.int(2, 6) };
  const cents = r.pick([999, 1000, 1250, 499, 750, 2000, 1999, 333]);
  const percent = r.pick([10, 15, 20, 25, 33, 50]);
  const exact = (cents * percent) % 100 === 0;
  return exact === (kind === 'exact') ? { kind, a: cents, b: percent } : undefined;
};

type Lifecycle = 'instance' | 'static' | 'perClass' | 'staticReset' | 'perClassBeforeAll';
const TEST_NAMES = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth'];

type TagTest = 'exact' | 'reversed' | 'anyOrder' | 'contains' | 'original' | 'inputSize' | 'size';

export const testingGenerated: readonly QuestionSource[] = [
  ...generatedOutputs({
    family: 'java-junit-basics',
    difficulty: 1,
    language: 'java',
    question: RUNNER_NOTE,
    hints: [
      'A test passes if it finishes without throwing; a failed assertion throws an `AssertionFailedError`.',
      'Integer division in Java truncates: `999 * 10 / 100` is `99`.',
    ],
    count: 7,
    exclude: handWritten(testingFamilies, 'java-junit-basics'),
    params: (r) => {
      const kinds = Array.from({ length: r.int(3, 5) }, () =>
        r.pick(['total', 'exact', 'trunc', 'trunc', 'noAssert'] as const),
      );
      const tests = kinds.map((k) => calcTest(r, k));
      if (tests.some((t) => t === undefined)) return undefined;
      return {
        tests: tests as CalcTest[],
        cls: r.pick(['PriceCalculator', 'Checkout', 'Billing']),
      };
    },
    render: ({ tests, cls }) => {
      const discount = (c: number, p: number) => c - Math.trunc((c * p) / 100);
      const methods: string[] = [];
      const notes: string[] = [];
      let failed = 0;
      const counts: Record<string, number> = {};
      const nameOf = (base: string) => {
        counts[base] = (counts[base] ?? 0) + 1;
        return counts[base] === 1 ? base : `${base}${counts[base]}`;
      };
      for (const t of tests) {
        if (t.kind === 'total') {
          const n = nameOf('total');
          methods.push(
            `    @Test void ${n}() { assertEquals(${t.a * t.b}, calc.total(${t.a}, ${t.b})); }`,
          );
          notes.push(`\`${n}\` passes (${t.a} × ${t.b} = ${t.a * t.b})`);
        } else if (t.kind === 'noAssert') {
          const n = nameOf('totalRuns');
          methods.push(`    @Test void ${n}() { calc.total(${t.a}, ${t.b}); }`);
          notes.push(`\`${n}\` has no assertion and does not throw, so it passes`);
        } else {
          const n = nameOf(`discount${t.b}On${t.a}`);
          const actual = discount(t.a, t.b);
          const expected = t.kind === 'exact' ? actual : Math.floor((t.a * (100 - t.b)) / 100);
          methods.push(
            `    @Test void ${n}() { assertEquals(${expected}, calc.withDiscount(${t.a}, ${t.b})); }`,
          );
          if (t.kind === 'trunc') failed++;
          notes.push(
            t.kind === 'exact'
              ? `\`${n}\` passes: ${t.a} - ${t.a} * ${t.b} / 100 = ${actual}`
              : `\`${n}\` fails: \`${t.a} * ${t.b} / 100\` truncates to ${Math.trunc((t.a * t.b) / 100)}, so the method returns ${actual}, not ${expected}`,
          );
        }
      }
      return {
        interesting: failed > 0 && failed < tests.length,
        code: junit(
          `${cls}Test`,
          `class ${cls} {
    int total(int unitCents, int quantity) {
        return unitCents * quantity;
    }

    int withDiscount(int cents, int percent) {
        return cents - cents * percent / 100;
    }
}

class ${cls}Test {
    private final ${cls} calc = new ${cls}();

${methods.join('\n')}
}`,
        ),
        output: summary(tests.length - failed, failed),
        why: `Each \`@Test\` method is a separate test. ${cap(notes.join('; '))}.`,
      };
    },
  }),
  ...generatedOutputs({
    family: 'java-assertj-assertions',
    difficulty: 3,
    language: 'java',
    question: RUNNER_NOTE,
    hints: [
      '`containsExactly` checks order and size; `containsExactlyInAnyOrder` ignores order; `contains` allows extra elements.',
    ],
    count: 7,
    exclude: handWritten(testingFamilies, 'java-assertj-assertions'),
    params: (r) => {
      const base = r.sample(['Java', 'SQL', 'Spring', 'JPA', 'Kafka', 'Docker'], 3);
      const dup = r.pick(base).toLowerCase();
      const input = r.sample([...base, dup], 4);
      const tests = r.sample(
        ['exact', 'reversed', 'anyOrder', 'contains', 'original', 'inputSize', 'size'] as const,
        r.int(3, 6),
      ) as TagTest[];
      return { input, tests };
    },
    render: ({ input, tests }) => {
      const result = sorted([...new Set(input.map((t) => t.toLowerCase()))]);
      const reversed = [...result].reverse();
      const original = input.find((t) => t !== t.toLowerCase()) ?? input[0]!;
      const q = (items: readonly string[]) => items.map(lit).join(', ');
      const lines: string[] = [];
      const notes: string[] = [];
      let failed = 0;
      for (const t of tests) {
        let pass = true;
        if (t === 'exact') {
          lines.push(
            `    @Test void exact() { assertThat(result).containsExactly(${q(result)}); }`,
          );
          notes.push('`exact` passes');
        } else if (t === 'reversed') {
          lines.push(
            `    @Test void reversed() { assertThat(result).containsExactly(${q(reversed)}); }`,
          );
          pass = false;
          notes.push('`reversed` fails because `containsExactly` checks the order');
        } else if (t === 'anyOrder') {
          lines.push(
            `    @Test void anyOrder() { assertThat(result).containsExactlyInAnyOrder(${q(reversed)}); }`,
          );
          notes.push('`anyOrder` passes');
        } else if (t === 'contains') {
          lines.push(
            `    @Test void subset() { assertThat(result).contains(${lit(result[0]!)}); }`,
          );
          notes.push('`subset` passes because `contains` allows other elements');
        } else if (t === 'original') {
          lines.push(
            `    @Test void original() { assertThat(result).contains(${lit(original)}); }`,
          );
          pass = false;
          notes.push(
            `\`original\` fails: the result holds \`${original.toLowerCase()}\`, not \`${original}\``,
          );
        } else if (t === 'inputSize') {
          lines.push(`    @Test void inputSize() { assertThat(result).hasSize(${input.length}); }`);
          pass = false;
          notes.push(
            `\`inputSize\` fails: \`distinct\` merged the two spellings, so there are ${result.length} tags`,
          );
        } else {
          lines.push(`    @Test void size() { assertThat(result).hasSize(${result.length}); }`);
          notes.push('`size` passes');
        }
        if (!pass) failed++;
      }
      return {
        interesting: failed > 0 && failed < tests.length,
        code: junit(
          'TagServiceTest',
          `class TagService {
    List<String> normalize(List<String> tags) {
        return tags.stream().map(String::toLowerCase).distinct().sorted().toList();
    }
}

class TagServiceTest {
    private final List<String> result = new TagService().normalize(List.of(${q(input)}));

${lines.join('\n')}
}`,
          ['import java.util.List;', 'import static org.assertj.core.api.Assertions.assertThat;'],
        ),
        output: summary(tests.length - failed, failed),
        why: `\`normalize\` lowercases, removes duplicates and sorts, so \`result\` is ${jlist(result)}. ${cap(notes.join('; '))}.`,
      };
    },
  }),
  ...generatedOutputs({
    family: 'java-parameterized-tests',
    difficulty: 3,
    language: 'java',
    question: RUNNER_NOTE,
    hints: [
      'Each argument set of a `@ParameterizedTest` runs as a separate test invocation.',
      '`>` and `>=` differ exactly at the boundary value.',
    ],
    count: 6,
    exclude: handWritten(testingFamilies, 'java-parameterized-tests'),
    params: (r) => {
      const limit = r.pick([5, 10, 20]);
      const eu = r.pick([4, 5, 6]);
      const other = r.pick([10, 12, 15]);
      const rows = Array.from({ length: r.int(3, 6) }, () => ({
        weight: r.pick([1, limit - 1, limit, limit, limit + 1, limit * 2, 2, limit + 3]),
        zone: r.pick(['EU', 'US']),
      }));
      return { limit, eu, other, rows };
    },
    render: ({ limit, eu, other, rows }) => {
      const base = (zone: string) => (zone === 'EU' ? eu : other);
      const cost = (w: number, zone: string) => (w > limit ? base(zone) * 2 : base(zone));
      // The test author believed the doubling starts at the limit itself.
      const expected = (w: number, zone: string) => (w >= limit ? base(zone) * 2 : base(zone));
      const failing = rows.filter((row) => row.weight === limit);
      const keys = rows.map((row) => `${row.weight},${row.zone}`);
      return {
        interesting:
          new Set(keys).size === keys.length && failing.length > 0 && failing.length < rows.length,
        code: junit(
          'ShippingTest',
          `class Shipping {
    static int cost(int weightKg, String zone) {
        int base = zone.equals("EU") ? ${eu} : ${other};
        return weightKg > ${limit} ? base * 2 : base;
    }
}

class ShippingTest {
    @ParameterizedTest
    @CsvSource({
${rows.map((row) => `        "${row.weight}, ${row.zone}, ${expected(row.weight, row.zone)}"`).join(',\n')}
    })
    void computesCost(int weight, String zone, int expected) {
        assertEquals(expected, Shipping.cost(weight, zone));
    }
}`,
          [
            'import org.junit.jupiter.params.ParameterizedTest;',
            'import org.junit.jupiter.params.provider.CsvSource;',
          ],
        ),
        output: summary(rows.length - failing.length, failing.length),
        why: `Each CSV row is a separate invocation. The rows expect double the base price from ${limit} kg on, but \`cost\` doubles only when the weight is greater than ${limit}: ${failing
          .map(
            (row) =>
              `"${row.weight}, ${row.zone}" gets ${cost(row.weight, row.zone)}, not ${expected(row.weight, row.zone)}`,
          )
          .join('; ')}. The other ${plural(rows.length - failing.length, 'row')} match.`,
      };
    },
  }),
  ...tagged('v')(
    generatedOutputs({
      family: 'java-parameterized-tests',
      difficulty: 3,
      language: 'java',
      question: RUNNER_NOTE,
      hints: [
        'Each value of `@ValueSource` is a separate invocation; `@EmptySource` adds one more with an empty string.',
        '`String.matches` checks the whole string against the regular expression.',
      ],
      count: 7,
      exclude: handWritten(testingFamilies, 'java-parameterized-tests'),
      params: (r) => ({
        values: r.sample(
          ['ABC-12', 'abc-12', 'AB-123', 'XYZ-99', ' ABC-12', 'QRS-07', 'ABCD-12', 'MNO-5'],
          r.int(3, 5),
        ),
        empty: r.chance(0.4),
      }),
      render: ({ values, empty }) => {
        const valid = (s: string) => /^[A-Z]{3}-\d{2}$/.test(s);
        const ok = values.filter(valid);
        const bad = values.filter((v) => !valid(v));
        const total = values.length + (empty ? 1 : 0);
        const failed = bad.length + (empty ? 1 : 0);
        return {
          interesting: ok.length > 0 && failed > 0,
          code: junit(
            'SkuTest',
            `class Sku {
    static boolean isValid(String sku) {
        return sku.matches("[A-Z]{3}-\\\\d{2}");
    }
}

class SkuTest {
    @ParameterizedTest
${empty ? '    @EmptySource\n' : ''}    @ValueSource(strings = {${values.map(lit).join(', ')}})
    void acceptsValidSkus(String sku) {
        assertTrue(Sku.isValid(sku));
    }
}`,
            [
              'import org.junit.jupiter.params.ParameterizedTest;',
              ...(empty ? ['import org.junit.jupiter.params.provider.EmptySource;'] : []),
              'import org.junit.jupiter.params.provider.ValueSource;',
            ],
          ),
          output: summary(total - failed, failed),
          why: `The method runs once per value${empty ? ', plus once with `""` from `@EmptySource`' : ''}: ${total} invocations. Only ${ok.map(lit).join(', ')} ${ok.length === 1 ? 'matches' : 'match'} three capital letters, a dash and two digits; ${bad.map(lit).join(', ')} ${bad.length === 1 ? 'does' : 'do'} not${empty ? ', and neither does the empty string' : ''}, so ${plural(failed, 'invocation')} ${failed === 1 ? 'fails' : 'fail'}.`,
        };
      },
    }),
  ),
  ...generatedOutputs({
    family: 'java-test-lifecycle',
    difficulty: 4,
    language: 'java',
    question: RUNNER_NOTE,
    hints: [
      'By default, JUnit 5 creates a new instance of the test class for every test method.',
      '`@BeforeEach` runs before every test; `@BeforeAll` runs once. `@TestInstance(PER_CLASS)` shares one instance between tests.',
    ],
    count: 7,
    exclude: handWritten(testingFamilies, 'java-test-lifecycle'),
    params: (r) => ({
      mode: r.pick([
        'instance',
        'static',
        'perClass',
        'staticReset',
        'perClassBeforeAll',
      ] as const) as Lifecycle,
      n: r.int(2, 6),
      k: r.int(1, 3),
      cls: r.pick(['CounterTest', 'VisitsTest', 'CartCountTest', 'RetryTest']),
    }),
    render: ({ mode, n, k, cls }) => {
      const shared = mode === 'static' || mode === 'perClass' || mode === 'perClassBeforeAll';
      const passed = shared ? 1 : n;
      const field =
        mode === 'static' || mode === 'staticReset'
          ? 'private static int calls = 0;'
          : 'private int calls = 0;';
      const perClass = mode === 'perClass' || mode === 'perClassBeforeAll';
      const setup =
        mode === 'staticReset'
          ? '\n    @BeforeEach\n    void reset() { calls = 0; }\n'
          : mode === 'perClassBeforeAll'
            ? '\n    @BeforeAll\n    void reset() { calls = 0; }\n'
            : '';
      const why = {
        instance: `Every test runs on a fresh instance of \`${cls}\`, so \`calls\` starts at 0 each time and all ${n} assertions see ${k}.`,
        staticReset: `\`calls\` is static and shared, but \`@BeforeEach\` resets it before every test, so all ${n} assertions see ${k}.`,
        static: `\`calls\` is static, so all tests share one counter: whichever test runs first sees ${k}, and every later test sees ${2 * k} or more and fails.`,
        perClass: `\`@TestInstance(PER_CLASS)\` makes JUnit use one instance for all tests, so the instance field \`calls\` keeps growing: only the first test to run sees ${k}.`,
        perClassBeforeAll: `With \`@TestInstance(PER_CLASS)\` all tests share one instance, and \`@BeforeAll\` (allowed to be non-static here) resets \`calls\` only once, so only the first test to run sees ${k}.`,
      }[mode];
      return {
        code: junit(
          cls,
          `${perClass ? '@TestInstance(TestInstance.Lifecycle.PER_CLASS)\n' : ''}class ${cls} {
    ${field}
${setup}
${TEST_NAMES.slice(0, n)
  .map((t) => `    @Test void ${t}() { calls += ${k}; assertEquals(${k}, calls); }`)
  .join('\n')}
}`,
        ),
        output: summary(passed, n - passed),
        why,
      };
    },
  }),
];

// ================================================================ concurrency

const SKUS = ['pen', 'ink', 'lamp', 'desk', 'paper', 'stapler', 'desk-xl'] as const;
const EVENTS = ['login', 'view', 'buy', 'logout', 'search'] as const;

export const concurrencyGenerated: readonly QuestionSource[] = [
  ...generatedOutputs({
    family: 'java-threads-basics',
    difficulty: 1,
    language: 'java',
    hints: [
      '`start()` runs the task on a new thread; `join()` waits until that thread has finished.',
    ],
    count: 7,
    exclude: handWritten(concurrencyFamilies, 'java-threads-basics'),
    params: (r) => {
      const hi = r.int(4, 24) * 5;
      return { hi, mid: r.int(2, hi - 2), k: r.pick([1, 2, 3]) };
    },
    render: ({ hi, mid, k }) => {
      const sum = (a: number, b: number) => (((a + b) * (b - a + 1)) / 2) * k;
      const p0 = sum(1, mid);
      const p1 = sum(mid + 1, hi);
      const term = k === 1 ? 'i' : `i * ${k}`;
      return {
        code: `public class Main {
    public static void main(String[] args) throws InterruptedException {
        long[] partial = new long[2];
        Thread first = new Thread(() -> { for (int i = 1; i <= ${mid}; i++) partial[0] += ${term}; });
        Thread second = new Thread(() -> { for (int i = ${mid + 1}; i <= ${hi}; i++) partial[1] += ${term}; });
        System.out.println("before " + partial[0]);
        first.start();
        second.start();
        first.join();
        second.join();
        System.out.println(partial[0] + " + " + partial[1] + " = " + (partial[0] + partial[1]));
    }
}`,
        output: `before 0\n${p0} + ${p1} = ${p0 + p1}`,
        why: `Nothing has started when \`before\` is printed, so it shows 0. Each thread writes only its own array slot, and \`join()\` waits for both, so the sums are complete: 1 to ${mid}${k === 1 ? '' : ` times ${k}`} gives ${p0}, ${mid + 1} to ${hi}${k === 1 ? '' : ` times ${k}`} gives ${p1}, ${p0 + p1} in total.`,
      };
    },
  }),
  ...tagged('r')(
    generatedOutputs({
      family: 'java-threads-basics',
      difficulty: 1,
      language: 'java',
      hints: [
        'Calling `run()` directly just calls the method on the current thread.',
        'A thread can be started only once.',
      ],
      count: 7,
      exclude: handWritten(concurrencyFamilies, 'java-threads-basics'),
      params: (r) => ({
        name: r.pick(['worker-1', 'mailer', 'indexer', 'billing']),
        runs: r.int(0, 2),
        restart: r.chance(0.6),
      }),
      render: ({ name, runs, restart }) => {
        const out = [
          ...Array.from({ length: runs }, () => 'running on main'),
          `running on ${name}`,
          ...(restart ? ['cannot start twice'] : []),
        ];
        return {
          interesting: runs > 0 || restart,
          code: `public class Main {
    public static void main(String[] args) throws InterruptedException {
        Runnable task = () -> System.out.println("running on " + Thread.currentThread().getName());
        Thread t = new Thread(task, ${lit(name)});
${'        t.run();\n'.repeat(runs)}        t.start();
        t.join();${
          restart
            ? `
        try {
            t.start();
        } catch (IllegalThreadStateException e) {
            System.out.println("cannot start twice");
        }`
            : ''
        }
    }
}`,
          output: out.join('\n'),
          why: `${runs > 0 ? `\`t.run()\` is an ordinary method call, so the task runs on the calling thread and prints \`main\`${runs > 1 ? ' (twice)' : ''}. ` : ''}\`t.start()\` runs the task on the new thread named \`${name}\`, and \`join()\` waits for it.${restart ? ' A terminated thread cannot be started again: the second `start()` throws `IllegalThreadStateException`.' : ''}`,
        };
      },
    }),
  ),
  ...generatedOutputs({
    family: 'java-executors-futures',
    difficulty: 2,
    language: 'java',
    hints: [
      '`submit(Callable)` returns a `Future`; `get()` waits for its result.',
      'Results come back in the order you read the futures, not in the order the tasks finish.',
    ],
    count: 7,
    exclude: handWritten(concurrencyFamilies, 'java-executors-futures'),
    params: (r) => ({
      skus: r.sample(SKUS, r.int(3, 4)),
      k: r.pick([10, 25, 50, 100]),
      threads: r.int(2, 4),
    }),
    render: ({ skus, k, threads }) => {
      const prices = skus.map((s) => s.length * k);
      const total = prices.reduce((a, b) => a + b, 0);
      return {
        code: `import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;

public class Main {
    static int priceOf(String sku) {
        return sku.length() * ${k};
    }

    public static void main(String[] args) throws Exception {
        List<String> skus = List.of(${skus.map(lit).join(', ')});
        try (ExecutorService pool = Executors.newFixedThreadPool(${threads})) {
            List<Future<Integer>> futures = new ArrayList<>();
            for (String sku : skus) futures.add(pool.submit(() -> priceOf(sku)));
            int total = 0;
            for (int i = 0; i < skus.size(); i++) {
                int price = futures.get(i).get();
                System.out.println(skus.get(i) + "=" + price);
                total += price;
            }
            System.out.println("total " + total);
        }
    }
}`,
        output: [...skus.map((s, i) => `${s}=${prices[i]}`), `total ${total}`].join('\n'),
        why: `Each task computes the length of its SKU × ${k}. The tasks may finish in any order on the ${threads} threads, but the loop reads the futures in list order and \`get()\` waits for each one, so the output follows the list: ${prices.join(' + ')} = ${total}.`,
      };
    },
  }),
  ...generatedOutputs({
    family: 'java-atomic-synchronized',
    difficulty: 2,
    language: 'java',
    hints: [
      '`AtomicInteger.addAndGet` and a `synchronized` method each make the read-modify-write of a counter one indivisible step.',
    ],
    count: 7,
    exclude: handWritten(concurrencyFamilies, 'java-atomic-synchronized'),
    params: (r) => ({
      threads: r.int(2, 5),
      loops: r.int(2, 10) * 500,
      step: r.int(1, 3),
    }),
    render: ({ threads, loops, step }) => {
      const total = threads * loops * step;
      return {
        code: `import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicInteger;

public class Main {
    public static void main(String[] args) {
        AtomicInteger points = new AtomicInteger();
        try (ExecutorService pool = Executors.newFixedThreadPool(${threads})) {
            for (int t = 0; t < ${threads}; t++) {
                pool.submit(() -> {
                    for (int i = 0; i < ${loops}; i++) points.addAndGet(${step});
                });
            }
        }
        System.out.println(points.get());
    }
}`,
        output: String(total),
        why: `\`addAndGet\` is atomic, so no update is lost: ${threads} tasks × ${loops} iterations × ${step} = ${total}. Closing the executor (end of the \`try\`) waits for all tasks before the value is printed.`,
      };
    },
  }),
  ...tagged('s')(
    generatedOutputs({
      family: 'java-atomic-synchronized',
      difficulty: 2,
      language: 'java',
      hints: ['A `synchronized` method lets only one thread at a time run it on the same object.'],
      count: 7,
      exclude: handWritten(concurrencyFamilies, 'java-atomic-synchronized'),
      params: (r) => ({
        start: r.int(0, 10) * 100,
        dep: r.int(2, 9),
        depN: r.int(1, 8) * 500,
        wd: r.int(2, 9),
        wdN: r.int(1, 8) * 500,
      }),
      render: ({ start, dep, depN, wd, wdN }) => {
        const balance = start + dep * depN - wd * wdN;
        return {
          interesting: dep !== wd,
          code: `public class Main {
    public static void main(String[] args) throws InterruptedException {
        Account account = new Account(${start});
        Thread a = new Thread(() -> { for (int i = 0; i < ${depN}; i++) account.deposit(${dep}); });
        Thread b = new Thread(() -> { for (int i = 0; i < ${wdN}; i++) account.withdraw(${wd}); });
        a.start();
        b.start();
        a.join();
        b.join();
        System.out.println(account.balance());
    }
}

class Account {
    private int balance;

    Account(int balance) {
        this.balance = balance;
    }

    synchronized void deposit(int amount) {
        balance += amount;
    }

    synchronized void withdraw(int amount) {
        balance -= amount;
    }

    synchronized int balance() {
        return balance;
    }
}`,
          output: String(balance),
          why: `Both methods are \`synchronized\` on the same account, so updates never interleave and none is lost. Whatever the order, the result is ${start} + ${dep} × ${depN} - ${wd} × ${wdN} = ${balance}; there is no overdraft check, so it may go below zero.`,
        };
      },
    }),
  ),
  ...generatedOutputs({
    family: 'java-completable-future',
    difficulty: 3,
    language: 'java',
    hints: [
      '`thenApply` transforms the result; `exceptionally` replaces a failure with a fallback value.',
      'Stages run in the order they are chained: a stage after `exceptionally` also applies to the fallback.',
    ],
    count: 7,
    exclude: handWritten(concurrencyFamilies, 'java-completable-future'),
    params: (r) => {
      const skus = r.sample(SKUS, r.int(2, 3));
      return {
        skus,
        failing: r.pick(skus),
        stock: r.int(3, 20),
        m: r.int(2, 4),
        fallback: r.pick([-1, 0]),
        recoverFirst: r.chance(0.5),
      };
    },
    render: ({ skus, failing, stock, m, fallback, recoverFirst }) => {
      const ok = stock * m;
      const bad = recoverFirst ? fallback * m : fallback;
      const chain = recoverFirst
        ? `.exceptionally(e -> ${fallback})
                .thenApply(n -> n * ${m})`
        : `.thenApply(n -> n * ${m})
                .exceptionally(e -> ${fallback})`;
      return {
        interesting: !(recoverFirst && fallback === 0),
        code: `import java.util.concurrent.CompletableFuture;

public class Main {
    static int fetchStock(String sku) {
        if (sku.equals(${lit(failing)})) throw new IllegalStateException("warehouse timeout");
        return ${stock};
    }

    public static void main(String[] args) {
        for (String sku : new String[] {${skus.map(lit).join(', ')}}) {
            int stock = CompletableFuture.supplyAsync(() -> fetchStock(sku))
                ${chain}
                .join();
            System.out.println(sku + " " + stock);
        }
    }
}`,
        output: skus.map((s) => `${s} ${s === failing ? bad : ok}`).join('\n'),
        why: `Successful lookups return ${stock}, and \`thenApply\` multiplies by ${m}: ${ok}. For ${failing}, \`fetchStock\` throws. ${
          recoverFirst
            ? `\`exceptionally\` comes first and replaces the failure with ${fallback}; the following \`thenApply\` still runs on that value, giving ${bad}.`
            : `\`thenApply\` is skipped for a failed stage, and \`exceptionally\` at the end replaces the failure with ${fallback}.`
        } \`join()\` waits for each result, so the lines follow the loop order.`,
      };
    },
  }),
  ...generatedOutputs({
    family: 'java-concurrent-collections',
    difficulty: 4,
    language: 'java',
    hints: [
      '`ConcurrentHashMap` methods such as `merge` and `compute` update one key atomically.',
      'Copy the result into a `TreeMap` (or sort it) before printing, because hash map iteration order is not something to rely on.',
    ],
    count: 7,
    exclude: handWritten(concurrencyFamilies, 'java-concurrent-collections'),
    params: (r) => ({
      events: Array.from({ length: r.int(4, 7) }, () => r.pick(EVENTS)),
      copies: r.int(1, 20) * 10,
      threads: r.int(2, 4),
    }),
    render: ({ events, copies, threads }) => {
      const keys = sorted([...new Set(events)]);
      const counts = keys.map((k) => [k, events.filter((e) => e === k).length * copies] as const);
      return {
        interesting: keys.length >= 2 && keys.length < events.length,
        code: `import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

public class Main {
    public static void main(String[] args) {
        List<String> events = List.of(${events.map(lit).join(', ')});
        Map<String, Integer> counts = new ConcurrentHashMap<>();
        try (ExecutorService pool = Executors.newFixedThreadPool(${threads})) {
            for (int copy = 0; copy < ${copies}; copy++) {
                pool.submit(() -> events.forEach(e -> counts.merge(e, 1, Integer::sum)));
            }
        }
        System.out.println(new TreeMap<>(counts));
    }
}`,
        output: `{${counts.map(([k, v]) => `${k}=${v}`).join(', ')}}`,
        why: `${copies} tasks each count the list once, and \`merge\` updates a key atomically, so every count is its number of occurrences × ${copies}: ${counts.map(([k, v]) => `${k} ${v / copies} × ${copies} = ${v}`).join(', ')}. The \`TreeMap\` copy prints the keys in alphabetical order.`,
      };
    },
  }),
  ...tagged('c')(
    generatedOutputs({
      family: 'java-concurrent-collections',
      difficulty: 4,
      language: 'java',
      hints: [
        '`ConcurrentHashMap.computeIfAbsent` runs the mapping function at most once per key, even under contention.',
      ],
      count: 7,
      exclude: handWritten(concurrencyFamilies, 'java-concurrent-collections'),
      params: (r) => ({ n: r.int(2, 8) * 5, m: r.int(2, 4), threads: r.int(2, 4) }),
      render: ({ n, m, threads }) => {
        const sizes = range(0, m - 1).map((k) => range(0, n - 1).filter((i) => i % m === k).length);
        return {
          interesting: n % m !== 0,
          code: `import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicInteger;

public class Main {
    public static void main(String[] args) {
        Map<String, List<Integer>> byShard = new ConcurrentHashMap<>();
        AtomicInteger creations = new AtomicInteger();
        try (ExecutorService pool = Executors.newFixedThreadPool(${threads})) {
            for (int i = 0; i < ${n}; i++) {
                int order = i;
                pool.submit(() -> byShard.computeIfAbsent("shard" + order % ${m}, k -> {
                    creations.incrementAndGet();
                    return new CopyOnWriteArrayList<>();
                }).add(order));
            }
        }
        System.out.println(creations.get() + " " + new TreeMap<>(byShard).values().stream().map(List::size).toList());
    }
}`,
          output: `${m} ${jlist(sizes)}`,
          why: `There are ${m} distinct keys (\`order % ${m}\`), and \`computeIfAbsent\` creates each list only once, so \`creations\` is ${m}. The ${n} orders 0 to ${n - 1} spread over the shards as ${jlist(sizes)}; the thread-safe lists lose no \`add\`.`,
        };
      },
    }),
  ),
];

// ================================================================ enterprise design

export const enterpriseDesignGenerated: readonly QuestionSource[] = [
  ...generatedOutputs({
    family: 'java-repository-pattern',
    difficulty: 1,
    language: 'java',
    hints: [
      'The service depends on the repository interface, not on how the data is stored.',
      '`Map.put` with an existing key replaces the value.',
    ],
    count: 7,
    exclude: handWritten(enterpriseDesignFamilies, 'java-repository-pattern'),
    params: (r) => {
      const ids = r.sample(['o-1', 'o-2', 'o-3'], r.int(2, 3));
      const places = ids.map((id) => ({ id, total: r.int(1, 30) * 10 }));
      const again = r.pick(ids);
      places.splice(r.int(1, places.length), 0, { id: again, total: r.int(1, 30) * 10 });
      return { places, asked: r.pick(['o-1', 'o-2', 'o-3', 'o-9']) };
    },
    render: ({ places, asked }) => {
      const store = new Map<string, number>();
      for (const p of places) store.set(p.id, p.total);
      const sum = [...store.values()].reduce((a, b) => a + b, 0);
      const status = store.has(asked) ? 'NEW' : 'UNKNOWN';
      const replaced = places.find((p, i) => places.findIndex((q) => q.id === p.id) !== i)!;
      return {
        code: `import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

public class Main {
    public static void main(String[] args) {
        OrderRepository repository = new InMemoryOrderRepository();
        OrderService service = new OrderService(repository);
${places.map((p) => `        service.place(${lit(p.id)}, ${p.total});`).join('\n')}
        System.out.println(service.statusOf(${lit(asked)}));
        System.out.println(repository.findAll().size());
        System.out.println(repository.findAll().stream().mapToInt(Order::totalCents).sum());
    }
}

record Order(String id, int totalCents, String status) {}

interface OrderRepository {
    Order save(Order order);
    Optional<Order> findById(String id);
    List<Order> findAll();
}

class InMemoryOrderRepository implements OrderRepository {
    private final Map<String, Order> store = new LinkedHashMap<>();

    public Order save(Order order) {
        store.put(order.id(), order);
        return order;
    }

    public Optional<Order> findById(String id) {
        return Optional.ofNullable(store.get(id));
    }

    public List<Order> findAll() {
        return List.copyOf(store.values());
    }
}

class OrderService {
    private final OrderRepository orders;

    OrderService(OrderRepository orders) {
        this.orders = orders;
    }

    void place(String id, int totalCents) {
        orders.save(new Order(id, totalCents, "NEW"));
    }

    String statusOf(String id) {
        return orders.findById(id).map(Order::status).orElse("UNKNOWN");
    }
}`,
        output: `${status}\n${store.size}\n${sum}`,
        why: `${asked} ${store.has(asked) ? 'was placed, so its status is `NEW`' : 'was never saved, so `findById` is empty and the service falls back to `UNKNOWN`'}. ${replaced.id} is saved twice: \`put\` replaces the first order, so the repository holds ${store.size} orders, and the sum uses the latest total of ${replaced.id}: ${[...store.values()].join(' + ')} = ${sum}.`,
      };
    },
  }),
  ...generatedOutputs({
    family: 'java-dto-mapping',
    difficulty: 2,
    language: 'java',
    hints: [
      'A request DTO converts to an entity in one place: here it trims the name and turns a decimal price into whole cents.',
      '`BigDecimal.movePointRight(2)` multiplies by 100 exactly.',
    ],
    count: 7,
    exclude: handWritten(enterpriseDesignFamilies, 'java-dto-mapping'),
    params: (r) => ({
      name: r.pick(['  Desk Lamp ', 'Pen ', ' Ink Pad', 'Stapler', '  Notebook  ']),
      price: r.pick(['45.90', '45.9', '12', '0.5', '3.05', '100.00', '7.25']),
      id: r.int(1000, 1099),
      active: r.chance(0.5),
    }),
    render: ({ name, price, id, active }) => {
      const [whole, frac = ''] = price.split('.');
      const cents = Number(whole) * 100 + Number(frac.padEnd(2, '0'));
      return {
        code: `public class Main {
    public static void main(String[] args) {
        CreateProductRequest request = new CreateProductRequest(${lit(name)}, ${lit(price)}, ${active});
        Product product = request.toEntity(${id}L);
        System.out.println("[" + product.name() + "] " + product.priceCents() + " " + product.active());
    }
}

record CreateProductRequest(String name, String price, boolean active) {
    Product toEntity(long newId) {
        long cents = new java.math.BigDecimal(price).movePointRight(2).longValueExact();
        return new Product(newId, name.strip(), cents, active);
    }
}

record Product(long id, String name, long priceCents, boolean active) {}`,
        output: `[${name.trim()}] ${cents} ${active}`,
        why: `\`strip()\` removes the leading and trailing spaces, giving \`${name.trim()}\`${name.trim().includes(' ') ? ' (the inner space stays)' : ''}. \`movePointRight(2)\` turns \`${price}\` into exactly ${cents} cents, with no floating-point rounding, and \`longValueExact\` succeeds because no fraction is left.`,
      };
    },
  }),
  ...generatedOutputs({
    family: 'java-repository-aliasing',
    difficulty: 5,
    language: 'java',
    hints: [
      'An in-memory repository that stores and returns the same mutable object shares it with every caller.',
      'Integer arithmetic truncates: `999 * 80 / 100` is `799`.',
    ],
    count: 7,
    exclude: handWritten(enterpriseDesignFamilies, 'java-repository-aliasing'),
    params: (r) => ({
      mutable: r.chance(0.5),
      price: r.pick([999, 1000, 1250, 1999, 450, 2500]),
      pct: r.pick([50, 75, 80, 85, 90]),
      saveBack: r.chance(0.5),
    }),
    render: ({ mutable, price, pct, saveBack }) => {
      const preview = Math.trunc((price * pct) / 100);
      if (mutable) {
        return {
          code: `import java.util.HashMap;
import java.util.Map;

public class Main {
    public static void main(String[] args) {
        ProductRepository repo = new ProductRepository();
        repo.save(new Product("p-1", ${price}));

        Product preview = repo.find("p-1");
        preview.priceCents = preview.priceCents * ${pct} / 100;
        System.out.println("preview " + preview.priceCents);
        System.out.println("stored " + repo.find("p-1").priceCents);
    }
}

class Product {
    final String id;
    int priceCents;
    Product(String id, int priceCents) { this.id = id; this.priceCents = priceCents; }
}

class ProductRepository {
    private final Map<String, Product> store = new HashMap<>();
    void save(Product p) { store.put(p.id, p); }
    Product find(String id) { return store.get(id); }
}`,
          output: `preview ${preview}\nstored ${preview}`,
          why: `\`${price} * ${pct} / 100\` is ${preview} in integer arithmetic. \`find\` returns the very object stored in the map, so changing the "preview" changes the stored product too: both lines show ${preview}, although nothing was saved.`,
        };
      }
      return {
        code: `import java.util.HashMap;
import java.util.Map;

public class Main {
    public static void main(String[] args) {
        ProductRepository repo = new ProductRepository();
        repo.save(new Product("p-1", ${price}));

        Product preview = repo.find("p-1").withPrice(repo.find("p-1").priceCents() * ${pct} / 100);
        System.out.println("preview " + preview.priceCents());
        System.out.println("stored " + repo.find("p-1").priceCents());${
          saveBack
            ? `

        repo.save(preview);
        System.out.println("after save " + repo.find("p-1").priceCents());`
            : ''
        }
    }
}

record Product(String id, int priceCents) {
    Product withPrice(int newPrice) { return new Product(id, newPrice); }
}

class ProductRepository {
    private final Map<String, Product> store = new HashMap<>();
    void save(Product p) { store.put(p.id(), p); }
    Product find(String id) { return store.get(id); }
}`,
        output: `preview ${preview}\nstored ${price}${saveBack ? `\nafter save ${preview}` : ''}`,
        why: `\`${price} * ${pct} / 100\` is ${preview} in integer arithmetic. The record is immutable: \`withPrice\` returns a new \`Product\`, so the stored one keeps ${price}.${saveBack ? ` Only \`save(preview)\` replaces it, after which the repository returns ${preview}.` : ''}`,
      };
    },
  }),
  ...generatedOutputs({
    family: 'java-entity-identity',
    difficulty: 5,
    language: 'java',
    hints: [
      'Entities often define `equals` and `hashCode` by their database id, but the id is usually assigned only when the entity is saved.',
      '`Objects.equals(null, null)` is `true`.',
    ],
    count: 7,
    exclude: handWritten(enterpriseDesignFamilies, 'java-entity-identity'),
    params: (r) => {
      const skus = r.sample(['pen', 'ink', 'pad', 'clip', 'tape', 'glue'], r.int(3, 5));
      return { lines: skus.map((sku) => ({ sku, id: r.pick([null, null, 1, 2, 3]) })) };
    },
    render: ({ lines }) => {
      const seen = new Set<number | null>();
      const dropped: string[] = [];
      for (const l of lines) {
        if (seen.has(l.id)) dropped.push(l.sku);
        else seen.add(l.id);
      }
      const nullDropped = lines
        .filter((l) => l.id === null)
        .slice(1)
        .map((l) => l.sku);
      return {
        interesting: nullDropped.length > 0,
        code: `import java.util.HashSet;
import java.util.Objects;
import java.util.Set;

public class Main {
    public static void main(String[] args) {
        Set<OrderLine> lines = new HashSet<>();
        for (OrderLine line : new OrderLine[] {
${lines.map((l) => `                new OrderLine(${l.id === null ? 'null' : `${l.id}L`}, ${lit(l.sku)})`).join(',\n')}}) {
            if (!lines.add(line)) System.out.println("dropped " + line.sku);
        }
        System.out.println(lines.size());
    }
}

class OrderLine {
    Long id;
    final String sku;

    OrderLine(Long id, String sku) {
        this.id = id;
        this.sku = sku;
    }

    @Override
    public boolean equals(Object o) {
        return o instanceof OrderLine other && Objects.equals(id, other.id);
    }

    @Override
    public int hashCode() {
        return Objects.hashCode(id);
    }
}`,
        output: [...dropped.map((s) => `dropped ${s}`), String(seen.size)].join('\n'),
        why: `Equality uses only the id, and \`Objects.equals(null, null)\` is \`true\`, so all unsaved lines (null id) count as the same line: ${andList(nullDropped)} ${nullDropped.length === 1 ? 'is' : 'are'} dropped as ${nullDropped.length === 1 ? 'a duplicate' : 'duplicates'} of the first null-id line.${dropped.length > nullDropped.length ? ` Lines sharing a saved id are duplicates too.` : ''} The set keeps ${seen.size} ${seen.size === 1 ? 'line' : 'lines'}, one per distinct id. Unsaved entities must not be equal to each other.`,
      };
    },
  }),
  ...tagged('a')(
    generatedOutputs({
      family: 'java-entity-identity',
      difficulty: 5,
      language: 'java',
      hints: [
        'A hash-based collection places an element using the hash code it had when it was added.',
      ],
      count: 7,
      exclude: handWritten(enterpriseDesignFamilies, 'java-entity-identity'),
      params: (r) => {
        const names = r.sample(['ada', 'grace', 'linus', 'alan', 'joan'], r.int(2, 4));
        const saved = names.map(() => r.chance(0.5));
        return { names, saved, start: r.pick([100, 200, 500]) };
      },
      render: ({ names, saved, start }) => {
        let seq = start;
        const ids = saved.map((s) => (s ? ++seq : null));
        const contains = saved.map((s) => !s);
        return {
          interesting: saved.some((s) => s) && saved.some((s) => !s),
          code: `import java.util.HashSet;
import java.util.List;
import java.util.Objects;
import java.util.Set;

public class Main {
    static long sequence = ${start};

    static void save(Customer c) {
        c.id = ++sequence;
    }

    public static void main(String[] args) {
        Set<Customer> pending = new HashSet<>();
        List<Customer> customers = List.of(${names.map((n) => `new Customer(${lit(`${n}@example.com`)})`).join(', ')});
        pending.addAll(customers);
${names.map((_, i) => (saved[i] ? `        save(customers.get(${i}));\n` : '')).join('')}        StringBuilder found = new StringBuilder();
        for (Customer c : customers) found.append(pending.contains(c) ? "Y" : "N");
        System.out.println(pending.size() + " " + found);
    }
}

class Customer {
    Long id;
    final String email;

    Customer(String email) {
        this.email = email;
    }

    @Override
    public boolean equals(Object o) {
        return o instanceof Customer other && id != null && id.equals(other.id);
    }

    @Override
    public int hashCode() {
        return Objects.hashCode(id);
    }
}`,
          output: `${names.length} ${contains.map((c) => (c ? 'Y' : 'N')).join('')}`,
          why: `${names.length === 2 ? 'Both' : `All ${names.length}`} customers are added with a \`null\` id (hash 0); \`HashSet\` checks identity before \`equals\`, so none are lost. Saving ${andList(names.filter((_, i) => saved[i]))} assigns ${andList(ids.flatMap((x) => (x === null ? [] : [String(x)])))}, which changes the hash code: \`contains\` then searches the wrong bucket and reports \`N\`, although the objects are still in the set. The unsaved customers keep hash 0 and are found (\`Y\`).`,
        };
      },
    }),
  ),
];

// ================================================================ JSON and validation

interface Component {
  readonly name: string;
  readonly type: string;
  readonly java: string;
  readonly json: string;
}

const pickComponents = (r: Rng): Component[] => {
  const pool: Component[] = [
    (() => {
      const id = r.pick(['o-7', 'c-12', 'inv-3']);
      return { name: 'id', type: 'String', java: lit(id), json: `"${id}"` };
    })(),
    (() => {
      const q = r.int(0, 9);
      return { name: 'quantity', type: 'int', java: String(q), json: String(q) };
    })(),
    (() => {
      const b = r.chance(0.5);
      return { name: 'paid', type: 'boolean', java: String(b), json: String(b) };
    })(),
    (() => {
      const tags = r.sample(['new', 'gift', 'sale', 'vip'], r.int(0, 2));
      return {
        name: 'tags',
        type: 'List<String>',
        java: `List.of(${tags.map(lit).join(', ')})`,
        json: `[${tags.map((t) => `"${t}"`).join(',')}]`,
      };
    })(),
    (() => {
      const note = r.pick([null, 'leave at door', 'fragile']);
      return {
        name: 'note',
        type: 'String',
        java: note === null ? 'null' : lit(note),
        json: note === null ? 'null' : `"${note}"`,
      };
    })(),
    (() => {
      const total = r.pick(['19.90', '5.5', '100', '0.75']);
      return {
        name: 'total',
        type: 'BigDecimal',
        java: `new BigDecimal(${lit(total)})`,
        json: total,
      };
    })(),
    (() => {
      const d = r.int(1, 28);
      const mo = r.int(1, 12);
      const two = (n: number) => String(n).padStart(2, '0');
      return {
        name: 'issuedOn',
        type: 'LocalDate',
        java: `LocalDate.of(2024, ${mo}, ${d})`,
        json: `"2024-${two(mo)}-${two(d)}"`,
      };
    })(),
  ];
  return r.sample(pool, r.int(3, 4));
};

const importsFor = (components: readonly Component[]): string =>
  [
    components.some((c) => c.type === 'BigDecimal') ? 'import java.math.BigDecimal;\n' : '',
    components.some((c) => c.type === 'LocalDate') ? 'import java.time.LocalDate;\n' : '',
    components.some((c) => c.type.startsWith('List')) ? 'import java.util.List;\n' : '',
  ].join('');

interface Violation {
  readonly path: string;
  readonly message: string;
}

const validatorMain = (imports: string, body: string, rest: string): string =>
  `${imports}
public class Main {
    public static void main(String[] args) {
        try (ValidatorFactory factory = Validation.buildDefaultValidatorFactory()) {
            var validator = factory.getValidator();
${body}
        }
    }
}

${rest}`;

const showViolations = (vs: readonly Violation[]): string =>
  [`${vs.length} violations`, ...sorted(vs.map((v) => `${v.path}: ${v.message}`))].join('\n');

export const jsonValidationGenerated: readonly QuestionSource[] = [
  ...generatedOutputs({
    family: 'java-jackson-serialization',
    difficulty: 1,
    language: 'java',
    hints: [
      'Jackson’s `ObjectMapper` turns record components into JSON properties, in declaration order.',
      '`null` is written as `null`; `BigDecimal` keeps its scale; `LocalDate` becomes an ISO-8601 string.',
    ],
    count: 7,
    exclude: handWritten(jsonValidationFamilies, 'java-jackson-serialization'),
    params: (r) => ({
      components: pickComponents(r),
      name: r.pick(['OrderDto', 'InvoiceDto', 'ShipmentDto']),
    }),
    render: ({ components, name }) => ({
      code: `${importsFor(components)}import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.json.JsonMapper;

public class Main {
    public static void main(String[] args) {
        ObjectMapper mapper = JsonMapper.builder().build();
        System.out.println(mapper.writeValueAsString(new ${name}(${components.map((c) => c.java).join(', ')})));
    }
}

record ${name}(${components.map((c) => `${c.type} ${c.name}`).join(', ')}) {}`,
      output: `{${components.map((c) => `"${c.name}":${c.json}`).join(',')}}`,
      why: `Each record component becomes a property, in the order the components are declared: ${components
        .map((c) =>
          c.type === 'BigDecimal'
            ? `\`total\` is a number with its scale kept (\`${c.json}\`)`
            : c.type === 'LocalDate'
              ? `\`issuedOn\` is an ISO date string`
              : c.json === 'null'
                ? '`note` is `null` and is still written'
                : c.type.startsWith('List')
                  ? `\`tags\` is an array${c.json === '[]' ? ' (empty)' : ''}`
                  : `\`${c.name}\` is \`${c.json}\``,
        )
        .join(', ')}.`,
    }),
  }),
  ...tagged('g')(
    generatedOutputs({
      family: 'java-jackson-serialization',
      difficulty: 1,
      language: 'java',
      hints: [
        'For ordinary classes, Jackson uses public getters: `getName()` becomes `name`, `isActive()` becomes `active`.',
        'Jackson 3 sorts the properties of ordinary classes alphabetically by default.',
      ],
      count: 7,
      exclude: handWritten(jsonValidationFamilies, 'java-jackson-serialization'),
      params: (r) => ({
        owner: r.pick(['ada', 'grace', 'linus']),
        balance: r.pick([-250, 0, 1250, 90]),
        limit: r.pick([0, 500, 1000]),
        getters: r.sample(['owner', 'balance', 'overdrawn', 'limit', 'display'], r.int(3, 4)),
      }),
      render: ({ owner, balance, limit, getters }) => {
        const props: Record<string, { code: string; json: string }> = {
          owner: { code: 'public String getOwner() { return owner; }', json: `"${owner}"` },
          balance: {
            code: 'public long getBalanceCents() { return balanceCents; }',
            json: String(balance),
          },
          overdrawn: {
            code: 'public boolean isOverdrawn() { return balanceCents < 0; }',
            json: String(balance < 0),
          },
          limit: {
            code: 'public int getCreditLimit() { return creditLimit; }',
            json: String(limit),
          },
          display: {
            code: 'public String getDisplayName() { return owner.toUpperCase(); }',
            json: `"${owner.toUpperCase()}"`,
          },
        };
        const jsonName: Record<string, string> = {
          owner: 'owner',
          balance: 'balanceCents',
          overdrawn: 'overdrawn',
          limit: 'creditLimit',
          display: 'displayName',
        };
        const names = sorted(getters.map((g) => jsonName[g]!));
        const byName = Object.fromEntries(getters.map((g) => [jsonName[g]!, props[g]!.json]));
        const hidden = ['owner', 'balance', 'limit'].filter((g) => !getters.includes(g));
        return {
          code: `import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.json.JsonMapper;

public class Main {
    public static void main(String[] args) {
        ObjectMapper mapper = JsonMapper.builder().build();
        System.out.println(mapper.writeValueAsString(new Account(${lit(owner)}, ${balance}, ${limit})));
    }
}

class Account {
    private final String owner;
    private final long balanceCents;
    private final int creditLimit;

    Account(String owner, long balanceCents, int creditLimit) {
        this.owner = owner;
        this.balanceCents = balanceCents;
        this.creditLimit = creditLimit;
    }

${getters.map((g) => `    ${props[g]!.code}`).join('\n')}
}`,
          output: `{${names.map((n) => `"${n}":${byName[n]}`).join(',')}}`,
          why: `Jackson serializes this class through its public getters, not its private fields: ${getters
            .map((g) => `\`${props[g]!.code.split(' ')[2]}\` gives \`${jsonName[g]}\``)
            .join(
              ', ',
            )}.${hidden.length ? ` The field${hidden.length === 1 ? '' : 's'} without a getter (${hidden.map((h) => `\`${jsonName[h]}\``).join(', ')}) ${hidden.length === 1 ? 'is' : 'are'} not written.` : ''} Jackson 3 sorts these properties alphabetically.`,
        };
      },
    }),
  ),
  ...generatedOutputs({
    family: 'java-jackson-deserialization',
    difficulty: 2,
    language: 'java',
    hints: [
      '`readValue(json, Type.class)` matches JSON properties to record components by name, not by position.',
      'In Jackson 3, unknown properties are ignored by default, and a missing `String` becomes `null`.',
    ],
    count: 7,
    exclude: handWritten(jsonValidationFamilies, 'java-jackson-deserialization'),
    params: (r) => {
      const sku = r.pick(['pen', 'ink', 'pad', 'lamp']);
      const qty = r.int(1, 9);
      const gift = r.chance(0.5);
      const note = r.pick([null, 'fragile', 'gift']);
      const extra = r.pick([null, '"color":"blue"', '"id":42', '"giftwrap":true']);
      const props = [`"sku":"${sku}"`, `"quantity":${qty}`, `"giftWrap":${gift}`];
      if (note !== null) props.push(`"note":"${note}"`);
      if (extra !== null) props.push(extra);
      return { sku, qty, gift, note, extra, props: r.sample(props, props.length), k: r.int(2, 5) };
    },
    render: ({ sku, qty, gift, note, extra, props, k }) => {
      const json = `{${props.join(',')}}`;
      return {
        interesting: extra !== null || note === null,
        code: `import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.json.JsonMapper;

public class Main {
    public static void main(String[] args) {
        ObjectMapper mapper = JsonMapper.builder().build();
        String json = ${JSON.stringify(json)};
        OrderLine line = mapper.readValue(json, OrderLine.class);
        System.out.println(line);
        System.out.println(line.quantity() * ${k});
    }
}

record OrderLine(String sku, int quantity, boolean giftWrap, String note) {}`,
        output: `OrderLine[sku=${sku}, quantity=${qty}, giftWrap=${gift}, note=${note ?? 'null'}]\n${qty * k}`,
        why: `Jackson matches properties by name, so their order in the JSON does not matter, and the record prints its components in declaration order.${note === null ? ' `note` is missing from the JSON, so it is `null`.' : ''}${extra !== null ? ` \`${extra.split(':')[0]}\` is not a component${extra.startsWith('"giftwrap"') ? ' (names are case-sensitive)' : ''}, and Jackson 3 ignores unknown properties by default.` : ''} \`quantity\` is a real \`int\`: ${qty} × ${k} = ${qty * k}.`,
      };
    },
  }),
  ...generatedOutputs({
    family: 'java-jackson-annotations',
    difficulty: 3,
    language: 'java',
    hints: [
      '`@JsonProperty` renames a property, `@JsonIgnore` leaves it out, and `@JsonInclude(NON_NULL)` skips `null` values.',
    ],
    count: 7,
    exclude: handWritten(jsonValidationFamilies, 'java-jackson-annotations'),
    params: (r) => {
      const fields = [
        { name: 'id', type: 'long', snake: 'user_id', java: String(r.int(1, 99)), nullable: false },
        {
          name: 'email',
          type: 'String',
          snake: 'email_address',
          java: r.pick(['"ada@example.com"', 'null']),
          nullable: true,
        },
        {
          name: 'displayName',
          type: 'String',
          snake: 'display_name',
          java: r.pick(['"Ada"', 'null']),
          nullable: true,
        },
        { name: 'password', type: 'String', snake: 'pass', java: '"s3cret"', nullable: true },
      ];
      return {
        fields,
        renamed: r.sample(['id', 'email', 'displayName'], r.int(1, 2)),
        ignored: r.pick(['password', 'email', null]),
        nonNull: r.chance(0.5),
      };
    },
    render: ({ fields, renamed, ignored, nonNull }) => {
      const written = fields.filter((f) => f.name !== ignored && !(nonNull && f.java === 'null'));
      const json = `{${written
        .map((f) => `"${renamed.includes(f.name) ? f.snake : f.name}":${f.java}`)
        .join(',')}}`;
      const anno = (f: (typeof fields)[number]) =>
        `${renamed.includes(f.name) ? `@JsonProperty("${f.snake}") ` : ''}${f.name === ignored ? '@JsonIgnore ' : ''}${f.type} ${f.name}`;
      const nulls = fields.filter((f) => f.java === 'null' && f.name !== ignored);
      const imports = [
        ...(ignored ? ['import com.fasterxml.jackson.annotation.JsonIgnore;'] : []),
        ...(nonNull ? ['import com.fasterxml.jackson.annotation.JsonInclude;'] : []),
        'import com.fasterxml.jackson.annotation.JsonProperty;',
      ];
      return {
        interesting: nulls.length > 0 || ignored !== null,
        code: `${imports.join('\n')}
import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.json.JsonMapper;

public class Main {
    public static void main(String[] args) {
        ObjectMapper mapper = JsonMapper.builder().build();
        System.out.println(mapper.writeValueAsString(new UserDto(${fields.map((f) => f.java).join(', ')})));
    }
}

${nonNull ? '@JsonInclude(JsonInclude.Include.NON_NULL)\n' : ''}record UserDto(
${fields.map((f) => `    ${anno(f)}`).join(',\n')}) {}`,
        output: json,
        why: `${renamed.map((n) => `\`${n}\` is written as \`${fields.find((f) => f.name === n)!.snake}\``).join(', ')}.${ignored ? ` \`@JsonIgnore\` leaves \`${ignored}\` out entirely.` : ' Nothing is ignored, so even `password` is written: a leak.'}${
          nulls.length
            ? nonNull
              ? ` \`NON_NULL\` skips the \`null\` ${nulls.map((f) => `\`${f.name}\``).join(' and ')}.`
              : ` Without \`@JsonInclude\`, ${nulls.map((f) => `\`${f.name}\``).join(' and ')} ${nulls.length === 1 ? 'is' : 'are'} written as \`null\`.`
            : ''
        } The order follows the record components.`,
      };
    },
  }),
  ...generatedOutputs({
    family: 'java-bean-validation',
    difficulty: 2,
    language: 'java',
    hints: [
      'A `Validator` returns a set of constraint violations; an empty set means valid.',
      'Most constraints (`@Size`, `@Email`, `@Min`) accept `null`; only `@NotNull`, `@NotBlank` and `@NotEmpty` reject it.',
    ],
    count: 8,
    exclude: handWritten(jsonValidationFamilies, 'java-bean-validation'),
    params: (r) => ({
      customer: r.pick([null, '', '  ', 'Ada']),
      email: r.pick([null, 'ada@example.com', 'ada.example.com']),
      quantity: r.pick([-1, 0, 1, 3]),
      stars: r.pick([0, 1, 5, 6]),
      code: r.pick([null, 'X', 'AB', 'ABCDEFG']),
      max: r.pick([4, 6]),
    }),
    render: ({ customer, email, quantity, stars, code, max }) => {
      const vs: Violation[] = [];
      if (customer === null || customer.trim() === '')
        vs.push({ path: 'customer', message: 'must not be blank' });
      if (email !== null && !email.includes('@'))
        vs.push({ path: 'email', message: 'must be a well-formed email address' });
      if (quantity <= 0) vs.push({ path: 'quantity', message: 'must be greater than 0' });
      if (stars < 1) vs.push({ path: 'stars', message: 'must be greater than or equal to 1' });
      if (stars > 5) vs.push({ path: 'stars', message: 'must be less than or equal to 5' });
      if (code !== null && (code.length < 2 || code.length > max))
        vs.push({ path: 'code', message: `size must be between 2 and ${max}` });
      const s = (v: string | null) => (v === null ? 'null' : lit(v));
      const passes: string[] = [];
      if (email === null) passes.push('`@Email` accepts a `null` email');
      if (code === null) passes.push('`@Size` accepts a `null` code');
      if (customer === '  ') passes.push('');
      return {
        interesting: vs.length >= 1 && vs.length <= 4,
        code: validatorMain(
          `import jakarta.validation.Validation;
import jakarta.validation.ValidatorFactory;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
`,
          `            var violations = validator.validate(new ReviewRequest(${s(customer)}, ${s(email)}, ${quantity}, ${stars}, ${s(code)}));
            System.out.println(violations.size() + " violations");
            violations.stream()
                .map(v -> v.getPropertyPath() + ": " + v.getMessage())
                .sorted()
                .forEach(System.out::println);`,
          `record ReviewRequest(
    @NotBlank String customer,
    @Email String email,
    @Positive int quantity,
    @Min(1) @Max(5) int stars,
    @Size(min = 2, max = ${max}) String code) {}`,
        ),
        output: showViolations(vs),
        why: `Validation checks every constraint and reports all failures, sorted here by property: ${vs
          .map((v) => `\`${v.path}\` (${v.message})`)
          .join(
            ', ',
          )}.${passes.filter(Boolean).length ? ` ${cap(passes.filter(Boolean).join('; '))}.` : ''}${customer === '  ' ? ' `@NotBlank` rejects a string of only spaces.' : ''}`,
      };
    },
  }),
  ...generatedOutputs({
    family: 'java-cascaded-validation',
    difficulty: 4,
    language: 'java',
    hints: [
      'Constraints on a nested object are only checked if the field is annotated with `@Valid`.',
    ],
    count: 7,
    exclude: handWritten(jsonValidationFamilies, 'java-cascaded-validation'),
    params: (r) => ({
      name: r.pick(['Ada', '']),
      billing: { street: r.pick(['', 'Main St 1']), city: r.pick(['', 'Berlin']) },
      shipping: { street: r.pick(['', 'Elm St 2']), city: r.pick(['', 'Paris']) },
      validBilling: r.chance(0.6),
      validShipping: r.chance(0.6),
    }),
    render: ({ name, billing, shipping, validBilling, validShipping }) => {
      const paths: string[] = [];
      if (name === '') paths.push('name');
      const nested = (prefix: string, a: { street: string; city: string }, valid: boolean) => {
        if (!valid) return;
        if (a.street === '') paths.push(`${prefix}.street`);
        if (a.city === '') paths.push(`${prefix}.city`);
      };
      nested('billing', billing, validBilling);
      nested('shipping', shipping, validShipping);
      const blankUnchecked = [
        ...(!validBilling && (billing.street === '' || billing.city === '') ? ['billing'] : []),
        ...(!validShipping && (shipping.street === '' || shipping.city === '') ? ['shipping'] : []),
      ];
      return {
        interesting:
          paths.length > 0 && (blankUnchecked.length > 0 || (validBilling && validShipping)),
        code: validatorMain(
          `import jakarta.validation.Valid;
import jakarta.validation.Validation;
import jakarta.validation.ValidatorFactory;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
`,
          `            var customer = new Customer(${lit(name)}, new Address(${lit(billing.street)}, ${lit(billing.city)}), new Address(${lit(shipping.street)}, ${lit(shipping.city)}));
            System.out.println(validator.validate(customer).stream()
                .map(v -> v.getPropertyPath().toString())
                .sorted()
                .toList());`,
          `record Address(@NotBlank String street, @NotBlank String city) {}

record Customer(
    @NotBlank String name,
    @NotNull ${validBilling ? '@Valid ' : ''}Address billing,
    @NotNull ${validShipping ? '@Valid ' : ''}Address shipping) {}`,
        ),
        output: jlist(sorted(paths)),
        why: `${[validBilling ? '`billing`' : '', validShipping ? '`shipping`' : ''].filter(Boolean).join(' and ') || 'Neither address'} ${validBilling && validShipping ? 'are' : 'is'} marked \`@Valid\`${validBilling || validShipping ? `, so validation cascades into ${validBilling && validShipping ? 'them' : 'it'} and reports blank fields with nested paths` : ''}.${blankUnchecked.length ? ` ${blankUnchecked.map((b) => `\`${b}\``).join(' and ')} only ${blankUnchecked.length === 1 ? 'has' : 'have'} \`@NotNull\`, which passes, so ${blankUnchecked.length === 1 ? 'its' : 'their'} blank fields are never checked.` : ''}${name === '' ? ' The empty `name` fails `@NotBlank` directly.' : ''} Result: ${jlist(sorted(paths))}.`,
      };
    },
  }),
  ...tagged('l')(
    generatedOutputs({
      family: 'java-cascaded-validation',
      difficulty: 4,
      language: 'java',
      hints: [
        'Elements of a list are validated only if the type argument is marked `@Valid`, as in `List<@Valid Line>`.',
      ],
      count: 7,
      exclude: handWritten(jsonValidationFamilies, 'java-cascaded-validation'),
      params: (r) => ({
        quantities: Array.from({ length: r.int(2, 4) }, () => r.pick([-1, 0, 1, 2, 5])),
        valid: r.chance(0.7),
        maxLines: r.pick([2, 3, 5]),
      }),
      render: ({ quantities, valid, maxLines }) => {
        const paths: string[] = [];
        if (quantities.length > maxLines) paths.push('lines');
        if (valid) quantities.forEach((q, i) => q <= 0 && paths.push(`lines[${i}].quantity`));
        const bad = quantities.filter((q) => q <= 0).length;
        const skus = ['pen', 'ink', 'pad', 'clip'];
        return {
          interesting: bad > 0 && paths.length > 0,
          code: validatorMain(
            `import jakarta.validation.Valid;
import jakarta.validation.Validation;
import jakarta.validation.ValidatorFactory;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import java.util.List;
`,
            `            var order = new OrderRequest(List.of(${quantities.map((q, i) => `new Line(${lit(skus[i]!)}, ${q})`).join(', ')}));
            System.out.println(validator.validate(order).stream()
                .map(v -> v.getPropertyPath().toString())
                .sorted()
                .toList());`,
            `record Line(String sku, @Positive int quantity) {}

record OrderRequest(@Size(max = ${maxLines}) List<${valid ? '@Valid ' : ''}Line> lines) {}`,
          ),
          output: jlist(sorted(paths)),
          why: `${
            valid
              ? `\`List<@Valid Line>\` cascades into every line, so each quantity that is not positive is reported with its index (${quantities
                  .map((q, i) => (q <= 0 ? `lines[${i}] has ${q}` : ''))
                  .filter(Boolean)
                  .join(', ')}).`
              : `Without \`@Valid\` on the type argument, the lines themselves are never validated, so the ${bad === 1 ? 'non-positive quantity goes' : `${bad} non-positive quantities go`} unnoticed.`
          } ${quantities.length > maxLines ? `\`@Size(max = ${maxLines})\` fails on \`lines\` itself, which has ${quantities.length} elements.` : `${quantities.length} lines satisfy \`@Size(max = ${maxLines})\`.`}`,
        };
      },
    }),
  ),
  ...generatedOutputs({
    family: 'java-cross-field-validation',
    difficulty: 5,
    language: 'java',
    hints: [
      'An `@AssertTrue` method validates a rule that involves several fields; its property name comes from the getter-style method name.',
      'Validation reports all violations; it does not stop at the first one.',
    ],
    count: 7,
    exclude: handWritten(jsonValidationFamilies, 'java-cross-field-validation'),
    params: (r) => ({
      percent: r.pick([-5, 0, 15, 100, 120]),
      min: r.pick([-100, 0, 500, 2000]),
      max: r.pick([0, 1000, 5000]),
      rangeName: r.pick(['RangeValid', 'OrderRangeConsistent', 'MinimumBelowMaximum']),
    }),
    render: ({ percent, min, max, rangeName }) => {
      const paths: string[] = [];
      const notes: string[] = [];
      if (percent < 0) {
        paths.push('percent');
        notes.push(`\`percent\` ${percent} fails \`@PositiveOrZero\``);
      }
      if (min < 0) {
        paths.push('minimumCents');
        notes.push(`\`minimumCents\` ${min} fails \`@PositiveOrZero\``);
      }
      const prop = rangeName.charAt(0).toLowerCase() + rangeName.slice(1);
      if (percent > 100) {
        paths.push('percentInRange');
        notes.push(
          `\`isPercentInRange()\` returns \`false\` for ${percent}, reported as \`percentInRange\``,
        );
      }
      if (min > max) {
        paths.push(prop);
        notes.push(
          `\`is${rangeName}()\` returns \`false\` (${min} > ${max}), reported as \`${prop}\``,
        );
      }
      return {
        interesting: paths.length >= 1 && paths.length <= 3,
        code: validatorMain(
          `import jakarta.validation.Validation;
import jakarta.validation.ValidatorFactory;
import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.PositiveOrZero;
`,
          `            validator.validate(new Discount(${percent}, ${min}, ${max})).stream()
                .map(v -> v.getPropertyPath().toString())
                .sorted()
                .forEach(System.out::println);`,
          `record Discount(@PositiveOrZero int percent, @PositiveOrZero int minimumCents, int maximumCents) {
    @AssertTrue
    public boolean isPercentInRange() {
        return percent <= 100;
    }

    @AssertTrue
    public boolean is${rangeName}() {
        return minimumCents <= maximumCents;
    }
}`,
        ),
        output: sorted(paths).join('\n'),
        why: `All constraints are checked: ${notes.join('; ')}. An \`@AssertTrue\` method named \`isXxx\` is a property called \`xxx\`.`,
      };
    },
  }),
];
