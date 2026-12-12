import type { QuestionSource } from '@pracstack/content-model';
import { generatedOutputs } from '../generated';
import {
  BALANCES_METHOD,
  BOOT_IMPORTS,
  dbConfig,
  javaList,
  junitMain,
  junitOutput,
  list,
  MVC_IMPORTS,
  sentence,
  TX_IMPORTS,
} from './generated-shared';

/**
 * Generated versions of the Spring Boot output questions about services,
 * transactions, testing, operations and architecture (see ../generated.ts).
 * Each `render` simulates the program (balances through commits and
 * rollbacks, JUnit's per-method instances, logger levels, event order); the
 * build runs every program with the real Spring, H2, JUnit and Logback and
 * fails if it prints anything else.
 */

const DAYS = ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'];

// ================================================================ service layer

export const serviceLayerGenerated: readonly QuestionSource[] = [
  ...generatedOutputs({
    family: 'sb-svc-reused-rule',
    difficulty: 2,
    language: 'java',
    hints: [
      'Both callers use the same `PricingService`, so the same rule (and the same integer arithmetic) applies.',
    ],
    count: 7,
    exclude: ['quote 180\ninvoice 50\ninvoice 180', 't-shirt weather\ntake a coat'],
    params: (r) => ({
      threshold: r.pick([50, 100, 150]),
      percent: r.pick([10, 15, 20, 25]),
      quote: { amount: r.pick([40, 120, 150, 199, 250]), vip: r.chance(0.6) },
      job: r.sample([30, 75, 100, 101, 160, 333], r.int(2, 3)),
    }),
    render: ({ threshold, percent, quote, job }) => {
      const price = (a: number, vip: boolean) =>
        vip && a > threshold ? Math.floor((a * (100 - percent)) / 100) : a;
      const explain = (a: number, vip: boolean) =>
        !vip
          ? `${a} (not VIP)`
          : a > threshold
            ? `${a} × ${100 - percent} / 100 = ${price(a, vip)}`
            : `${a} (not above ${threshold})`;
      return {
        interesting: job.some((a) => a > threshold) && job.some((a) => a <= threshold),
        code: `${MVC_IMPORTS}
import java.util.List;

public class Main {
    public static void main(String[] args) throws Exception {
        PricingService pricing = new PricingService();
        MockMvc mvc = MockMvcBuilders.standaloneSetup(new QuoteController(pricing)).build();
        System.out.println(mvc.perform(get("/quotes?amount=${quote.amount}&vip=${quote.vip}")).andReturn().getResponse().getContentAsString());
        new InvoiceJob(pricing).run(List.of(${job.join(', ')}));
    }
}

class PricingService {
    int price(int amount, boolean vip) {
        return vip && amount > ${threshold} ? amount * ${100 - percent} / 100 : amount;
    }
}

@RestController
class QuoteController {
    private final PricingService pricing;
    QuoteController(PricingService pricing) { this.pricing = pricing; }

    @GetMapping("/quotes")
    String quote(@RequestParam int amount, @RequestParam boolean vip) {
        return "quote " + pricing.price(amount, vip);
    }
}

class InvoiceJob {
    private final PricingService pricing;
    InvoiceJob(PricingService pricing) { this.pricing = pricing; }

    void run(List<Integer> amounts) {
        amounts.forEach(a -> System.out.println("invoice " + pricing.price(a, true)));
    }
}`,
        output: [
          `quote ${price(quote.amount, quote.vip)}`,
          ...job.map((a) => `invoice ${price(a, true)}`),
        ].join('\n'),
        why: `The rule lives in one place, \`PricingService\`: VIP amounts above ${threshold} get ${percent}% off, with integer division. The quote: ${explain(quote.amount, quote.vip)}. The job prices every amount as VIP: ${job.map((a) => explain(a, true)).join('; ')}.`,
      };
    },
  }),
  ...generatedOutputs({
    family: 'sb-svc-injected-clock',
    difficulty: 3,
    language: 'java',
    hints: ['With an injected `Clock`, "now" is whatever instant the clock is fixed to.'],
    count: 7,
    exclude: ['closed at 21h', 'MONDAY: ships today\nSATURDAY: ships Monday'],
    params: (r) => {
      const cutoff = r.pick([14, 15, 16, 17]);
      const moments = Array.from({ length: 3 }, () => ({
        day: r.int(1, 28),
        month: r.int(3, 11),
        hour: r.pick([8, 10, 13, cutoff, cutoff + 2, 21]),
      }));
      return { cutoff, moments };
    },
    render: ({ cutoff, moments }) => {
      const pad = (n: number) => String(n).padStart(2, '0');
      const rows = moments.map((m) => {
        const day = DAYS[new Date(Date.UTC(2026, m.month - 1, m.day)).getUTCDay()]!;
        const weekend = day === 'SATURDAY' || day === 'SUNDAY';
        const promise = weekend
          ? 'ships Monday'
          : m.hour < cutoff
            ? 'ships today'
            : day === 'FRIDAY'
              ? 'ships Monday'
              : 'ships tomorrow';
        return {
          ...m,
          dayName: day,
          promise,
          iso: `2026-${pad(m.month)}-${pad(m.day)}T${pad(m.hour)}:00:00Z`,
        };
      });
      return {
        interesting: new Set(rows.map((x) => x.promise)).size > 1,
        code: `import java.time.*;

public class Main {
    public static void main(String[] args) {
${rows.map((x) => `        System.out.println(new DeliveryService(Clock.fixed(Instant.parse("${x.iso}"), ZoneOffset.UTC)).promise());`).join('\n')}
    }
}

class DeliveryService {
    private final Clock clock;
    DeliveryService(Clock clock) { this.clock = clock; }

    String promise() {
        LocalDateTime now = LocalDateTime.now(clock);
        DayOfWeek day = now.getDayOfWeek();
        String result;
        if (day == DayOfWeek.SATURDAY || day == DayOfWeek.SUNDAY) result = "ships Monday";
        else if (now.getHour() < ${cutoff}) result = "ships today";
        else if (day == DayOfWeek.FRIDAY) result = "ships Monday";
        else result = "ships tomorrow";
        return day + " " + now.getHour() + "h: " + result;
    }
}`,
        output: rows.map((x) => `${x.dayName} ${x.hour}h: ${x.promise}`).join('\n'),
        why: `Each service reads the fixed clock instead of the real time. ${rows
          .map(
            (x) =>
              `${x.iso.slice(0, 10)} is a ${x.dayName.charAt(0)}${x.dayName.slice(1).toLowerCase()} at ${x.hour}h, so "${x.promise}"`,
          )
          .join('; ')} (the cutoff is ${cutoff}h).`,
      };
    },
  }),
  ...generatedOutputs({
    family: 'sb-svc-stateful-singleton',
    difficulty: 4,
    language: 'java',
    hints: ['There is one service object for all requests: a plain field is shared by every user.'],
    count: 7,
    exclude: ['["pen","cup"]', 'Hello bob\nHello bob'],
    params: (r) => {
      const adds = Array.from({ length: r.int(3, 4) }, () => ({
        user: r.pick(['ann', 'bob', 'kim'] as const),
        item: r.pick(['pen', 'cup', 'ink', 'pad', 'mug']),
      }));
      const reads = r.sample(['ann', 'bob', 'kim'] as const, 2);
      return { adds, reads, shared: r.chance(0.55) };
    },
    render: ({ adds, reads, shared }) => {
      const json = (xs: readonly string[]) => `[${xs.map((x) => `"${x}"`).join(',')}]`;
      const all = adds.map((a) => a.item);
      const per = (u: string) => adds.filter((a) => a.user === u).map((a) => a.item);
      const out = reads.map((u) => json(shared ? all : per(u)));
      return {
        code: `${MVC_IMPORTS}
import java.util.*;

public class Main {
    public static void main(String[] args) throws Exception {
        MockMvc mvc = MockMvcBuilders.standaloneSetup(new CartController(new CartService())).build();
${adds.map((a) => `        mvc.perform(post("/cart?user=${a.user}&item=${a.item}"));`).join('\n')}
${reads.map((u) => `        System.out.println(mvc.perform(get("/cart?user=${u}")).andReturn().getResponse().getContentAsString());`).join('\n')}
    }
}

class CartService {
${
  shared
    ? `    private final List<String> items = new ArrayList<>();

    void add(String user, String item) { items.add(item); }
    List<String> items(String user) { return items; }`
    : `    private final Map<String, List<String>> carts = new HashMap<>();

    void add(String user, String item) { carts.computeIfAbsent(user, u -> new ArrayList<>()).add(item); }
    List<String> items(String user) { return carts.getOrDefault(user, List.of()); }`
}
}

@RestController
class CartController {
    private final CartService carts;
    CartController(CartService carts) { this.carts = carts; }

    @PostMapping("/cart")
    void add(@RequestParam String user, @RequestParam String item) { carts.add(user, item); }

    @GetMapping("/cart")
    List<String> items(@RequestParam String user) { return carts.items(user); }
}`,
        output: out.join('\n'),
        why: shared
          ? `\`CartService\` keeps one list for everybody and ignores \`user\`, so every user sees all ${all.length} items, in the order they were added: ${json(all)}. A singleton must not keep per-user state in a plain field.`
          : `\`CartService\` keeps a list per user in a map, so ${list(reads.map((u) => `${u} sees ${json(per(u))}`))}${reads.some((u) => per(u).length === 0) ? ' (a user without items gets an empty list)' : ''}.`,
      };
    },
  }),
  ...generatedOutputs({
    family: 'sb-svc-transaction-boundary',
    difficulty: 4,
    language: 'java',
    hints: [
      'Each `@Transactional` call that the caller makes is its own transaction; a `@Transactional` service method makes the inner calls one unit.',
    ],
    count: 7,
    exclude: ['no account 3\n[70, 50]', 'no account 3\n[100, 50]'],
    params: (r) => ({
      balances: [r.pick([80, 100, 120]), r.pick([40, 50, 60])],
      first: r.chance(0.5) ? { amount: r.pick([10, 15, 20]) } : undefined,
      amount: r.pick([25, 30, 35, 45]),
      fromFirst: r.chance(0.5),
      service: r.chance(0.5),
    }),
    render: ({ balances, first, amount, fromFirst, service }) => {
      const b = [...balances];
      const from = fromFirst ? 1 : 2;
      if (first) {
        b[0]! -= first.amount;
        b[1]! += first.amount;
      }
      const before = [...b];
      if (!service) b[from - 1]! -= amount;
      const transfer = (f: number, t: number, a: number) =>
        service
          ? `transfers.transfer(${f}, ${t}, ${a});`
          : `accounts.add(${f}, -${a});\n            accounts.add(${t}, ${a});`;
      return {
        code: `${TX_IMPORTS}

public class Main {
    public static void main(String[] args) {
        var ctx = new AnnotationConfigApplicationContext(Db.class, AccountRepository.class${service ? ', TransferService.class' : ''});
        ${service ? 'TransferService transfers = ctx.getBean(TransferService.class);' : 'AccountRepository accounts = ctx.getBean(AccountRepository.class);'}
        try {
${first ? `            ${transfer(1, 2, first.amount)}\n            System.out.println("first transfer done");\n` : ''}            ${transfer(from, 3, amount)}
        } catch (IllegalStateException e) {
            System.out.println(e.getMessage());
        }
        balances(ctx.getBean(JdbcClient.class));
    }

${BALANCES_METHOD}
}

class AccountRepository {
    private final JdbcClient jdbc;
    AccountRepository(JdbcClient jdbc) { this.jdbc = jdbc; }

    @Transactional
    void add(int id, int amount) {
        int rows = jdbc.sql("update account set balance = balance + ? where id = ?").params(amount, id).update();
        if (rows == 0) throw new IllegalStateException("no account " + id);
    }
}
${
  service
    ? `
class TransferService {
    private final AccountRepository accounts;
    TransferService(AccountRepository accounts) { this.accounts = accounts; }

    @Transactional
    void transfer(int from, int to, int amount) {
        accounts.add(from, -amount);
        accounts.add(to, amount);
    }
}
`
    : ''
}
${dbConfig(balances)}`,
        output: [...(first ? ['first transfer done'] : []), 'no account 3', javaList(b)].join('\n'),
        why: `${first ? `The first transfer of ${first.amount} succeeds and commits: ${javaList(before)}. ` : ''}${
          service
            ? `The failing transfer runs inside \`TransferService.transfer\`, one transaction: the \`add\` calls join it, so when crediting account 3 fails, the debit of ${amount} from account ${from} is rolled back too.`
            : `The caller calls \`add\` twice, so each call is its own transaction: the debit of ${amount} from account ${from} commits at once, and only the failing credit to account 3 rolls back. The money is gone: ${javaList(b)}.`
        }`,
      };
    },
  }),
];

// ================================================================ transactions

type PayoutFail = 'none' | 'checked' | 'unchecked';
const TX_VARIANTS = [
  {
    code: '@Transactional',
    rollsBack: (f: PayoutFail) => f === 'unchecked',
    text: 'the default rules roll back only for unchecked exceptions',
  },
  {
    code: '@Transactional(rollbackFor = ReceiptException.class)',
    rollsBack: (f: PayoutFail) => f !== 'none',
    text: '`rollbackFor = ReceiptException.class` adds the checked exception to the unchecked ones',
  },
  {
    code: '@Transactional(noRollbackFor = IllegalStateException.class)',
    rollsBack: () => false,
    text: '`noRollbackFor = IllegalStateException.class` commits even for that unchecked exception, and checked exceptions commit by default',
  },
] as const;

export const transactionGenerated: readonly QuestionSource[] = [
  ...generatedOutputs({
    family: 'sb-tx-rollback-unchecked',
    difficulty: 1,
    language: 'java',
    hints: [
      'A `@Transactional` method is all or nothing: an unchecked exception rolls back every update it made.',
    ],
    count: 7,
    exclude: ['insufficient funds\n[100, 50]', '[70, 80]'],
    params: (r) => ({
      balances: [r.pick([60, 80, 100]), r.pick([30, 50]), r.pick([10, 20])],
      transfers: Array.from({ length: 3 }, () => {
        const [from, to] = r.sample([1, 2, 3], 2) as [number, number];
        return { from, to, amount: r.pick([15, 25, 40, 70]) };
      }),
    }),
    render: ({ balances, transfers }) => {
      const b = [...balances];
      const out: string[] = [];
      const notes: string[] = [];
      for (const t of transfers) {
        const label = `${t.from}->${t.to} ${t.amount}`;
        if (b[t.from - 1]! - t.amount < 0) {
          out.push(`${label}: insufficient funds`);
          notes.push(
            `${label} would leave account ${t.from} at ${b[t.from - 1]! - t.amount}, so both updates roll back`,
          );
        } else {
          b[t.from - 1]! -= t.amount;
          b[t.to - 1]! += t.amount;
          out.push(`${label}: ok`);
          notes.push(`${label} commits: ${javaList(b)}`);
        }
      }
      out.push(javaList(b));
      return {
        interesting:
          out.some((o) => o.includes('insufficient')) && out.some((o) => o.endsWith(': ok')),
        code: `${TX_IMPORTS}

public class Main {
    public static void main(String[] args) {
        var ctx = new AnnotationConfigApplicationContext(Db.class, TransferService.class);
        TransferService service = ctx.getBean(TransferService.class);
${transfers.map((t) => `        transfer(service, ${t.from}, ${t.to}, ${t.amount});`).join('\n')}
        balances(ctx.getBean(JdbcClient.class));
    }

    static void transfer(TransferService service, int from, int to, int amount) {
        String label = from + "->" + to + " " + amount + ": ";
        try {
            service.transfer(from, to, amount);
            System.out.println(label + "ok");
        } catch (IllegalStateException e) {
            System.out.println(label + e.getMessage());
        }
    }

${BALANCES_METHOD}
}

class TransferService {
    private final JdbcClient jdbc;
    TransferService(JdbcClient jdbc) { this.jdbc = jdbc; }

    @Transactional
    void transfer(int from, int to, int amount) {
        jdbc.sql("update account set balance = balance + ? where id = ?").params(amount, to).update();
        jdbc.sql("update account set balance = balance - ? where id = ?").params(amount, from).update();
        int left = jdbc.sql("select balance from account where id = ?").param(from).query(Integer.class).single();
        if (left < 0) throw new IllegalStateException("insufficient funds");
    }
}

${dbConfig(balances)}`,
        output: out.join('\n'),
        why: `The balances start at ${javaList(balances)}. ${notes.map(sentence).join('. ')}. The credit ran first in the failing transfers, but the rollback undoes it.`,
      };
    },
  }),
  ...generatedOutputs({
    family: 'sb-tx-checked-exceptions',
    difficulty: 2,
    language: 'java',
    hints: [
      'By default Spring rolls back for unchecked exceptions and commits for checked ones; `rollbackFor` and `noRollbackFor` change that.',
    ],
    count: 7,
    exclude: ['failed: printer offline\n[60, 50]', 'failed: printer offline\n[100, 50]'],
    params: (r) => ({
      variant: r.pick(TX_VARIANTS),
      start: r.pick([100, 120, 150]),
      calls: Array.from({ length: 3 }, () => ({
        amount: r.pick([10, 20, 25, 30]),
        fail: r.pick(['none', 'checked', 'unchecked'] as const),
      })),
    }),
    render: ({ variant, start, calls }) => {
      let balance = start;
      const out: string[] = [];
      const steps: string[] = [];
      for (const c of calls) {
        const rolled = variant.rollsBack(c.fail);
        if (!rolled) balance -= c.amount;
        out.push(
          c.fail === 'none'
            ? `paid ${c.amount}`
            : `failed: ${c.fail === 'checked' ? 'printer offline' : 'daily limit reached'}`,
        );
        steps.push(
          c.fail === 'none'
            ? `${c.amount} is paid and committed`
            : `${c.amount} fails with ${c.fail === 'checked' ? 'a checked' : 'an unchecked'} exception and is ${rolled ? 'rolled back' : 'committed anyway'}`,
        );
      }
      out.push(`[${balance}, 50]`);
      return {
        interesting:
          calls.some((c) => c.fail !== 'none' && !variant.rollsBack(c.fail)) ||
          calls.filter((c) => c.fail !== 'none').length >= 2,
        code: `${TX_IMPORTS}

public class Main {
    public static void main(String[] args) {
        var ctx = new AnnotationConfigApplicationContext(Db.class, PayoutService.class);
        PayoutService payouts = ctx.getBean(PayoutService.class);
${calls.map((c) => `        payout(payouts, ${c.amount}, "${c.fail}");`).join('\n')}
        balances(ctx.getBean(JdbcClient.class));
    }

    static void payout(PayoutService payouts, int amount, String fail) {
        try {
            payouts.payout(1, amount, fail);
            System.out.println("paid " + amount);
        } catch (Exception e) {
            System.out.println("failed: " + e.getMessage());
        }
    }

${BALANCES_METHOD}
}

class ReceiptException extends Exception {
    ReceiptException(String message) { super(message); }
}

class PayoutService {
    private final JdbcClient jdbc;
    PayoutService(JdbcClient jdbc) { this.jdbc = jdbc; }

    ${variant.code}
    void payout(int id, int amount, String fail) throws ReceiptException {
        jdbc.sql("update account set balance = balance - ? where id = ?").params(amount, id).update();
        if (fail.equals("checked")) throw new ReceiptException("printer offline");
        if (fail.equals("unchecked")) throw new IllegalStateException("daily limit reached");
    }
}

${dbConfig([start, 50])}`,
        output: out.join('\n'),
        why: `Every payout debits account 1 before it may fail; ${variant.text}. Starting from ${start}: ${steps.join(', ')}. Account 1 ends at ${balance}.`,
      };
    },
  }),
  ...generatedOutputs({
    family: 'sb-tx-proxy-pitfalls',
    difficulty: 3,
    language: 'java',
    hints: [
      '`@Transactional` works through a proxy: only calls that come in through the Spring bean start a transaction.',
    ],
    count: 7,
    exclude: ['credit failed\n[70, 50]', 'credit failed\n[100, 50]'],
    params: (r) => ({
      mode: r.pick(['self', 'new', 'bean'] as const),
      amount: r.pick([15, 20, 25, 40, 45]),
      balances: [r.pick([80, 100, 120]), r.pick([40, 50])],
    }),
    render: ({ mode, amount, balances }) => {
      const rolled = mode === 'bean';
      const b = [...balances];
      if (!rolled) b[0]! -= amount;
      const mainBody =
        mode === 'self'
          ? `var ctx = new AnnotationConfigApplicationContext(Db.class, TransferService.class);
        try {
            ctx.getBean(TransferService.class).transferAll();`
          : mode === 'new'
            ? `var ctx = new AnnotationConfigApplicationContext(Db.class);
        TransferService service = new TransferService(ctx.getBean(JdbcClient.class));
        try {
            service.transfer(1, 2, ${amount});`
            : `var ctx = new AnnotationConfigApplicationContext(Db.class, TransferService.class, BatchRunner.class);
        try {
            ctx.getBean(BatchRunner.class).runAll();`;
      return {
        code: `${TX_IMPORTS}

public class Main {
    public static void main(String[] args) {
        ${mainBody}
        } catch (IllegalStateException e) {
            System.out.println(e.getMessage());
        }
        balances(ctx.getBean(JdbcClient.class));
    }

${BALANCES_METHOD}
}

class TransferService {
    private final JdbcClient jdbc;
    TransferService(JdbcClient jdbc) { this.jdbc = jdbc; }
${mode === 'self' ? `\n    void transferAll() {\n        transfer(1, 2, ${amount});\n    }\n` : ''}
    @Transactional
    void transfer(int from, int to, int amount) {
        jdbc.sql("update account set balance = balance - ? where id = ?").params(amount, from).update();
        throw new IllegalStateException("credit failed");
    }
}
${mode === 'bean' ? `\nclass BatchRunner {\n    private final TransferService transfers;\n    BatchRunner(TransferService transfers) { this.transfers = transfers; }\n\n    void runAll() { transfers.transfer(1, 2, ${amount}); }\n}\n` : ''}
${dbConfig(balances)}`,
        output: `credit failed\n${javaList(b)}`,
        why:
          mode === 'self'
            ? `\`transferAll()\` calls \`transfer\` on \`this\`, not through the proxy, so \`@Transactional\` is ignored: the debit of ${amount} commits on its own and the exception cannot undo it.`
            : mode === 'new'
              ? `The service is created with \`new\`, so there is no proxy and no transaction: the debit of ${amount} stays when the exception is thrown.`
              : `\`BatchRunner\` calls the injected \`TransferService\` bean, which is the proxy, so \`transfer\` runs in a transaction and the exception rolls back the debit of ${amount}.`,
      };
    },
  }),
  ...generatedOutputs({
    family: 'sb-tx-requires-new',
    difficulty: 4,
    language: 'java',
    hints: [
      "`REQUIRES_NEW` runs in its own transaction, which commits even if the caller rolls back later; `REQUIRED` joins the caller's.",
    ],
    count: 7,
    exclude: [
      'limit exceeded\n[100, 50]\n[transfer of 500 requested]',
      'limit exceeded\n[100, 50]\n[]',
    ],
    params: (r) => ({
      requiresNew: r.chance(0.55),
      limit: r.pick([40, 50, 60]),
      amounts: r.sample([20, 30, 45, 55, 70, 80], r.int(2, 3)),
    }),
    render: ({ requiresNew, limit, amounts }) => {
      let balance = 100;
      const audit: string[] = [];
      const out: string[] = [];
      for (const a of amounts) {
        if (a > limit) {
          out.push(`${a}: limit exceeded`);
          if (requiresNew) audit.push(`transfer of ${a}`);
        } else {
          out.push(`${a}: ok`);
          balance -= a;
          audit.push(`transfer of ${a}`);
        }
      }
      out.push(`[${balance}, ${150 - balance}]`, javaList(audit));
      return {
        interesting: amounts.some((a) => a > limit) && amounts.some((a) => a <= limit),
        code: `${TX_IMPORTS}

public class Main {
    public static void main(String[] args) {
        var ctx = new AnnotationConfigApplicationContext(Db.class, AuditLog.class, TransferService.class);
        JdbcClient jdbc = ctx.getBean(JdbcClient.class);
        jdbc.sql("create table audit (message varchar(100))").update();
        TransferService transfers = ctx.getBean(TransferService.class);
        for (int amount : new int[] {${amounts.join(', ')}}) {
            try {
                transfers.transfer(1, 2, amount);
                System.out.println(amount + ": ok");
            } catch (IllegalStateException e) {
                System.out.println(amount + ": " + e.getMessage());
            }
        }
        balances(jdbc);
        System.out.println(jdbc.sql("select message from audit").query(String.class).list());
    }

${BALANCES_METHOD}
}

class AuditLog {
    private final JdbcClient jdbc;
    AuditLog(JdbcClient jdbc) { this.jdbc = jdbc; }

    ${requiresNew ? '@Transactional(propagation = Propagation.REQUIRES_NEW)' : '@Transactional'}
    void record(String message) {
        jdbc.sql("insert into audit values (?)").param(message).update();
    }
}

class TransferService {
    private final JdbcClient jdbc;
    private final AuditLog audit;
    TransferService(JdbcClient jdbc, AuditLog audit) { this.jdbc = jdbc; this.audit = audit; }

    @Transactional
    void transfer(int from, int to, int amount) {
        audit.record("transfer of " + amount);
        jdbc.sql("update account set balance = balance - ? where id = ?").params(amount, from).update();
        if (amount > ${limit}) throw new IllegalStateException("limit exceeded");
        jdbc.sql("update account set balance = balance + ? where id = ?").params(amount, to).update();
    }
}

${dbConfig([100, 50])}`,
        output: out.join('\n'),
        why: `Transfers above ${limit} throw after the audit entry and the debit, so the transfer transaction rolls back. ${
          requiresNew
            ? '`REQUIRES_NEW` gives the audit entry its own transaction, which commits before the transfer fails, so every attempt is in the audit table.'
            : "With the default `REQUIRED`, the audit entry joins the transfer's transaction and is rolled back with it, so only the successful transfers are audited."
        } Only the successful transfers move money: account 1 has ${balance} left and account 2 ${150 - balance}.`,
      };
    },
  }),
];

// ================================================================ testing

export const testingGenerated: readonly QuestionSource[] = [
  ...generatedOutputs({
    family: 'sb-test-junit-basics',
    difficulty: 1,
    language: 'java',
    hints: ['Work out each method with integer arithmetic: `int` division drops the fraction.'],
    count: 9,
    exclude: [
      '2 passed, 1 failed\nfailed: roundsTaxUp()',
      '1 passed, 1 failed\nfailed: withdrawsExactBalance()',
    ],
    params: (r) => {
      const tests = Array.from({ length: 4 }, () => {
        if (r.chance(0.5)) {
          const net = r.pick([1, 3, 7, 12, 50, 100, 104]);
          const correct = net + Math.floor(net / 5);
          const naive = Math.round(net * 1.2);
          const expected = r.chance(0.5) || naive === correct ? correct : naive;
          return {
            name: `taxOf${net}`,
            call: `calculator.withTax(${net})`,
            expected,
            actual: correct,
            text: `\`withTax(${net})\` is ${net} + ${net} / 5 = ${correct}`,
          };
        }
        const price = r.pick([40, 75, 99, 120, 15]);
        const pct = r.pick([10, 15, 25, 33]);
        const correct = price - Math.floor((price * pct) / 100);
        const naive = Math.round(price * (1 - pct / 100));
        const expected = r.chance(0.5) || naive === correct ? correct : naive;
        return {
          name: `discount${pct}Of${price}`,
          call: `calculator.discounted(${price}, ${pct})`,
          expected,
          actual: correct,
          text: `\`discounted(${price}, ${pct})\` is ${price} - ${price * pct} / 100 = ${correct}`,
        };
      });
      const failing = tests.filter((t) => t.expected !== t.actual).length;
      if (failing === 0 || failing === 4 || new Set(tests.map((t) => t.name)).size < 4)
        return undefined;
      return { tests };
    },
    render: ({ tests }) => ({
      code: `${junitMain('PriceCalculatorTest', '')}

class PriceCalculator {
    int withTax(int net) { return net + net / 5; }
    int discounted(int price, int percent) { return price - price * percent / 100; }
}

class PriceCalculatorTest {
    PriceCalculator calculator = new PriceCalculator();
${tests
  .map(
    (t) => `
    @Test
    void ${t.name}() {
        assertEquals(${t.expected}, ${t.call});
    }`,
  )
  .join('\n')}
}`,
      output: junitOutput(tests.map((t) => ({ name: t.name, passed: t.expected === t.actual }))),
      why: `${tests
        .map(
          (t) =>
            `${t.text}, so \`${t.name}\` ${t.expected === t.actual ? 'passes' : `expecting ${t.expected} fails`}`,
        )
        .map(sentence)
        .join('. ')}.`,
    }),
  }),
  ...generatedOutputs({
    family: 'sb-test-assertj',
    difficulty: 2,
    language: 'java',
    hints: [
      '`containsExactly` checks order, `containsExactlyInAnyOrder` does not, `contains` only needs the given elements to be present, `containsOnly` allows no others.',
    ],
    count: 8,
    exclude: [
      '2 passed, 1 failed\nfailed: keepsAllDistinctTags()',
      '2 passed, 1 failed\nfailed: rejectsBlankNames()',
    ],
    params: (r) => {
      const words = r.sample(['Java', 'spring', 'boot', 'Kotlin', 'sql', 'Docker'], 3);
      const input = r.sample(
        [
          ...words,
          words[0]!.toLowerCase() === words[0] ? words[0]!.toUpperCase() : words[0]!.toLowerCase(),
        ],
        4,
      );
      const assertions = r.sample(
        [
          'containsExactly',
          'containsExactlyInAnyOrder',
          'contains',
          'containsOnly',
          'hasSize',
        ] as const,
        3,
      );
      return { input, assertions, seeds: assertions.map(() => r.int(0, 3)) };
    },
    render: ({ input, assertions, seeds }) => {
      const actual = [...new Set(input.map((w) => w.toLowerCase()))].sort();
      const variant = (seed: number): string[] =>
        seed === 0
          ? actual
          : seed === 1
            ? [...actual].reverse()
            : seed === 2
              ? actual.slice(0, -1)
              : [...actual.slice(1), 'go'];
      const tests = assertions.map((a, i) => {
        const args = variant(seeds[i]!);
        let passed: boolean;
        let call: string;
        if (a === 'hasSize') {
          const n = seeds[i]! % 2 === 0 ? actual.length : input.length;
          passed = n === actual.length;
          call = `hasSize(${n})`;
        } else {
          const set = new Set(actual);
          passed =
            a === 'containsExactly'
              ? args.join() === actual.join()
              : a === 'containsExactlyInAnyOrder'
                ? args.length === actual.length && args.every((x) => set.has(x))
                : a === 'contains'
                  ? args.every((x) => set.has(x))
                  : args.every((x) => set.has(x)) && actual.every((x) => args.includes(x));
          call = `${a}(${args.map((x) => `"${x}"`).join(', ')})`;
        }
        return { name: `check${i + 1}${a.charAt(0).toUpperCase()}${a.slice(1)}`, call, passed };
      });
      return {
        interesting: tests.some((t) => t.passed) && tests.some((t) => !t.passed),
        code: `${junitMain('TagServiceTest', 'import static org.assertj.core.api.Assertions.assertThat;\nimport java.util.List;')}

class TagService {
    List<String> normalize(List<String> tags) {
        return tags.stream().map(String::toLowerCase).distinct().sorted().toList();
    }
}

class TagServiceTest {
    TagService service = new TagService();
    List<String> tags = service.normalize(List.of(${input.map((w) => `"${w}"`).join(', ')}));
${tests
  .map(
    (t) => `
    @Test
    void ${t.name}() {
        assertThat(tags).${t.call};
    }`,
  )
  .join('\n')}
}`,
        output: junitOutput(tests.map((t) => ({ name: t.name, passed: t.passed }))),
        why: `\`normalize\` lowercases, removes duplicates and sorts: ${javaList(actual)}. ${tests
          .map((t) => `\`${t.call}\` ${t.passed ? 'passes' : 'fails'}`)
          .map(sentence)
          .join('. ')}.`,
      };
    },
  }),
  ...generatedOutputs({
    family: 'sb-test-lifecycle',
    difficulty: 3,
    language: 'java',
    hints: [
      'JUnit creates a new test class instance for every test method, so instance fields start fresh; static fields are shared unless `@BeforeEach` resets them.',
    ],
    count: 8,
    exclude: ['1 passed, 1 failed', '2 passed, 0 failed'],
    params: (r) => {
      const n = r.int(2, 4);
      const names = r.sample(
        ['addsPens', 'addsCups', 'addsInk', 'addsPads', 'addsMugs', 'addsTape'],
        n,
      );
      const tests = names.map((name) => ({
        name,
        add: r.int(1, 3),
        expectInstanceTotal: r.chance(0.3),
        expectSharedTotal: r.chance(0.6),
      }));
      return { tests, reset: r.chance(0.35) };
    },
    render: ({ tests, reset }) => {
      let shared = 0;
      const rows = tests.map((t) => {
        shared = reset ? t.add : shared + t.add;
        const e1 = t.expectInstanceTotal ? shared : t.add;
        const e2 = t.expectSharedTotal ? shared : t.add;
        return { name: t.name, add: t.add, e1, e2, passed: e1 === t.add && e2 === shared, shared };
      });
      return {
        interesting: rows.some((x) => x.passed) && rows.some((x) => !x.passed),
        code: `${junitMain('CartTest', 'import java.util.*;')}

@TestMethodOrder(MethodOrderer.OrderAnnotation.class)
class CartTest {
    List<String> cart = new ArrayList<>();
    static List<String> sharedCart = new ArrayList<>();
${reset ? '\n    @BeforeEach\n    void clearShared() { sharedCart.clear(); }\n' : ''}${rows
          .map(
            (x, i) => `
    @Test @Order(${i + 1})
    void ${x.name}() {
        for (int i = 0; i < ${x.add}; i++) { cart.add("item"); sharedCart.add("item"); }
        assertEquals(${x.e1}, cart.size());
        assertEquals(${x.e2}, sharedCart.size());
    }`,
          )
          .join('\n')}
}`,
        output: junitOutput(rows.map((x) => ({ name: x.name, passed: x.passed }))),
        why: `Each test gets a new instance, so \`cart\` only holds that test's items. \`sharedCart\` is static${reset ? ", but `@BeforeEach` clears it, so it also only holds the current test's items" : ' and keeps growing across tests, run here in `@Order`'}. ${rows
          .map(
            (x) =>
              `\`${x.name}\` sees ${x.add} and ${x.shared}, so it ${x.passed ? 'passes' : 'fails'}`,
          )
          .join('; ')}.`,
      };
    },
  }),
];

// ================================================================ operations

const LEVELS = ['TRACE', 'DEBUG', 'INFO', 'WARN', 'ERROR'] as const;
type Level = (typeof LEVELS)[number];
const LOGGERS = [
  { name: 'com.shop.orders.OrderService', short: 'OrderService', msg: 'order 7 validated' },
  { name: 'com.shop.orders.web.OrderController', short: 'OrderController', msg: 'GET /orders' },
  {
    name: 'com.shop.payments.PaymentService',
    short: 'PaymentService',
    msg: 'payment 7 authorized',
  },
  { name: 'com.shop.cache.ProductCache', short: 'ProductCache', msg: 'cache miss' },
  { name: 'org.acme.mail.MailClient', short: 'MailClient', msg: 'mail queued' },
] as const;
const PACKAGES = [
  'com.shop',
  'com.shop.orders',
  'com.shop.orders.web',
  'com.shop.payments',
  'com.shop.cache',
];

/** The level configured for the nearest enclosing package, or root. */
const effectiveLevel = (
  logger: string,
  root: Level,
  config: readonly { pkg: string; level: Level }[],
): Level => {
  const match = config
    .filter((c) => logger === c.pkg || logger.startsWith(`${c.pkg}.`))
    .sort((a, b) => b.pkg.length - a.pkg.length)[0];
  return match?.level ?? root;
};
const enabled = (msg: Level, threshold: Level) => LEVELS.indexOf(msg) >= LEVELS.indexOf(threshold);

export const operationsGenerated: readonly QuestionSource[] = [
  ...generatedOutputs({
    family: 'sb-ops-logging-levels',
    difficulty: 2,
    language: 'java',
    hints: [
      'A logger uses the level of its most specific configured package, falling back to `root`; it prints messages at that level or above.',
    ],
    count: 9,
    exclude: [
      'DEBUG OrderService - order 7 validated\nWARN PaymentService - payment 8 retried',
      'INFO OrderController - GET /orders',
    ],
    params: (r) => {
      const root = r.pick(['INFO', 'WARN', 'ERROR'] as const);
      const pkgs = r.sample(PACKAGES, 2);
      const config = pkgs.map((pkg) => ({ pkg, level: r.pick(LEVELS) }));
      const calls = r
        .sample(LOGGERS, 4)
        .map((l) => ({ ...l, level: r.pick(['DEBUG', 'INFO', 'WARN', 'ERROR'] as const) }));
      return { root, config, calls };
    },
    render: ({ root, config, calls }) => {
      const rows = calls.map((c) => {
        const eff = effectiveLevel(c.name, root, config);
        return { ...c, eff, on: enabled(c.level, eff) };
      });
      const method = (l: Level) => l.toLowerCase();
      return {
        interesting: rows.some((x) => x.on) && rows.some((x) => !x.on),
        code: `${BOOT_IMPORTS}
import org.slf4j.*;

public class Main {
    public static void main(String[] args) {
        new SpringApplicationBuilder(App.class)
            .web(WebApplicationType.NONE)
            .properties("logging.level.root=${root}", ${config.map((c) => `"logging.level.${c.pkg}=${c.level}"`).join(', ')})
            .run();
${rows.map((x) => `        LoggerFactory.getLogger("${x.name}").${method(x.level)}("${x.msg}");`).join('\n')}
    }
}

@SpringBootConfiguration
class App {}`,
        output: rows
          .filter((x) => x.on)
          .map((x) => `${x.level} ${x.short} - ${x.msg}`)
          .join('\n'),
        why: `${rows
          .map(
            (x) =>
              `\`${x.short}\` uses ${x.eff === root && !config.some((c) => x.name.startsWith(`${c.pkg}.`)) ? 'the root level' : 'its package level'} ${x.eff}, so its ${x.level} message is ${x.on ? 'printed' : 'dropped'}`,
          )
          .map(sentence)
          .join('. ')}.`,
      };
    },
  }),
  ...generatedOutputs({
    family: 'sb-ops-log-placeholders',
    difficulty: 2,
    language: 'java',
    hints: [
      'Each `{}` takes the next argument; a `{}` without an argument stays as it is, and extra arguments are ignored.',
    ],
    count: 8,
    exclude: [
      'INFO Checkout - order 7 paid 4999 cents\nINFO Checkout - order 7 shipped to {}\nINFO Checkout - order 7 done',
      'building dump\ndone',
    ],
    params: (r) => {
      const templates = [
        { text: 'order {} paid {} cents', holes: 2 },
        { text: 'order {} shipped to {}', holes: 2 },
        { text: 'cart {} has {} items worth {}', holes: 3 },
        { text: 'user {} logged in', holes: 1 },
        { text: 'retry {} of {}', holes: 2 },
      ];
      const pool = [7, 42, 'ann', 'Oslo', 3, 4999, 'eu'] as const;
      const calls = r.sample(templates, 3).map((t) => ({
        ...t,
        args: r.sample(pool, Math.max(1, t.holes + r.int(-1, 1))),
        debug: r.chance(0.2),
      }));
      return { calls };
    },
    render: ({ calls }) => {
      const fmt = (t: string, args: readonly (string | number)[]) => {
        let i = 0;
        return t.replace(/\{\}/g, (m) => (i < args.length ? String(args[i++]) : m));
      };
      const lit = (a: string | number) => (typeof a === 'number' ? String(a) : `"${a}"`);
      const printed = calls.filter((c) => !c.debug);
      const notes = calls.map((c) =>
        c.debug
          ? `the \`debug\` call is below the INFO level and prints nothing`
          : c.args.length < c.holes
            ? `"${c.text}" has ${c.holes} placeholders but ${c.args.length} argument${c.args.length > 1 ? 's' : ''}, so the last \`{}\` stays`
            : c.args.length > c.holes
              ? `"${c.text}" ignores the extra argument`
              : `"${c.text}" fills every placeholder`,
      );
      return {
        interesting: calls.some((c) => c.args.length !== c.holes) && printed.length > 0,
        code: `${BOOT_IMPORTS}
import org.slf4j.*;

public class Main {
    public static void main(String[] args) {
        new SpringApplicationBuilder(App.class)
            .web(WebApplicationType.NONE)
            .properties("logging.level.root=INFO")
            .run();
        Logger log = LoggerFactory.getLogger("com.shop.Checkout");
${calls.map((c) => `        log.${c.debug ? 'debug' : 'info'}("${c.text}", ${c.args.map(lit).join(', ')});`).join('\n')}
    }
}

@SpringBootConfiguration
class App {}`,
        output: printed.map((c) => `INFO Checkout - ${fmt(c.text, c.args)}`).join('\n'),
        why: `${notes.map(sentence).join('. ')}.`,
      };
    },
  }),
  ...generatedOutputs({
    family: 'sb-ops-custom-health',
    difficulty: 4,
    language: 'java',
    hints: ['Follow the thresholds in `health()`; the details print in the order they were added.'],
    count: 8,
    exclude: [
      'UP {pending=40}\nDOWN {pending=2500}',
      'UP {}\nDOWN {error=java.lang.IllegalStateException: connection refused}',
    ],
    params: (r) => {
      const warn = r.pick([100, 200, 500]);
      const down = warn * r.pick([4, 5, 10]);
      const values = r.sample([0, 40, warn, warn + 1, down, down + 1, 3 * warn, 50_000], 3);
      return { warn, down, values };
    },
    render: ({ warn, down, values }) => {
      const status = (v: number) => (v > down ? 'DOWN' : v > warn ? 'DEGRADED' : 'UP');
      return {
        interesting: new Set(values.map(status)).size > 1,
        code: `import org.springframework.boot.health.contributor.*;

public class Main {
    public static void main(String[] args) {
${values.map((v) => `        System.out.println(new QueueBacklogHealth(() -> ${v}).health());`).join('\n')}
    }
}

interface QueueClient { int pendingMessages(); }

class QueueBacklogHealth implements HealthIndicator {
    private final QueueClient queue;
    QueueBacklogHealth(QueueClient queue) { this.queue = queue; }

    @Override
    public Health health() {
        int pending = queue.pendingMessages();
        Health.Builder builder = pending > ${down} ? Health.down()
            : pending > ${warn} ? Health.status("DEGRADED")
            : Health.up();
        return builder.withDetail("pending", pending).withDetail("limit", ${down}).build();
    }
}`,
        output: values.map((v) => `${status(v)} {pending=${v}, limit=${down}}`).join('\n'),
        why: `${values
          .map(
            (v) =>
              `${v} is ${v > down ? `above ${down}: DOWN` : v > warn ? `above ${warn} but not above ${down}: DEGRADED` : `not above ${warn}: UP`}`,
          )
          .map(sentence)
          .join(
            '. ',
          )}. The comparisons are strict (\`>\`), so a value equal to a threshold stays in the lower band.`,
      };
    },
  }),
];

// ================================================================ architecture

const LISTENERS = [
  { cls: 'LoyaltyPoints', msg: 'points' },
  { cls: 'InvoiceMailer', msg: 'invoice' },
  { cls: 'StockReservation', msg: 'stock' },
  { cls: 'AnalyticsTracker', msg: 'analytics' },
] as const;

const PARCEL_CODES = [
  { code: 'DLVRD', status: 'DELIVERED' },
  { code: 'INTRNST', status: 'IN_TRANSIT' },
  { code: 'RTRND', status: 'RETURNED' },
  { code: 'XX9', status: 'UNKNOWN' },
  { code: 'dlvrd', status: 'UNKNOWN' },
] as const;

/** `new BigDecimal(cents).movePointLeft(2).toString()` for a non-negative whole number. */
const moveLeft2 = (cents: string): string => {
  const n = cents.replace(/^0+(?=\d)/, '');
  const padded = n.padStart(3, '0');
  return `${padded.slice(0, -2)}.${padded.slice(-2)}`;
};

export const architectureGenerated: readonly QuestionSource[] = [
  ...generatedOutputs({
    family: 'sb-arch-events',
    difficulty: 2,
    language: 'java',
    hints: [
      '`publishEvent` calls every `@EventListener` synchronously, sorted by `@Order`, before it returns; an exception in a listener stops the rest and reaches the publisher.',
    ],
    count: 7,
    exclude: [
      'order 7 saved\npoints for 7\ninvoice for 7\nplace() returns',
      'order 7 saved\ncaller got: mail server down',
    ],
    params: (r) => {
      const listeners = r.sample(LISTENERS, 3);
      const orders = r.sample([1, 2, 3, 5, 10], 3);
      const failing = r.chance(0.45) ? r.int(0, 2) : -1;
      return {
        listeners: listeners.map((l, i) => ({ ...l, order: orders[i]!, fails: i === failing })),
        id: r.int(2, 99),
      };
    },
    render: ({ listeners, id }) => {
      const sorted = [...listeners].sort((a, b) => a.order - b.order);
      const out = [`order ${id} saved`];
      let failed: (typeof listeners)[number] | undefined;
      for (const l of sorted) {
        if (l.fails) {
          failed = l;
          break;
        }
        out.push(`${l.msg} for ${id}`);
      }
      out.push(failed ? `caller got: ${failed.msg} failed` : 'place() returns');
      return {
        interesting: sorted.some((l, i) => l !== listeners[i]),
        code: `import org.springframework.context.ApplicationEventPublisher;
import org.springframework.context.annotation.*;
import org.springframework.context.event.EventListener;
import org.springframework.core.annotation.Order;

public class Main {
    public static void main(String[] args) {
        var ctx = new AnnotationConfigApplicationContext(OrderService.class, ${listeners.map((l) => `${l.cls}.class`).join(', ')});
        try {
            ctx.getBean(OrderService.class).place(${id});
        } catch (IllegalStateException e) {
            System.out.println("caller got: " + e.getMessage());
        }
    }
}

record OrderPlaced(long orderId) {}

class OrderService {
    private final ApplicationEventPublisher events;
    OrderService(ApplicationEventPublisher events) { this.events = events; }

    void place(long id) {
        System.out.println("order " + id + " saved");
        events.publishEvent(new OrderPlaced(id));
        System.out.println("place() returns");
    }
}
${listeners
  .map(
    (l) => `
class ${l.cls} {
    @EventListener
    @Order(${l.order})
    void on(OrderPlaced event) { ${l.fails ? `throw new IllegalStateException("${l.msg} failed");` : `System.out.println("${l.msg} for " + event.orderId());`} }
}`,
  )
  .join('\n')}`,
        output: out.join('\n'),
        why: `The listeners run inside \`publishEvent\`, on the same thread, in \`@Order\` order: ${list(sorted.map((l) => `\`${l.cls}\` (${l.order})`))}. ${
          failed
            ? `\`${failed.cls}\` throws, so the listeners after it never run and the exception leaves \`place()\` before "place() returns".`
            : 'Only when all of them are done does `place()` continue.'
        }`,
      };
    },
  }),
  ...generatedOutputs({
    family: 'sb-arch-idempotent-consumer',
    difficulty: 4,
    language: 'java',
    hints: [
      'A broker may deliver a message more than once; only a consumer that remembers processed message ids charges once.',
    ],
    count: 7,
    exclude: ['charged 120', 'charged 70, skipped 1'],
    params: (r) => {
      const msgs = Array.from({ length: 3 }, (_, i) => ({
        id: `msg-${i + 1}`,
        order: `order-${r.int(1, 99)}`,
        amount: r.pick([15, 20, 35, 50, 80]),
      }));
      const delivered = [...msgs, ...r.sample(msgs, r.int(1, 2))];
      return { delivered: r.sample(delivered, delivered.length), dedupe: r.chance(0.55) };
    },
    render: ({ delivered, dedupe }) => {
      const seen = new Set<string>();
      let charged = 0;
      let skipped = 0;
      for (const m of delivered) {
        if (dedupe && seen.has(m.id)) {
          skipped++;
          continue;
        }
        seen.add(m.id);
        charged += m.amount;
      }
      return {
        code: `import java.util.*;

public class Main {
    public static void main(String[] args) {
        var consumer = new PaymentConsumer();
        List<PaymentRequested> delivered = List.of(
${delivered.map((m) => `            new PaymentRequested("${m.id}", "${m.order}", ${m.amount})`).join(',\n')});
        delivered.forEach(consumer::handle);
        System.out.println(${dedupe ? '"charged " + consumer.charged() + ", skipped " + consumer.skipped()' : '"charged " + consumer.charged()'});
    }
}

record PaymentRequested(String messageId, String orderId, int amount) {}

class PaymentConsumer {
${
  dedupe
    ? `    // In production: a table with a unique key, written in the same transaction as the charge.
    private final Set<String> processed = new HashSet<>();
    private int charged;
    private int skipped;

    void handle(PaymentRequested message) {
        if (!processed.add(message.messageId())) {
            skipped++;
            return;
        }
        charged += message.amount();
    }

    int charged() { return charged; }
    int skipped() { return skipped; }`
    : `    private int charged;

    void handle(PaymentRequested message) {
        charged += message.amount();
    }

    int charged() { return charged; }`
}
}`,
        output: dedupe ? `charged ${charged}, skipped ${skipped}` : `charged ${charged}`,
        why: dedupe
          ? `The consumer records each message id; the ${skipped} redelivered message${skipped > 1 ? 's are' : ' is'} skipped, so each payment is charged once: ${charged}.`
          : `The consumer charges every delivery, including the ${delivered.length - new Set(delivered.map((m) => m.id)).size} redelivered message${delivered.length - new Set(delivered.map((m) => m.id)).size > 1 ? 's' : ''}: ${delivered.map((m) => m.amount).join(' + ')} = ${charged}.`,
      };
    },
  }),
  ...generatedOutputs({
    family: 'sb-arch-anti-corruption',
    difficulty: 3,
    language: 'java',
    hints: [
      'The adapter translates every external code and amount into the domain model; anything it does not know becomes `UNKNOWN`.',
    ],
    count: 7,
    exclude: [
      'Shipment[trackingId=P-1, status=DELIVERED, fee=19.99]\nShipment[trackingId=P-2, status=IN_TRANSIT, fee=4.50]\nShipment[trackingId=P-3, status=UNKNOWN, fee=1.00]',
    ],
    params: (r) => ({
      parcels: r.sample(PARCEL_CODES, 3).map((p, i) => ({
        ...p,
        id: `P-${i + 1}`,
        cents: r.pick(['5', '20', '450', '1999', '100', '75', '1200']),
      })),
    }),
    render: ({ parcels }) => ({
      interesting: parcels.some((p) => p.status === 'UNKNOWN'),
      code: `import java.util.*;

public class Main {
    public static void main(String[] args) {
        // What the external carrier API returns:
        var external = List.of(
${parcels.map((p) => `            new CarrierParcel("${p.id}", "${p.code}", "${p.cents}")`).join(',\n')});
        var adapter = new CarrierAdapter();
        external.forEach(p -> System.out.println(adapter.toShipment(p)));
    }
}

// External model: cryptic codes, amounts as strings in cents.
record CarrierParcel(String id, String statusCode, String feeCents) {}

// Domain model, owned by the application.
enum ShipmentStatus { IN_TRANSIT, DELIVERED, RETURNED, UNKNOWN }
record Shipment(String trackingId, ShipmentStatus status, java.math.BigDecimal fee) {}

class CarrierAdapter {
    Shipment toShipment(CarrierParcel parcel) {
        ShipmentStatus status = switch (parcel.statusCode()) {
            case "DLVRD" -> ShipmentStatus.DELIVERED;
            case "INTRNST" -> ShipmentStatus.IN_TRANSIT;
            case "RTRND" -> ShipmentStatus.RETURNED;
            default -> ShipmentStatus.UNKNOWN;
        };
        var fee = new java.math.BigDecimal(parcel.feeCents()).movePointLeft(2);
        return new Shipment(parcel.id(), status, fee);
    }
}`,
      output: parcels
        .map((p) => `Shipment[trackingId=${p.id}, status=${p.status}, fee=${moveLeft2(p.cents)}]`)
        .join('\n'),
      why: `${parcels
        .map(
          (p) =>
            `\`${p.code}\` becomes ${p.status}${p.code === 'dlvrd' ? ' (the `switch` compares case-sensitively)' : ''}, and "${p.cents}" cents become ${moveLeft2(p.cents)}`,
        )
        .map(sentence)
        .join(
          '. ',
        )}. \`movePointLeft(2)\` keeps two decimal places, so the fee always prints with two digits after the point.`,
    }),
  }),
  ...generatedOutputs({
    family: 'sb-arch-transactional-events',
    difficulty: 5,
    language: 'java',
    hints: [
      'A `@TransactionalEventListener` runs after the transaction commits, and never if it rolls back; a plain `@EventListener` runs immediately inside `publishEvent`.',
    ],
    count: 7,
    exclude: [
      'published 1\nmail for order 1\npublished 2\norder 2 failed: stock check failed',
      'audit ann\nregistered ann',
    ],
    params: (r) => ({
      fails: Array.from({ length: 3 }, () => r.chance(0.4)),
      audit: r.chance(0.6),
      start: r.int(1, 7),
    }),
    render: ({ fails, audit, start }) => {
      const out: string[] = [];
      fails.forEach((f, i) => {
        const id = start + i;
        if (audit) out.push(`audit ${id}`);
        out.push(`published ${id}`);
        if (f) out.push(`order ${id} failed: stock check failed`);
        else out.push(`mail for order ${id}`);
      });
      const ids = fails.map((_, i) => start + i);
      return {
        interesting: fails.some((f) => f) && fails.some((f) => !f),
        code: `import org.springframework.context.ApplicationEventPublisher;
import org.springframework.context.event.EventListener;
${TX_IMPORTS}
import org.springframework.transaction.event.TransactionalEventListener;

public class Main {
    public static void main(String[] args) {
        var ctx = new AnnotationConfigApplicationContext(Db.class, OrderService.class, ConfirmationMailer.class${audit ? ', AuditLog.class' : ''});
        OrderService orders = ctx.getBean(OrderService.class);
${fails
  .map(
    (f, i) => `        try {
            orders.place(${ids[i]}, ${f});
        } catch (IllegalStateException e) {
            System.out.println("order ${ids[i]} failed: " + e.getMessage());
        }`,
  )
  .join('\n')}
    }
}

record OrderPlaced(long orderId) {}

class OrderService {
    private final JdbcClient jdbc;
    private final ApplicationEventPublisher events;
    OrderService(JdbcClient jdbc, ApplicationEventPublisher events) { this.jdbc = jdbc; this.events = events; }

    @Transactional
    void place(long id, boolean failAfterPublish) {
        jdbc.sql("insert into orders values (?)").param(id).update();
        events.publishEvent(new OrderPlaced(id));
        System.out.println("published " + id);
        if (failAfterPublish) throw new IllegalStateException("stock check failed");
    }
}

class ConfirmationMailer {
    @TransactionalEventListener
    void on(OrderPlaced event) { System.out.println("mail for order " + event.orderId()); }
}
${audit ? '\nclass AuditLog {\n    @EventListener\n    void on(OrderPlaced event) { System.out.println("audit " + event.orderId()); }\n}\n' : ''}
@Configuration
@EnableTransactionManagement
class Db {
    @Bean
    DataSource dataSource() {
        return new EmbeddedDatabaseBuilder().setType(EmbeddedDatabaseType.H2).build();
    }

    @Bean
    DataSourceTransactionManager transactionManager(DataSource dataSource) {
        return new DataSourceTransactionManager(dataSource);
    }

    @Bean
    JdbcClient jdbc(DataSource dataSource) {
        JdbcClient jdbc = JdbcClient.create(dataSource);
        jdbc.sql("create table orders (id bigint primary key)").update();
        return jdbc;
    }
}`,
        output: out.join('\n'),
        why: `${audit ? '`AuditLog` is a plain `@EventListener`: it runs inside `publishEvent`, before "published", even for orders that fail later. ' : ''}\`ConfirmationMailer\` waits for the commit: orders ${list(ids.filter((_, i) => !fails[i]).map(String))} commit, so their mail follows "published"; ${list(ids.filter((_, i) => fails[i]).map(String))} roll${fails.filter((f) => f).length > 1 ? '' : 's'} back, so ${fails.filter((f) => f).length > 1 ? 'they get' : 'it gets'} no mail.`,
      };
    },
  }),
];
