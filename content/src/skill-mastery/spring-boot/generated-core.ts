import type { QuestionSource } from '@pracstack/content-model';
import { generatedOutputs } from '../generated';
import { BOOT_IMPORTS, javaList, list, sentence, tagged } from './generated-shared';

/**
 * Generated versions of the Spring Boot output questions about the container,
 * startup, dependency injection and configuration (see ../generated.ts). Each
 * `render` follows Spring's rules (eager singletons in registration order,
 * prototypes per lookup, `@Order` sorting, property precedence, relaxed
 * binding and unit parsing); the build runs every program with the real
 * Spring Boot and fails if it prints anything else.
 */

/** Spring's default bean name for a class: `Introspector.decapitalize` of the simple name. */
const beanName = (cls: string): string =>
  cls.length > 1 && cls[0] === cls[0]!.toUpperCase() && cls[1] === cls[1]!.toUpperCase()
    ? cls
    : cls.charAt(0).toLowerCase() + cls.slice(1);

// ================================================================ beans and the context

const COUNTERS = [
  { cls: 'VisitCounter', verb: 'visit' },
  { cls: 'ClickCounter', verb: 'click' },
  { cls: 'LoginCounter', verb: 'login' },
  { cls: 'RetryCounter', verb: 'retry' },
] as const;

const STARTUP_BEANS = [
  { cls: 'CacheWarmer', msg: 'warming cache' },
  { cls: 'ReportEngine', msg: 'loading templates' },
  { cls: 'MailClient', msg: 'connecting to SMTP' },
  { cls: 'PriceFeed', msg: 'subscribing to prices' },
  { cls: 'SearchIndex', msg: 'building index' },
  { cls: 'GeoLookup', msg: 'reading country data' },
] as const;

const RESOURCE_BEANS = ['ConnectionPool', 'TempFile', 'FileWatcher', 'HttpSession', 'Scheduler'];

const NAMED_CLASSES = [
  'OrderService',
  'URLShortener',
  'PaymentGateway',
  'XMLParser',
  'ApiClient',
  'IOHelper',
  'SmsSender',
  'CSVExporter',
  'Cart',
  'JWTDecoder',
] as const;

export const beansContextGenerated: readonly QuestionSource[] = [
  ...generatedOutputs({
    family: 'sb-ctx-singleton',
    difficulty: 1,
    language: 'java',
    hints: [
      'A bean is a singleton unless it declares another scope: every lookup returns the same object.',
    ],
    count: 7,
    exclude: ['true\n2', 'false\n1 1', '2\nfalse'],
    params: (r) => {
      const c = r.pick(COUNTERS);
      const a = r.int(1, 3);
      const b = r.int(1, 3);
      // The order of the calls, a few with `a`, then a few with `b`, mixed.
      const calls = r.sample([...Array<string>(a).fill('a'), ...Array<string>(b).fill('b')], a + b);
      return { c, a, b, calls, prototype: r.chance(0.5) };
    },
    render: ({ c, a, b, calls, prototype }) => {
      const total = a + b;
      return {
        code: `import org.springframework.context.annotation.*;

public class Main {
    public static void main(String[] args) {
        var ctx = new AnnotationConfigApplicationContext(AppConfig.class);
        ${c.cls} a = ctx.getBean(${c.cls}.class);
        ${c.cls} b = ctx.getBean(${c.cls}.class);
${calls.map((x) => `        ${x}.${c.verb}();`).join('\n')}
        ${c.cls} c = ctx.getBean(${c.cls}.class);
        System.out.println(a == b);
        System.out.println(a.count() + " " + b.count() + " " + c.count());
    }
}

@Configuration
class AppConfig {
    @Bean${prototype ? '\n    @Scope("prototype")' : ''}
    ${c.cls} counter() {
        return new ${c.cls}();
    }
}

class ${c.cls} {
    private int count;
    void ${c.verb}() { count++; }
    int count() { return count; }
}`,
        output: prototype ? `false\n${a} ${b} 0` : `true\n${total} ${total} ${total}`,
        why: prototype
          ? `With \`@Scope("prototype")\` every \`getBean\` creates a new \`${c.cls}\`: \`a\` and \`b\` are different objects, so \`a == b\` is \`false\`, \`a\` counted its own ${a} call${a > 1 ? 's' : ''} and \`b\` its ${b}, and \`c\`, created after the calls, is still at 0.`
          : `The bean is a singleton: \`a\`, \`b\` and \`c\` are the same object, so \`a == b\` is \`true\` and all ${a + b} calls (${a} through \`a\`, ${b} through \`b\`) went to one counter, which all three references show: ${total}.`,
      };
    },
  }),
  ...generatedOutputs({
    family: 'sb-ctx-lifecycle',
    difficulty: 2,
    language: 'java',
    hints: [
      'The context creates singletons while it starts; a `@Lazy` bean waits for its first lookup.',
    ],
    count: 7,
    exclude: [
      'starting\nwarming cache\nstarted\nlooked up',
      'starting\nstarted\nloading templates\nlooked up',
    ],
    params: (r) => {
      const beans = r.sample(STARTUP_BEANS, 3).map((b) => ({ ...b, lazy: r.chance(0.5) }));
      if (!beans.some((b) => b.lazy) || beans.every((b) => b.lazy)) return undefined;
      const lookups = Array.from({ length: r.int(2, 3) }, () => r.pick(beans));
      if (!lookups.some((b) => b.lazy)) return undefined;
      return { beans, lookups };
    },
    render: ({ beans, lookups }) => {
      const out = ['starting'];
      const created = new Set<string>();
      for (const b of beans)
        if (!b.lazy) {
          out.push(b.msg);
          created.add(b.cls);
        }
      out.push('started');
      const firsts: string[] = [];
      for (const b of lookups) {
        if (!created.has(b.cls)) {
          out.push(b.msg);
          created.add(b.cls);
          firsts.push(`\`${b.cls}\``);
        }
        out.push(`got ${b.cls}`);
      }
      const eager = beans.filter((b) => !b.lazy).map((b) => `\`${b.cls}\``);
      return {
        code: `import org.springframework.context.annotation.*;

public class Main {
    public static void main(String[] args) {
        System.out.println("starting");
        var ctx = new AnnotationConfigApplicationContext(${beans.map((b) => `${b.cls}.class`).join(', ')});
        System.out.println("started");
${lookups.map((b) => `        ctx.getBean(${b.cls}.class);\n        System.out.println("got ${b.cls}");`).join('\n')}
    }
}
${beans
  .map(
    (b) => `
${b.lazy ? '@Lazy\n' : ''}class ${b.cls} {
    ${b.cls}() { System.out.println("${b.msg}"); }
}`,
  )
  .join('\n')}`,
        output: out.join('\n'),
        why: `Creating the context instantiates the eager singleton${eager.length > 1 ? 's' : ''} ${list(eager)}, so ${eager.length > 1 ? 'their constructors print' : 'its constructor prints'} before "started". The \`@Lazy\` bean${firsts.length > 1 ? 's' : ''} ${list(firsts)} ${firsts.length > 1 ? 'are' : 'is'} created only at ${firsts.length > 1 ? 'their' : 'its'} first lookup. A singleton is created at most once, so every other lookup prints just its "got" line.`,
      };
    },
  }),
  ...tagged(
    'destroy',
    generatedOutputs({
      family: 'sb-ctx-lifecycle',
      difficulty: 3,
      language: 'java',
      hints: [
        'Singletons are initialized at startup and destroyed, in reverse order, on `close()`. Spring does not destroy prototypes.',
      ],
      count: 7,
      exclude: [
        'constructor\nopen connections\nrunning\nclose connections',
        'create\ncreate\nclosed',
      ],
      params: (r) => {
        const names = r.sample(RESOURCE_BEANS, 3);
        const beans = names.map((cls) => ({ cls, prototype: r.chance(0.4) }));
        const singletons = beans.filter((b) => !b.prototype);
        if (singletons.length < 2) return undefined;
        const lookups = Array.from({ length: r.int(2, 3) }, () => r.pick(beans));
        if (!lookups.some((b) => b.prototype) && beans.some((b) => b.prototype)) return undefined;
        return { beans, lookups };
      },
      render: ({ beans, lookups }) => {
        const out: string[] = [];
        const singletons = beans.filter((b) => !b.prototype);
        for (const b of singletons) out.push(`init ${b.cls}`);
        for (const b of lookups) if (b.prototype) out.push(`init ${b.cls}`);
        out.push('closing');
        for (const b of [...singletons].reverse()) out.push(`destroy ${b.cls}`);
        const protos = beans.filter((b) => b.prototype);
        const protoLookups = lookups.filter((b) => b.prototype).length;
        return {
          code: `import org.springframework.context.annotation.*;
import jakarta.annotation.*;

public class Main {
    public static void main(String[] args) {
        var ctx = new AnnotationConfigApplicationContext(${beans.map((b) => `${b.cls}.class`).join(', ')});
${lookups.map((b) => `        ctx.getBean(${b.cls}.class);`).join('\n')}
        System.out.println("closing");
        ctx.close();
    }
}
${beans
  .map(
    (b) => `
${b.prototype ? '@Scope("prototype")\n' : ''}class ${b.cls} {
    @PostConstruct
    void init() { System.out.println("init ${b.cls}"); }

    @PreDestroy
    void destroy() { System.out.println("destroy ${b.cls}"); }
}`,
  )
  .join('\n')}`,
          output: out.join('\n'),
          why: `At startup the context creates and initializes the singleton${singletons.length > 1 ? 's' : ''} in registration order (${list(singletons.map((b) => `\`${b.cls}\``))}); their later lookups return the same objects and print nothing. ${
            protos.length
              ? `${list(protos.map((b) => `\`${b.cls}\``))} ${protos.length > 1 ? 'are prototypes' : 'is a prototype'}: ${protoLookups ? `${protoLookups > 1 ? `each of its ${protoLookups} lookups` : 'its one lookup'} creates and initializes a new instance, ` : 'it is never looked up, so it is never created, '}and Spring never calls \`@PreDestroy\` on prototypes. `
              : ''
          }\`close()\` destroys the singletons in reverse order of creation.`,
        };
      },
    }),
  ),
  ...generatedOutputs({
    family: 'sb-ctx-bean-names',
    difficulty: 2,
    language: 'java',
    hints: [
      'A registered class gets its simple name with the first letter lowercased, unless the first two letters are both uppercase.',
    ],
    count: 7,
    exclude: ['false\ntrue\ntrue', 'true false\nfalse true', 'true\nfalse\nstripe'],
    params: (r) => {
      const classes = r.sample(NAMED_CLASSES, 3);
      if (!classes.some((c) => beanName(c) === c)) return undefined;
      const queries = classes.map((c) => {
        const candidates = [
          ...new Set([beanName(c), c, c.charAt(0).toLowerCase() + c.slice(1), c.toLowerCase()]),
        ];
        return { cls: c, name: r.pick(candidates) };
      });
      return { classes, queries };
    },
    render: ({ classes, queries }) => {
      const results = queries.map((q) => ({ ...q, found: q.name === beanName(q.cls) }));
      return {
        // The more interesting versions query at least one name that does not exist.
        interesting: results.some((q) => !q.found) && results.some((q) => q.found),
        code: `import org.springframework.context.annotation.*;

public class Main {
    public static void main(String[] args) {
        var ctx = new AnnotationConfigApplicationContext(${classes.map((c) => `${c}.class`).join(', ')});
${queries.map((q) => `        System.out.println("${q.name}: " + ctx.containsBean("${q.name}"));`).join('\n')}
    }
}

${classes.map((c) => `class ${c} {}`).join('\n')}`,
        output: results.map((q) => `${q.name}: ${q.found}`).join('\n'),
        why: `The default bean names are ${list(classes.map((c) => `\`${beanName(c)}\``))}: the first letter is lowercased, except when the first two letters are uppercase (${list(classes.filter((c) => beanName(c) === c).map((c) => `\`${c}\``))} keep${classes.filter((c) => beanName(c) === c).length > 1 ? '' : 's'} ${classes.filter((c) => beanName(c) === c).length > 1 ? 'their' : 'its'} name). Bean names are case-sensitive, so only the exact names are found.`,
      };
    },
  }),
];

// ================================================================ startup

const RUNNERS = [
  { cls: 'SeedData', msg: 'seeding' },
  { cls: 'WarmCache', msg: 'warming' },
  { cls: 'CheckLicense', msg: 'checking license' },
  { cls: 'ImportRates', msg: 'importing rates' },
  { cls: 'PrintBanner', msg: 'printing banner' },
  { cls: 'MigrateSchema', msg: 'migrating schema' },
] as const;

const ARG_POOL = [
  '--tag=sale',
  '--tag=new',
  '--tag=red,blue',
  '--tag',
  '--dry-run',
  '--mode=full',
  '--mode=quick',
  'customers.csv',
  'orders.csv',
  '-v',
] as const;

/** Spring's command line parsing: `--name=value`, `--name`, everything else is a non-option. */
function parseArgs(args: readonly string[]) {
  const options = new Map<string, string[]>();
  const nonOptions: string[] = [];
  for (const a of args) {
    if (a.startsWith('--')) {
      const body = a.slice(2);
      const eq = body.indexOf('=');
      const name = eq < 0 ? body : body.slice(0, eq);
      const values = options.get(name) ?? [];
      if (eq >= 0) values.push(body.slice(eq + 1));
      options.set(name, values);
    } else nonOptions.push(a);
  }
  return { options, nonOptions };
}

interface PropertyCondition {
  readonly bean: string;
  readonly property: string;
  readonly having?: string;
  readonly matchIfMissing?: boolean;
}

const CONDITIONS: readonly PropertyCondition[] = [
  { bean: 'auditLog', property: 'shop.audit.enabled', having: 'true' },
  { bean: 'metrics', property: 'shop.metrics.enabled', having: 'true', matchIfMissing: true },
  { bean: 'cache', property: 'shop.cache.enabled' },
  { bean: 'redisStore', property: 'shop.store', having: 'redis' },
  { bean: 'mailer', property: 'shop.mail.enabled', having: 'false' },
  { bean: 'tracing', property: 'shop.tracing.enabled', matchIfMissing: true },
];

const PROPERTY_VALUES = ['true', 'TRUE', 'false', 'yes', 'redis', 'Redis', 'on'] as const;

/** `@ConditionalOnProperty`: missing -> matchIfMissing; havingValue -> equalsIgnoreCase; else not "false". */
const conditionMatches = (c: PropertyCondition, value: string | undefined): boolean =>
  value === undefined
    ? (c.matchIfMissing ?? false)
    : c.having !== undefined
      ? c.having.toLowerCase() === value.toLowerCase()
      : value.toLowerCase() !== 'false';

const conditionCode = (c: PropertyCondition): string =>
  `@ConditionalOnProperty(name = "${c.property}"${c.having !== undefined ? `, havingValue = "${c.having}"` : ''}${c.matchIfMissing ? ', matchIfMissing = true' : ''})`;

export const bootStartupGenerated: readonly QuestionSource[] = [
  ...generatedOutputs({
    family: 'sb-boot-runners',
    difficulty: 2,
    language: 'java',
    hints: [
      'Runner beans are created with the context; Spring Boot calls them after it has started, sorted by `@Order` (no `@Order` runs last).',
    ],
    count: 8,
    exclude: [
      'SeedData created\nWarmCache created\nwarming\nseeding\nrun returned',
      '[full]\ntrue\n[customers.csv]',
      'loaded 2\norders: 2',
    ],
    params: (r) => {
      const runners = r.sample(RUNNERS, 3);
      const orders = r.sample([1, 2, 3, 5, 10], 3);
      const unordered = r.chance(0.35) ? r.int(0, 2) : -1;
      const kinds = runners.map(() => r.chance(0.5));
      return {
        runners: runners.map((x, i) => ({
          ...x,
          order: i === unordered ? undefined : orders[i],
          app: kinds[i],
        })),
      };
    },
    render: ({ runners }) => {
      const sorted = [...runners].sort(
        (x, y) => (x.order ?? Number.MAX_SAFE_INTEGER) - (y.order ?? Number.MAX_SAFE_INTEGER),
      );
      const out = [
        ...runners.map((x) => `${x.cls} created`),
        ...sorted.map((x) => x.msg),
        'run returned',
      ];
      const none = runners.find((x) => x.order === undefined);
      return {
        interesting: sorted.some((x, i) => x !== runners[i]),
        code: `${BOOT_IMPORTS}
import org.springframework.core.annotation.Order;

public class Main {
    public static void main(String[] args) {
        new SpringApplicationBuilder(App.class, ${runners.map((x) => `${x.cls}.class`).join(', ')})
            .web(WebApplicationType.NONE)
            .run();
        System.out.println("run returned");
    }
}

@SpringBootConfiguration
class App {}
${runners
  .map(
    (x) => `
${x.order !== undefined ? `@Order(${x.order})\n` : ''}class ${x.cls} implements ${x.app ? 'ApplicationRunner' : 'CommandLineRunner'} {
    ${x.cls}() { System.out.println("${x.cls} created"); }
    public void run(${x.app ? 'ApplicationArguments args' : 'String... args'}) { System.out.println("${x.msg}"); }
}`,
  )
  .join('\n')}`,
        output: out.join('\n'),
        why: `The runners are singletons, so the context creates them first, in registration order. Once it has started, Spring Boot calls every \`CommandLineRunner\` and \`ApplicationRunner\` together, sorted by \`@Order\`${none ? ` (\`${none.cls}\` has none, so it runs last)` : ''}: ${list(sorted.map((x) => `\`${x.cls}\``))}. Only then does \`run\` return.`,
      };
    },
  }),
  ...tagged(
    'args',
    generatedOutputs({
      family: 'sb-boot-runners',
      difficulty: 3,
      language: 'java',
      hints: [
        '`--name=value` is an option, `--name` an option without a value, and anything else a non-option argument.',
      ],
      count: 8,
      exclude: ['[full]\ntrue\n[customers.csv]'],
      params: (r) => {
        const args = r.sample(ARG_POOL, r.int(4, 5));
        return { args };
      },
      render: ({ args }) => {
        const { options, nonOptions } = parseArgs(args);
        const values = (name: string) => {
          const v = options.get(name);
          return v === undefined ? 'null' : javaList(v);
        };
        const tag = options.get('tag');
        const notes: string[] = [];
        if (tag === undefined)
          notes.push('there is no `--tag`, so `getOptionValues("tag")` is `null`');
        else if (args.includes('--tag') && tag.length === 0)
          notes.push('`--tag` without a value is an option with no values: `[]`');
        else notes.push(`the \`tag\` values are ${javaList(tag)}`);
        if (args.includes('--tag=red,blue'))
          notes.push('a comma is not split: `red,blue` is one value');
        notes.push(
          options.has('dry-run')
            ? '`--dry-run` is present'
            : 'no `--dry-run` was passed, so `containsOption` is `false`',
        );
        if (!options.has('mode'))
          notes.push('there is no `--mode` option, so its values are `null`');
        if (args.includes('-v'))
          notes.push('`-v` has a single dash, so it is a non-option argument');
        return {
          code: `${BOOT_IMPORTS}

public class Main {
    public static void main(String[] args) {
        new SpringApplicationBuilder(App.class, ImportJob.class)
            .web(WebApplicationType.NONE)
            .run(${args.map((a) => `"${a}"`).join(', ')});
    }
}

@SpringBootConfiguration
class App {}

class ImportJob implements ApplicationRunner {
    public void run(ApplicationArguments args) {
        System.out.println(args.getOptionValues("tag"));
        System.out.println(args.containsOption("dry-run"));
        System.out.println(args.getOptionValues("mode"));
        System.out.println(args.getNonOptionArgs());
    }
}`,
          output: [
            values('tag'),
            String(options.has('dry-run')),
            values('mode'),
            javaList(nonOptions),
          ].join('\n'),
          why: `\`ApplicationArguments\` parses the arguments. ${notes.map(sentence).join('. ')}. The non-option arguments, in order, are ${javaList(nonOptions)}.`,
        };
      },
    }),
  ),
  ...generatedOutputs({
    family: 'sb-boot-conditional-on-property',
    difficulty: 3,
    language: 'java',
    hints: [
      '`havingValue` is compared ignoring case; without it, any value except `false` matches. A missing property matches only with `matchIfMissing = true`.',
    ],
    count: 9,
    exclude: ['false\ntrue', 'false\nfalse'],
    params: (r) => {
      const conds = r.sample(CONDITIONS, 3);
      const values = conds.map((c) =>
        r.chance(0.3)
          ? undefined
          : c.having === 'redis'
            ? r.pick(['redis', 'Redis', 'memcached'] as const)
            : r.pick(PROPERTY_VALUES),
      );
      return { conds, values };
    },
    render: ({ conds, values }) => {
      const set = conds.flatMap((c, i) =>
        values[i] === undefined ? [] : [`"${c.property}=${values[i]}"`],
      );
      const results = conds.map((c, i) => conditionMatches(c, values[i]));
      const reasons = conds.map((c, i) => {
        const v = values[i];
        const name = `\`${c.bean}\``;
        if (v === undefined)
          return `${name}: \`${c.property}\` is not set, so it ${c.matchIfMissing ? 'matches because of `matchIfMissing = true`' : 'does not match'}`;
        if (c.having !== undefined)
          return `${name}: \`${v}\` ${results[i] ? 'equals' : 'is not'} \`${c.having}\`${results[i] && v !== c.having ? ' (ignoring case)' : ''}`;
        return `${name}: there is no \`havingValue\`, so \`${v}\` ${results[i] ? 'matches (anything but `false`)' : 'does not match'}`;
      });
      return {
        interesting: results.some((x) => x) && results.some((x) => !x),
        code: `${BOOT_IMPORTS}
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.*;

public class Main {
    public static void main(String[] args) {
        var ctx = new SpringApplicationBuilder(App.class)
            .web(WebApplicationType.NONE)${set.length ? `\n            .properties(${set.join(', ')})` : ''}
            .run();
${conds.map((c) => `        System.out.println("${c.bean} " + ctx.containsBean("${c.bean}"));`).join('\n')}
    }
}

@SpringBootConfiguration
class App {
${conds
  .map(
    (c) => `    @Bean
    ${conditionCode(c)}
    String ${c.bean}() { return "${c.bean}"; }`,
  )
  .join('\n\n')}
}`,
        output: conds.map((c, i) => `${c.bean} ${results[i]}`).join('\n'),
        why: `${reasons.map(sentence).join('. ')}.`,
      };
    },
  }),
];

// ================================================================ dependency injection

const GATEWAYS = ['cardGateway', 'walletGateway', 'invoiceGateway'] as const;
const GATEWAY_LABEL: Record<(typeof GATEWAYS)[number], string> = {
  cardGateway: 'card',
  walletGateway: 'wallet',
  invoiceGateway: 'invoice',
};
const CONSUMERS = ['CheckoutService', 'RefundService', 'SubscriptionService'] as const;

const CHECKS = [
  { cls: 'StockCheck', name: 'stock' },
  { cls: 'FraudCheck', name: 'fraud' },
  { cls: 'AddressCheck', name: 'address' },
  { cls: 'LimitCheck', name: 'limit' },
  { cls: 'TaxCheck', name: 'tax' },
] as const;

type TicketCall = 'desk' | 'counter' | 'kiosk' | 'lookup';
const TICKET_CODE: Record<TicketCall, string> = {
  desk: 'desk.ticket()',
  counter: 'counter.ticket()',
  kiosk: 'kiosk.ticket()',
  lookup: 'ctx.getBean(Ticket.class).number',
};

export const dependencyInjectionGenerated: readonly QuestionSource[] = [
  ...generatedOutputs({
    family: 'sb-di-constructor-injection',
    difficulty: 2,
    language: 'java',
    hints: [
      'Beans that inject the same singleton share one object. An object you create with `new` is not managed by the container.',
    ],
    count: 7,
    exclude: ['60', '12'],
    params: (r) => {
      const start = r.int(5, 20);
      const steps = Array.from({ length: r.int(3, 4) }, () => ({
        who: r.pick(['orders', 'restock', 'manual'] as const),
        n: r.int(1, 4),
      }));
      if (!steps.some((s) => s.who === 'manual') || steps.every((s) => s.who === 'manual'))
        return undefined;
      return { start, steps };
    },
    render: ({ start, steps }) => {
      let shared = start;
      let manual = start;
      for (const s of steps) {
        if (s.who === 'orders') shared -= s.n;
        else if (s.who === 'restock') shared += s.n;
        else manual -= s.n;
      }
      const call = (s: (typeof steps)[number]) =>
        s.who === 'restock' ? `restock.restock(${s.n});` : `${s.who}.order(${s.n});`;
      const sharedSteps = steps.filter((s) => s.who !== 'manual');
      return {
        code: `import org.springframework.context.annotation.*;

public class Main {
    public static void main(String[] args) {
        var ctx = new AnnotationConfigApplicationContext(
            Inventory.class, OrderService.class, RestockService.class);
        OrderService orders = ctx.getBean(OrderService.class);
        RestockService restock = ctx.getBean(RestockService.class);
        OrderService manual = new OrderService(new Inventory());
${steps.map((s) => `        ${call(s)}`).join('\n')}
        System.out.println("shared " + ctx.getBean(Inventory.class).stock());
        System.out.println("manual " + manual.stock());
    }
}

class Inventory {
    private int stock = ${start};
    void change(int delta) { stock += delta; }
    int stock() { return stock; }
}

class OrderService {
    private final Inventory inventory;
    OrderService(Inventory inventory) { this.inventory = inventory; }
    void order(int quantity) { inventory.change(-quantity); }
    int stock() { return inventory.stock(); }
}

class RestockService {
    private final Inventory inventory;
    RestockService(Inventory inventory) { this.inventory = inventory; }
    void restock(int quantity) { inventory.change(quantity); }
}`,
        output: `shared ${shared}\nmanual ${manual}`,
        why: `\`orders\` and \`restock\` got the same singleton \`Inventory\` from the container, so their changes add up: ${start}${sharedSteps.map((s) => (s.who === 'restock' ? ` + ${s.n}` : ` - ${s.n}`)).join('')} = ${shared}. \`manual\` was built with \`new\` around its own \`new Inventory()\`, which the container knows nothing about: it starts at ${start} too and only sees its own orders, ${manual}.`,
      };
    },
  }),
  ...generatedOutputs({
    family: 'sb-di-primary-qualifier',
    difficulty: 3,
    language: 'java',
    hints: [
      'With several candidates, `@Qualifier` picks a bean by name; otherwise the `@Primary` bean is injected.',
    ],
    count: 7,
    exclude: ['wallet 20', 'card -5', '[fraud, address, stock]'],
    params: (r) => {
      const primary = r.pick(GATEWAYS);
      const consumers = r.sample(CONSUMERS, r.int(2, 3)).map((cls) => ({
        cls,
        qualifier: r.chance(0.55) ? r.pick(GATEWAYS.filter((g) => g !== primary)) : undefined,
        amount: r.int(5, 99),
      }));
      if (!consumers.some((c) => c.qualifier) || consumers.every((c) => c.qualifier))
        return undefined;
      return { primary, consumers };
    },
    render: ({ primary, consumers }) => {
      const used = (c: (typeof consumers)[number]) => c.qualifier ?? primary;
      return {
        code: `import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.context.annotation.*;

public class Main {
    public static void main(String[] args) {
        var ctx = new AnnotationConfigApplicationContext(AppConfig.class, ${consumers.map((c) => `${c.cls}.class`).join(', ')});
${consumers.map((c) => `        System.out.println(ctx.getBean(${c.cls}.class).pay(${c.amount}));`).join('\n')}
    }
}

interface PaymentGateway { String charge(int amount); }

@Configuration
class AppConfig {
${GATEWAYS.map(
  (g) => `    @Bean${g === primary ? '\n    @Primary' : ''}
    PaymentGateway ${g}() { return amount -> "${GATEWAY_LABEL[g]} " + amount; }`,
).join('\n\n')}
}
${consumers
  .map(
    (c) => `
class ${c.cls} {
    private final PaymentGateway gateway;
    ${c.cls}(${c.qualifier ? `@Qualifier("${c.qualifier}") ` : ''}PaymentGateway gateway) { this.gateway = gateway; }
    String pay(int amount) { return gateway.charge(amount); }
}`,
  )
  .join('\n')}`,
        output: consumers.map((c) => `${GATEWAY_LABEL[used(c)]} ${c.amount}`).join('\n'),
        why: `Three beans implement \`PaymentGateway\`, and \`${primary}\` is \`@Primary\`. ${consumers
          .map((c) =>
            c.qualifier
              ? `\`${c.cls}\` names \`${c.qualifier}\` with \`@Qualifier\`, which wins over \`@Primary\``
              : `\`${c.cls}\` has no qualifier, so it gets the \`@Primary\` bean`,
          )
          .join('. ')}.`,
      };
    },
  }),
  ...tagged(
    'list',
    generatedOutputs({
      family: 'sb-di-primary-qualifier',
      difficulty: 3,
      language: 'java',
      hints: [
        'An injected `List` contains every bean of the type, sorted by `@Order`; beans without `@Order` come last.',
      ],
      count: 7,
      exclude: ['[fraud, address, stock]'],
      params: (r) => {
        const checks = r.sample(CHECKS, r.int(3, 4));
        const orders = r.sample([1, 2, 3, 4, 5, 7, 10], checks.length);
        const unordered = r.chance(0.35) ? r.int(0, checks.length - 1) : -1;
        return {
          checks: checks.map((c, i) => ({ ...c, order: i === unordered ? undefined : orders[i] })),
        };
      },
      render: ({ checks }) => {
        const sorted = [...checks].sort(
          (a, b) => (a.order ?? Number.MAX_SAFE_INTEGER) - (b.order ?? Number.MAX_SAFE_INTEGER),
        );
        const none = checks.find((c) => c.order === undefined);
        return {
          interesting: sorted.some((c, i) => c !== checks[i]),
          code: `import org.springframework.context.annotation.*;
import org.springframework.core.annotation.Order;
import java.util.List;

public class Main {
    public static void main(String[] args) {
        var ctx = new AnnotationConfigApplicationContext(
            ${checks.map((c) => `${c.cls}.class`).join(', ')}, OrderValidator.class);
        System.out.println(ctx.getBean(OrderValidator.class).run());
    }
}

interface OrderCheck { String name(); }

${checks.map((c) => `${c.order !== undefined ? `@Order(${c.order}) ` : ''}class ${c.cls} implements OrderCheck { public String name() { return "${c.name}"; } }`).join('\n')}

class OrderValidator {
    private final List<OrderCheck> checks;
    OrderValidator(List<OrderCheck> checks) { this.checks = checks; }
    List<String> run() { return checks.stream().map(OrderCheck::name).toList(); }
}`,
          output: javaList(sorted.map((c) => c.name)),
          why: `Spring injects all ${checks.length} \`OrderCheck\` beans and sorts the list by \`@Order\`, lowest first, not by registration order${none ? `; \`${none.cls}\` has no \`@Order\`, so it goes last` : ''}: ${javaList(sorted.map((c) => c.name))}.`,
        };
      },
    }),
  ),
  ...generatedOutputs({
    family: 'sb-di-scope-mismatch',
    difficulty: 4,
    language: 'java',
    hints: [
      'A prototype injected into a singleton is created once, with the singleton. `ObjectProvider.getObject()` and `getBean` create a new one each time.',
    ],
    count: 8,
    exclude: ['ab', '[]', 'a\nb'],
    params: (r) => {
      const deskFirst = r.chance(0.5);
      const calls: TicketCall[] = Array.from({ length: 5 }, () =>
        r.pick(['desk', 'counter', 'kiosk', 'lookup'] as const),
      );
      const fresh = calls.filter((c) => c === 'kiosk' || c === 'lookup').length;
      const fixed = calls.filter((c) => c === 'desk' || c === 'counter').length;
      if (fresh < 2 || fixed < 2) return undefined;
      return { deskFirst, calls };
    },
    render: ({ deskFirst, calls }) => {
      let issued = 0;
      const order = deskFirst ? (['Desk', 'Counter'] as const) : (['Counter', 'Desk'] as const);
      const held: Record<string, number> = {};
      for (const cls of order) held[cls] = ++issued;
      const values = calls.map((c) =>
        c === 'desk' ? held['Desk']! : c === 'counter' ? held['Counter']! : ++issued,
      );
      return {
        code: `import org.springframework.beans.factory.ObjectProvider;
import org.springframework.context.annotation.*;

public class Main {
    public static void main(String[] args) {
        var ctx = new AnnotationConfigApplicationContext(
            Ticket.class, ${order[0]}.class, ${order[1]}.class, Kiosk.class);
        Desk desk = ctx.getBean(Desk.class);
        Counter counter = ctx.getBean(Counter.class);
        Kiosk kiosk = ctx.getBean(Kiosk.class);
        System.out.println(${calls.map((c) => TICKET_CODE[c]).join(' + " " + ')});
    }
}

@Scope("prototype")
class Ticket {
    static int issued;
    final int number = ++issued;
}

class Desk {
    private final Ticket ticket;
    Desk(Ticket ticket) { this.ticket = ticket; }
    int ticket() { return ticket.number; }
}

class Counter {
    private final Ticket ticket;
    Counter(Ticket ticket) { this.ticket = ticket; }
    int ticket() { return ticket.number; }
}

class Kiosk {
    private final ObjectProvider<Ticket> tickets;
    Kiosk(ObjectProvider<Ticket> tickets) { this.tickets = tickets; }
    int ticket() { return tickets.getObject().number; }
}`,
        output: values.join(' '),
        why: `At startup the singletons are created in registration order: \`${order[0]}\` gets ticket 1 and \`${order[1]}\` ticket 2, injected once and kept forever, so \`desk.ticket()\` is always ${held['Desk']} and \`counter.ticket()\` always ${held['Counter']}. \`Kiosk\` asks its \`ObjectProvider\` on every call, and \`getBean(Ticket.class)\` also creates a new prototype, so each of those takes the next number. Left to right: ${values.join(', ')}.`,
      };
    },
  }),
];

// ================================================================ configuration

type Where = 'defaults' | 'env' | 'cli';

const PRECEDENCE_KEYS = [
  { key: 'app.mode', env: 'APP_MODE', values: ['default', 'env', 'cli'] },
  { key: 'app.region', env: 'APP_REGION', values: ['eu', 'us', 'ap'] },
  { key: 'server.port', env: 'SERVER_PORT', values: ['8080', '9000', '7070'] },
  { key: 'app.color', env: 'APP_COLOR', values: ['blue', 'green', 'red'] },
] as const;

const DURATIONS = [
  { text: '2m', ms: 120_000, note: '`2m` is 2 minutes' },
  { text: '90s', ms: 90_000, note: '`90s` is 90 seconds' },
  { text: '500', ms: 500, note: 'a bare `500` is read in the default unit, milliseconds' },
  { text: '1h', ms: 3_600_000, note: '`1h` is one hour' },
  { text: 'PT45S', ms: 45_000, note: '`PT45S` is the ISO-8601 form of 45 seconds' },
  { text: '1500ms', ms: 1500, note: '`1500ms` is 1500 milliseconds' },
] as const;

const SIZES = [
  { text: '10MB', bytes: 10 * 1024 * 1024, note: '`10MB` is 10 × 1024 KB' },
  { text: '512KB', bytes: 512 * 1024, note: '`512KB` is 512 KB' },
  { text: '2048', bytes: 2048, note: 'a bare `2048` is bytes, which is 2 KB' },
  { text: '1GB', bytes: 1024 ** 3, note: '`1GB` is 1024 × 1024 KB' },
  { text: '3000B', bytes: 3000, note: '`3000B` is 3000 bytes, which is 2 whole KB' },
] as const;

const RETRY_DELAYS = [
  { text: '3', ms: 3000, note: 'a bare `3` uses the `@DurationUnit`, seconds' },
  { text: '250ms', ms: 250, note: '`250ms` has its own unit, which wins over `@DurationUnit`' },
  { text: '2m', ms: 120_000, note: '`2m` has its own unit, minutes' },
  { text: '10', ms: 10_000, note: 'a bare `10` uses the `@DurationUnit`, seconds' },
] as const;

const PROFILE_BEANS = [
  { bean: 'consoleMailer', expr: 'dev' },
  { bean: 'smtpMailer', expr: '!dev' },
  { bean: 'h2Console', expr: 'dev | test' },
  { bean: 'euBilling', expr: 'prod & eu' },
  { bean: 'demoData', expr: 'default' },
  { bean: 'metricsExport', expr: '!test' },
  { bean: 'fakePayments', expr: 'test' },
] as const;

/** Evaluates a simple profile expression: `a`, `!a`, `a | b`, `a & b`. */
function profileMatches(expr: string, active: readonly string[]): boolean {
  const effective = active.length ? active : ['default'];
  const one = (t: string): boolean =>
    t.startsWith('!') ? !effective.includes(t.slice(1)) : effective.includes(t);
  if (expr.includes('|')) return expr.split('|').some((t) => one(t.trim()));
  if (expr.includes('&')) return expr.split('&').every((t) => one(t.trim()));
  return one(expr);
}

export const configurationGenerated: readonly QuestionSource[] = [
  ...generatedOutputs({
    family: 'sb-cfg-value',
    difficulty: 1,
    language: 'java',
    hints: ['`${name:default}` uses the default only when the property is not set at all.'],
    count: 7,
    exclude: ['Corner Shop sells in EUR', '5 retries, 1000 ms total backoff'],
    params: (r) => {
      const defaults = { retries: r.int(2, 4), backoff: r.pick([100, 200, 250, 500]) };
      const set = {
        retries: r.chance(0.5) ? r.int(2, 6) : undefined,
        backoff: r.chance(0.5) ? r.pick([50, 150, 300, 1000]) : undefined,
        name: r.chance(0.5) ? r.pick(['billing', 'search', 'payments']) : undefined,
      };
      return { defaults, set, fallback: r.pick(['api', 'remote', 'backend']) };
    },
    render: ({ defaults, set, fallback }) => {
      const retries = set.retries ?? defaults.retries;
      const backoff = set.backoff ?? defaults.backoff;
      const name = set.name ?? fallback;
      const props = [
        set.name !== undefined ? `"http.name=${set.name}"` : '',
        set.retries !== undefined ? `"http.retries=${set.retries}"` : '',
        set.backoff !== undefined ? `"http.backoff-ms=${set.backoff}"` : '',
      ].filter(Boolean);
      const used = (label: string, value: unknown, given: unknown, d: unknown) =>
        given !== undefined
          ? `\`${label}\` is set to ${String(value)}`
          : `\`${label}\` is not set, so the default ${String(d)} applies`;
      return {
        interesting: props.length > 0 && props.length < 3,
        code: `${BOOT_IMPORTS}
import org.springframework.beans.factory.annotation.Value;

public class Main {
    public static void main(String[] args) {
        var ctx = new SpringApplicationBuilder(App.class, RetryPolicy.class)
            .web(WebApplicationType.NONE)
            .properties(${props.join(', ')})
            .run();
        System.out.println(ctx.getBean(RetryPolicy.class).describe());
    }
}

@SpringBootConfiguration
class App {}

class RetryPolicy {
    private final String name;
    private final int retries;
    private final long backoffMs;

    RetryPolicy(@Value("\${http.name:${fallback}}") String name,
                @Value("\${http.retries:${defaults.retries}}") int retries,
                @Value("\${http.backoff-ms:${defaults.backoff}}") long backoffMs) {
        this.name = name;
        this.retries = retries;
        this.backoffMs = backoffMs;
    }

    String describe() { return name + ": " + retries + " retries, " + (retries * backoffMs) + " ms total backoff"; }
}`,
        output: `${name}: ${retries} retries, ${retries * backoff} ms total backoff`,
        why: `${sentence(used('http.name', name, set.name, fallback))}, ${used('http.retries', retries, set.retries, defaults.retries)} and ${used('http.backoff-ms', backoff, set.backoff, defaults.backoff)}. The total backoff is ${retries} × ${backoff} = ${retries * backoff} ms.`,
      };
    },
  }),
  ...generatedOutputs({
    family: 'sb-cfg-configuration-properties',
    difficulty: 2,
    language: 'java',
    hints: [
      'A comma-separated value binds to a `List`. A property that is not set leaves a record component at its default: `null`, `0` or `false`.',
    ],
    count: 7,
    exclude: ['smtp.example.com:587\nnoreply@example.com\n2', 'invoices 30\nnull'],
    params: (r) => ({
      name: r.chance(0.6) ? r.pick(['Corner Shop', 'Book Nook', 'Bike Hub']) : undefined,
      maxItems: r.chance(0.6) ? r.int(3, 50) : undefined,
      tags: r.chance(0.7)
        ? {
            values: r.sample(['sale', 'new', 'eco', 'local', 'gift'], r.int(1, 3)),
            indexed: r.chance(0.4),
          }
        : undefined,
      open: r.chance(0.5) ? r.pick(['true', 'false']) : undefined,
    }),
    render: ({ name, maxItems, tags, open }) => {
      const props = [
        name !== undefined ? `"shop.name=${name}"` : '',
        maxItems !== undefined ? `"shop.max-items=${maxItems}"` : '',
        ...(tags
          ? tags.indexed
            ? tags.values.map((t, i) => `"shop.tags[${i}]=${t}"`)
            : [`"shop.tags=${tags.values.join(',')}"`]
          : []),
        open !== undefined ? `"shop.open=${open}"` : '',
      ].filter(Boolean);
      const missing = [
        name === undefined ? '`name` is `null`' : '',
        maxItems === undefined ? '`maxItems` is `0`' : '',
        tags === undefined ? '`tags` is `null`' : '',
        open === undefined ? '`open` is `false`' : '',
      ].filter(Boolean);
      const output = `${name ?? 'null'} | ${maxItems ?? 0} | ${tags ? javaList(tags.values) : 'null'} | ${open ?? 'false'}`;
      return {
        interesting: missing.length > 0 && props.length > 0,
        code: `${BOOT_IMPORTS}
import org.springframework.boot.context.properties.*;
import java.util.List;

public class Main {
    public static void main(String[] args) {
        var ctx = new SpringApplicationBuilder(App.class)
            .web(WebApplicationType.NONE)
            .properties(
                ${props.join(',\n                ')})
            .run();
        ShopProperties shop = ctx.getBean(ShopProperties.class);
        System.out.println(shop.name() + " | " + shop.maxItems() + " | " + shop.tags() + " | " + shop.open());
    }
}

@SpringBootConfiguration
@EnableConfigurationProperties(ShopProperties.class)
class App {}

@ConfigurationProperties("shop")
record ShopProperties(String name, int maxItems, List<String> tags, boolean open) {}`,
        output,
        why: `\`shop.max-items\` binds to \`maxItems\` (relaxed binding)${tags ? (tags.indexed ? ', and the indexed `shop.tags[i]` entries build the list' : ', and the comma-separated `shop.tags` becomes a list') : ''}. Components without a property keep their default: ${list(missing)}.`,
      };
    },
  }),
  ...generatedOutputs({
    family: 'sb-cfg-units',
    difficulty: 5,
    language: 'java',
    hints: [
      'A `Duration` without a unit is milliseconds and a `DataSize` without a unit is bytes, unless `@DurationUnit` or `@DataSizeUnit` says otherwise.',
    ],
    count: 8,
    exclude: ['120\n10240\n500', '5120\n5', 'PT30M\nPT0.03S'],
    params: (r) => ({
      timeout: r.pick(DURATIONS),
      size: r.pick(SIZES),
      retry: r.pick(RETRY_DELAYS),
    }),
    render: ({ timeout, size, retry }) => ({
      code: `${BOOT_IMPORTS}
import org.springframework.boot.context.properties.*;
import org.springframework.boot.convert.DurationUnit;
import org.springframework.util.unit.DataSize;
import java.time.Duration;
import java.time.temporal.ChronoUnit;

public class Main {
    public static void main(String[] args) {
        var ctx = new SpringApplicationBuilder(App.class)
            .web(WebApplicationType.NONE)
            .properties("upload.timeout=${timeout.text}", "upload.max-size=${size.text}", "upload.retry-delay=${retry.text}")
            .run();
        UploadProperties upload = ctx.getBean(UploadProperties.class);
        System.out.println(upload.timeout().toMillis());
        System.out.println(upload.maxSize().toKilobytes());
        System.out.println(upload.retryDelay().toMillis());
    }
}

@SpringBootConfiguration
@EnableConfigurationProperties(UploadProperties.class)
class App {}

@ConfigurationProperties("upload")
record UploadProperties(
    Duration timeout,
    DataSize maxSize,
    @DurationUnit(ChronoUnit.SECONDS) Duration retryDelay) {}`,
      output: `${timeout.ms}\n${Math.floor(size.bytes / 1024)}\n${retry.ms}`,
      why: `${sentence(timeout.note)}: ${timeout.ms} ms. ${sentence(size.note)}: \`toKilobytes()\` gives ${Math.floor(size.bytes / 1024)}. ${sentence(retry.note)}: ${retry.ms} ms.`,
    }),
  }),
  ...generatedOutputs({
    family: 'sb-cfg-profiles',
    difficulty: 3,
    language: 'java',
    hints: [
      '`@Profile` accepts `!`, `&` and `|`. With no active profile, the `default` profile is active.',
    ],
    count: 7,
    exclude: ['sends mails over SMTP\n1', 'Corner Shop\nhttps://pay.example.com'],
    params: (r) => {
      const beans = r.sample(PROFILE_BEANS, 4);
      const active = r.chance(0.2) ? [] : r.sample(['dev', 'test', 'prod', 'eu'], r.int(1, 2));
      return { beans, active };
    },
    render: ({ beans, active }) => {
      const results = beans.map((b) => profileMatches(b.expr, active));
      const activeText = active.length
        ? `The active profile${active.length > 1 ? 's are' : ' is'} ${list(active.map((a) => `\`${a}\``))}`
        : 'No profile is activated, so the `default` profile is active';
      return {
        interesting: results.some((x) => x) && results.some((x) => !x),
        code: `${BOOT_IMPORTS}
import org.springframework.context.annotation.*;

public class Main {
    public static void main(String[] args) {
        var ctx = new SpringApplicationBuilder(App.class)
            .web(WebApplicationType.NONE)${active.length ? `\n            .profiles(${active.map((a) => `"${a}"`).join(', ')})` : ''}
            .run();
${beans.map((b) => `        System.out.println("${b.bean} " + ctx.containsBean("${b.bean}"));`).join('\n')}
    }
}

@SpringBootConfiguration
class App {
${beans
  .map(
    (b) => `    @Bean
    @Profile("${b.expr}")
    String ${b.bean}() { return "${b.bean}"; }`,
  )
  .join('\n\n')}
}`,
        output: beans.map((b, i) => `${b.bean} ${results[i]}`).join('\n'),
        why: `${activeText}. ${sentence(
          list(
            beans.map(
              (b, i) => `\`@Profile("${b.expr}")\` ${results[i] ? 'matches' : 'does not match'}`,
            ),
          ),
        )}.`,
      };
    },
  }),
  ...generatedOutputs({
    family: 'sb-cfg-environment-variables',
    difficulty: 3,
    language: 'java',
    hints: [
      'Command-line arguments beat environment variables, which beat the default properties set on the builder.',
    ],
    count: 7,
    exclude: ['Demo 9 [sale]', '9000\ncli\neu'],
    params: (r) => {
      const keys = r.sample(PRECEDENCE_KEYS, 3);
      const sources = keys.map(() =>
        (['defaults', 'env', 'cli'] as const).filter(() => r.chance(0.5)),
      );
      if (sources.every((s) => s.length < 2)) return undefined;
      return { keys, sources, values: keys.map((k) => r.sample(k.values, 3)) };
    },
    render: ({ keys, sources, values }) => {
      const valueIn = (i: number, w: Where) =>
        values[i]![w === 'defaults' ? 0 : w === 'env' ? 1 : 2]!;
      const winner = (i: number): Where | undefined =>
        (['cli', 'env', 'defaults'] as const).find((w) => sources[i]!.includes(w));
      const defaults = keys.flatMap((k, i) =>
        sources[i]!.includes('defaults') ? [`"${k.key}=${valueIn(i, 'defaults')}"`] : [],
      );
      const env = keys.flatMap((k, i) =>
        sources[i]!.includes('env') ? [`"${k.env}", "${valueIn(i, 'env')}"`] : [],
      );
      const cli = keys.flatMap((k, i) =>
        sources[i]!.includes('cli') ? [`"--${k.key}=${valueIn(i, 'cli')}"`] : [],
      );
      const label: Record<Where, string> = {
        cli: 'the command line',
        env: 'the environment variable',
        defaults: 'the default properties',
      };
      return {
        code: `${BOOT_IMPORTS}
import org.springframework.core.env.*;
import java.util.Map;

public class Main {
    public static void main(String[] args) {
        var env = new StandardEnvironment();
        // The environment variables of this deployment:
        env.getPropertySources().replace("systemEnvironment", new SystemEnvironmentPropertySource(
            "systemEnvironment", Map.of(${env.join(', ')})));

        var ctx = new SpringApplicationBuilder(App.class)
            .web(WebApplicationType.NONE)
            .environment(env)${defaults.length ? `\n            .properties(${defaults.join(', ')}) // packaged defaults` : ''}
            .run(${cli.join(', ')});
        Environment e = ctx.getEnvironment();
${keys.map((k) => `        System.out.println(e.getProperty("${k.key}"));`).join('\n')}
    }
}

@SpringBootConfiguration
class App {}`,
        output: keys
          .map((_, i) => {
            const w = winner(i);
            return w ? valueIn(i, w) : 'null';
          })
          .join('\n'),
        why: `${keys
          .map((k, i) => {
            const w = winner(i);
            if (!w) return `\`${k.key}\` is set nowhere, so it is \`null\``;
            const others = sources[i]!.filter((s) => s !== w);
            return `\`${k.key}\` comes from ${label[w]}${others.length ? ` (it beats ${list(others.map((o) => label[o]))})` : ''}`;
          })
          .map(sentence)
          .join(
            '. ',
          )}. Environment variables map to properties by name: \`APP_MODE\` is \`app.mode\`.`,
      };
    },
  }),
];
