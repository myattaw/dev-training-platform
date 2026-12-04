import type { QuestionSource } from '@pracstack/content-model';
import { generatedOutputs, type Rng } from '../generated';

/**
 * Generated versions of the Java object-oriented and modern-Java output
 * questions (see ../generated.ts). Each `render` works out its answer with a
 * small simulation of the Java rules the program exercises (initialization
 * order, dispatch, overload resolution, record and enum semantics, pattern
 * matching), using only `int` arithmetic and strings; the build then runs
 * every program on the real JDK and fails if it prints anything else.
 */

const list = (items: readonly string[]): string =>
  items.length <= 1
    ? (items[0] ?? '')
    : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);
/** Java's `int` division truncates toward zero. */
const idiv = (a: number, b: number): number => Math.trunc(a / b);
const lines = (xs: readonly string[]): string => xs.join('\n');
/** A second template in the same family: distinct ids (`<family>-gen-<tag>-<n>`). */
const tagged = (tag: string, qs: readonly QuestionSource[]): QuestionSource[] =>
  qs.map((q) => ({ ...q, id: q.id.replace('-gen-', `-gen-${tag}-`) }));

// ================================================================ Classes and objects

const STATE_CLASSES = [
  { cls: 'Cart', field: 'total', method: 'add' },
  { cls: 'Account', field: 'balance', method: 'deposit' },
  { cls: 'Wallet', field: 'coins', method: 'put' },
  { cls: 'Score', field: 'points', method: 'award' },
  { cls: 'Tank', field: 'liters', method: 'fill' },
] as const;

const objectState = generatedOutputs({
  family: 'java-object-state',
  difficulty: 1,
  language: 'java',
  hints: [
    'Each object created with `new` has its own copy of the instance fields.',
    'Assigning one variable to another copies the reference, not the object.',
  ],
  count: 7,
  exclude: ['42 5', '150 150', "status = 'PAID' / 10"],
  params: (r: Rng) => {
    const names = r.pick([
      ['first', 'second', 'third'],
      ['a', 'b', 'c'],
      ['mine', 'yours', 'alias'],
    ] as const);
    const ops = Array.from({ length: r.int(3, 5) }, () => ({ v: r.int(0, 2), n: r.int(2, 40) }));
    if (!ops.some((o) => o.v === 2) || !ops.some((o) => o.v === 1)) return undefined;
    return { c: r.pick(STATE_CLASSES), names, ops };
  },
  render: ({ c, names, ops }) => {
    const [x, y, z] = names;
    const shared = ops.filter((o) => o.v !== 1).reduce((s, o) => s + o.n, 0);
    const own = ops.filter((o) => o.v === 1).reduce((s, o) => s + o.n, 0);
    const sharedCalls = ops.filter((o) => o.v !== 1).map((o) => String(o.n));
    return {
      code: `public class Main {
    public static void main(String[] args) {
        ${c.cls} ${x} = new ${c.cls}();
        ${c.cls} ${y} = new ${c.cls}();
        ${c.cls} ${z} = ${x};
${ops.map((o) => `        ${names[o.v]}.${c.method}(${o.n});`).join('\n')}
        System.out.println(${x}.${c.field} + " " + ${y}.${c.field} + " " + ${z}.${c.field});
    }
}

class ${c.cls} {
    int ${c.field};

    void ${c.method}(int amount) {
        ${c.field} += amount;
    }
}`,
      output: `${shared} ${own} ${shared}`,
      why: `Only two objects are created. \`${z} = ${x}\` copies the reference, so \`${x}\` and \`${z}\` name the same \`${c.cls}\`: every call through either name changes that one object, ${sharedCalls.length > 1 ? `so ${list(sharedCalls)} add up to ${shared}` : `so its \`${c.field}\` is ${shared}`} for both \`${x}\` and \`${z}\`. \`${y}\` is a separate object with its own field: ${own}.`,
    };
  },
});

const COUNTED = ['Order', 'Ticket', 'Invoice', 'Session', 'Badge'] as const;
const VARS = ['a', 'b', 'c', 'd', 'e'] as const;

const staticCounter = generatedOutputs({
  family: 'java-static-members',
  difficulty: 2,
  language: 'java',
  hints: [
    'A `static` field belongs to the class: there is one copy, shared by every object.',
    'An instance field is set separately for each object.',
  ],
  count: 7,
  exclude: ['1 3 3', 'eu-west-1 10', '12.50\n100'],
  params: (r: Rng) => {
    const n = r.int(3, 5);
    const [i, j] = r.sample(
      Array.from({ length: n }, (_, k) => k),
      2,
    ) as [number, number];
    return {
      cls: r.pick(COUNTED),
      n,
      start: r.pick([0, 10, 100]),
      step: r.int(1, 3),
      i,
      j,
      viaInstance: r.chance(0.4),
    };
  },
  render: ({ cls, n, start, step, i, j, viaInstance }) => {
    const number = (k: number) => start + step * (k + 1);
    const created = start + step * n;
    const countExpr = viaInstance ? `${VARS[i]}.created` : `${cls}.created`;
    return {
      code: `public class Main {
    public static void main(String[] args) {
${Array.from({ length: n }, (_, k) => `        ${cls} ${VARS[k]} = new ${cls}();`).join('\n')}
        System.out.println(${VARS[i]}.number + " " + ${VARS[j]}.number + " " + ${countExpr});
    }
}

class ${cls} {
    static int created = ${start};
    final int number;

    ${cls}() {
        created += ${step};
        number = created;
    }
}`,
      output: `${number(i)} ${number(j)} ${created}`,
      why: `\`created\` is static: all ${n} constructors add ${step} to the same counter, which starts at ${start}. Each object copies the counter's value at its own construction into its \`number\`, so \`${VARS[i]}\` (object ${i + 1}) has ${number(i)} and \`${VARS[j]}\` (object ${j + 1}) has ${number(j)}. ${viaInstance ? `\`${countExpr}\` reads the static field through an instance, but it is still the one shared counter: ` : 'The counter ends at '}${created}.`,
    };
  },
});

const REGIONS = ['us-east-1', 'eu-west-1', 'ap-south-1', 'eu-central-1', 'sa-east-1'] as const;

const staticViaInstance = generatedOutputs({
  family: 'java-static-members',
  difficulty: 2,
  language: 'java',
  hints: [
    'A `static` field belongs to the class: there is one copy, shared by every object.',
    'Writing a static field through an instance still changes the shared copy.',
  ],
  count: 7,
  exclude: ['1 3 3', 'eu-west-1 10', '12.50\n100'],
  params: (r: Rng) => {
    const [r0, ...rs] = r.sample(REGIONS, 4) as [string, string, string, string];
    const steps: { target: 'dev' | 'prod'; field: 'region' | 'timeout'; value: string }[] = [];
    const count = r.int(2, 3);
    for (let k = 0; k < count; k++) {
      const field = k === 0 ? 'region' : r.pick(['region', 'timeout'] as const);
      steps.push({
        target: r.pick(['dev', 'prod'] as const),
        field,
        value: field === 'region' ? rs[k]! : String(r.int(2, 9) * 5),
      });
    }
    if (!steps.some((s) => s.field === 'timeout')) return undefined;
    return { r0, t0: r.pick([10, 15, 30]), steps };
  },
  render: ({ r0, t0, steps }) => {
    let region = r0;
    const timeout = { dev: String(t0), prod: String(t0) };
    for (const s of steps) {
      if (s.field === 'region') region = s.value;
      else timeout[s.target] = s.value;
    }
    const lastRegion = [...steps].reverse().find((s) => s.field === 'region')!;
    return {
      interesting: steps.some((s) => s.field === 'region'),
      code: `public class Main {
    public static void main(String[] args) {
        Config dev = new Config();
        Config prod = new Config();
${steps.map((s) => `        ${s.target}.${s.field} = ${s.field === 'region' ? `"${s.value}"` : s.value};`).join('\n')}
        System.out.println(dev.region + " " + prod.region + " " + dev.timeout + " " + prod.timeout);
    }
}

class Config {
    static String region = "${r0}";
    int timeout = ${t0};
}`,
      output: `${region} ${region} ${timeout.dev} ${timeout.prod}`,
      why: `\`region\` is static, so \`dev.region\` and \`prod.region\` are the same field: the last write, \`${lastRegion.target}.region = "${lastRegion.value}"\`, is what both print. \`timeout\` is an instance field, so each object keeps its own: ${timeout.dev} for \`dev\` and ${timeout.prod} for \`prod\`.`,
    };
  },
});

const BOXES = [
  { cls: 'Box', field: 'value' },
  { cls: 'Counter', field: 'count' },
  { cls: 'Stock', field: 'units' },
] as const;

type PassStep =
  | { kind: 'add' }
  | { kind: 'double' }
  | { kind: 'amount'; op: '+' | '*'; k: number }
  | { kind: 'reassign'; n: number };

const passByValueObject = generatedOutputs({
  family: 'java-pass-by-value',
  difficulty: 3,
  language: 'java',
  hints: [
    'Java passes a copy of each argument: a copy of the primitive value, or a copy of the reference.',
    'Changing an object through the copied reference is visible to the caller; reassigning the parameter is not.',
  ],
  count: 7,
  exclude: ['[new, checked]', '50', '1 3'],
  params: (r: Rng) => {
    const steps: PassStep[] = [];
    const before = r.int(1, 2);
    for (let k = 0; k < before; k++)
      steps.push(
        r.pick<PassStep>([
          { kind: 'add' },
          { kind: 'double' },
          { kind: 'amount', op: r.pick(['+', '*'] as const), k: r.int(2, 4) },
        ]),
      );
    steps.push({ kind: 'reassign', n: r.int(1, 9) * 10 });
    steps.push(r.pick<PassStep>([{ kind: 'add' }, { kind: 'double' }]));
    if (r.chance(0.5))
      steps.splice(r.int(0, steps.length), 0, { kind: 'amount', op: '+', k: r.int(5, 20) });
    if (
      !steps
        .slice(
          0,
          steps.findIndex((s) => s.kind === 'reassign'),
        )
        .some((s) => s.kind !== 'amount')
    )
      return undefined;
    return { b: r.pick(BOXES), start: r.int(2, 30), amount: r.int(2, 15), steps };
  },
  render: ({ b, start, amount, steps }) => {
    let original = start;
    let fresh = 0;
    let reassigned = false;
    let local = amount;
    const notes: string[] = [];
    const code = (s: PassStep): string => {
      switch (s.kind) {
        case 'add':
          return `box.${b.field} += amount;`;
        case 'double':
          return `box.${b.field} *= 2;`;
        case 'amount':
          return `amount ${s.op}= ${s.k};`;
        case 'reassign':
          return `box = new ${b.cls}(${s.n});`;
      }
    };
    for (const s of steps) {
      if (s.kind === 'amount') {
        local = s.op === '+' ? local + s.k : local * s.k;
        notes.push(`\`${code(s)}\` changes only the method's copy of \`amount\` (now ${local})`);
      } else if (s.kind === 'reassign') {
        reassigned = true;
        fresh = s.n;
        notes.push(
          `\`${code(s)}\` points the parameter at a new object; the caller's variable still refers to the original`,
        );
      } else {
        const apply = (v: number) => (s.kind === 'add' ? v + local : v * 2);
        if (reassigned) {
          fresh = apply(fresh);
          notes.push(`\`${code(s)}\` now changes only the new object (${fresh})`);
        } else {
          original = apply(original);
          notes.push(`\`${code(s)}\` changes the caller's object (${original})`);
        }
      }
    }
    return {
      code: `public class Main {
    static void update(${b.cls} box, int amount) {
${steps.map((s) => `        ${code(s)}`).join('\n')}
    }

    public static void main(String[] args) {
        ${b.cls} box = new ${b.cls}(${start});
        int amount = ${amount};
        update(box, amount);
        System.out.println(box.${b.field} + " " + amount);
    }
}

class ${b.cls} {
    int ${b.field};

    ${b.cls}(int ${b.field}) {
        this.${b.field} = ${b.field};
    }
}`,
      output: `${original} ${amount}`,
      why: `\`update\` gets a copy of the reference and a copy of the \`int\`. ${notes.map(cap).join('. ')}. So \`main\` prints the original object's ${original} and its own, unchanged \`amount\`, ${amount}.`,
    };
  },
});

const WORDS = ['new', 'paid', 'packed', 'sent', 'draft', 'review', 'done', 'late'] as const;

type ListStep =
  | { kind: 'add'; w: string }
  | { kind: 'remove0' }
  | { kind: 'set0'; w: string }
  | { kind: 'reassign'; w: string };

const passByValueList = generatedOutputs({
  family: 'java-pass-by-value',
  difficulty: 3,
  language: 'java',
  hints: [
    'Java passes a copy of each argument: a copy of the primitive value, or a copy of the reference.',
    'Changing an object through the copied reference is visible to the caller; reassigning the parameter is not.',
  ],
  count: 7,
  exclude: ['[new, checked]', '50', '1 3'],
  params: (r: Rng) => {
    const words = r.sample(WORDS, 8);
    const start = words.slice(0, r.int(1, 2));
    let w = start.length;
    const mutation = (): ListStep =>
      r.pick<ListStep>([
        { kind: 'add', w: words[w++]! },
        { kind: 'remove0' },
        { kind: 'set0', w: words[w++]! },
      ]);
    const steps: ListStep[] = [mutation()];
    if (r.chance(0.5)) steps.push(mutation());
    steps.push({ kind: 'reassign', w: words[w++]! });
    steps.push({ kind: 'add', w: words[7]! });
    return { start, steps };
  },
  render: ({ start, steps }) => {
    const caller = [...start];
    let mine: string[] = caller;
    const notes: string[] = [];
    const code = (s: ListStep): string =>
      s.kind === 'add'
        ? `items.add("${s.w}");`
        : s.kind === 'remove0'
          ? 'items.remove(0);'
          : s.kind === 'set0'
            ? `items.set(0, "${s.w}");`
            : `items = new ArrayList<>(List.of("${s.w}"));`;
    let ok = true;
    for (const s of steps) {
      const target = mine === caller ? "the caller's list" : 'only the new list';
      if (s.kind === 'reassign') {
        mine = [s.w];
        notes.push(
          `\`${code(s)}\` makes the parameter refer to a new list; the caller never sees it`,
        );
        continue;
      }
      if ((s.kind === 'remove0' || s.kind === 'set0') && mine.length === 0) ok = false;
      if (s.kind === 'add') mine.push(s.w);
      else if (s.kind === 'remove0') mine.shift();
      else mine[0] = s.w;
      notes.push(`\`${code(s)}\` changes ${target}`);
    }
    return {
      interesting: ok,
      code: `import java.util.ArrayList;
import java.util.List;

public class Main {
    static void process(List<String> items) {
${steps.map((s) => `        ${code(s)}`).join('\n')}
    }

    public static void main(String[] args) {
        List<String> items = new ArrayList<>(List.of(${start.map((s) => `"${s}"`).join(', ')}));
        process(items);
        System.out.println(items);
    }
}`,
      output: `[${caller.join(', ')}]`,
      why: `\`process\` receives a copy of the reference to the caller's list. ${notes.map(cap).join('. ')}. The caller's list ends as \`[${caller.join(', ')}]\`.`,
    };
  },
});

type Member = 'staticBlock' | 'staticField' | 'field' | 'block';
const MEMBER_CODE: Record<Member, string> = {
  staticBlock: `    static {
        System.out.println("static block");
    }`,
  staticField: '    static int code = log("static field");',
  field: '    private int id = log("instance field");',
  block: `    {
        System.out.println("instance block");
    }`,
};
const MEMBER_LINE: Record<Member, string> = {
  staticBlock: 'static block',
  staticField: 'static field',
  field: 'instance field',
  block: 'instance block',
};

const initOrderBlocks = generatedOutputs({
  family: 'java-initialization-order',
  difficulty: 5,
  language: 'java',
  hints: [
    'Static initializers run once, when the class is first used, in the order they appear.',
    'For each object: field initializers and instance blocks in source order, then the constructor body.',
  ],
  count: 8,
  exclude: [
    'static\nfield\nblock\nconstructor\nfield\nblock\nconstructor',
    'pages\ntitle draft\nno-arg',
    '50 0',
  ],
  params: (r: Rng) => {
    const order = r.sample<Member>(['staticBlock', 'staticField', 'field', 'block'], 4);
    const chain = r.chance(0.5);
    const news = chain
      ? r.pick([['()'], ['()', '("x")'], ['("x")', '()'], ['("x")']])
      : r.pick([['()'], ['()', '()']]);
    return { cls: r.pick(['Service', 'Cache', 'Client', 'Repository']), order, chain, news };
  },
  render: ({ cls, order, chain, news }) => {
    const statics = order.filter((m) => m === 'staticBlock' || m === 'staticField');
    const instance = order.filter((m) => m === 'field' || m === 'block');
    const out = ['start', ...statics.map((m) => MEMBER_LINE[m])];
    for (const n of news) {
      out.push(...instance.map((m) => MEMBER_LINE[m]));
      if (!chain) out.push('constructor');
      else if (n === '()') out.push('constructor default', 'no-arg constructor');
      else out.push('constructor x');
    }
    const ctors = chain
      ? `    ${cls}() {
        this("default");
        System.out.println("no-arg constructor");
    }

    ${cls}(String name) {
        System.out.println("constructor " + name);
    }`
      : `    ${cls}() {
        System.out.println("constructor");
    }`;
    const instanceText = list(instance.map((m) => `the ${MEMBER_LINE[m]}`));
    return {
      code: `public class Main {
    public static void main(String[] args) {
        System.out.println("start");
${news.map((n) => `        new ${cls}${n};`).join('\n')}
    }
}

class ${cls} {
${order.map((m) => MEMBER_CODE[m]).join('\n\n')}

${ctors}

    static int log(String text) {
        System.out.println(text);
        return 1;
    }
}`,
      output: lines(out),
      why: `\`start\` comes first: the class is initialized only when it is first used, by the first \`new\`. Then the static initializers run once, in source order (${list(statics.map((m) => MEMBER_LINE[m]))}). Each object then runs ${instanceText}, in source order, before the constructor body${chain ? `. \`this("default")\` hands over to the other constructor: the instance initializers run once, in the constructor that calls \`super()\` implicitly, before its body prints \`constructor default\`, and the no-arg body runs last` : ''}. ${news.length === 2 ? 'The second object repeats only the instance part.' : ''}`.trim(),
    };
  },
});

const STATIC_NAMES = [
  { cls: 'Limits', base: 'BASE', extra: 'EXTRA', total: 'TOTAL' },
  { cls: 'Pricing', base: 'PRICE', extra: 'FEE', total: 'CHARGE' },
  { cls: 'Quota', base: 'MAX', extra: 'BONUS', total: 'LIMIT' },
] as const;

const initOrderStatic = generatedOutputs({
  family: 'java-initialization-order',
  difficulty: 5,
  language: 'java',
  hints: [
    'Static fields are initialized from top to bottom.',
    'A static field read before its initializer has run still holds its default value, `0`.',
  ],
  count: 7,
  exclude: [
    'static\nfield\nblock\nconstructor\nfield\nblock\nconstructor',
    'pages\ntitle draft\nno-arg',
    '50 0',
  ],
  params: (r: Rng) => ({
    names: r.pick(STATIC_NAMES),
    order: r.sample(['base', 'extra', 'total'] as const, 3),
    b: r.int(2, 9) * 10,
    e: r.int(2, 9),
    op: r.pick(['+', '*'] as const),
  }),
  render: ({ names, order, b, e, op }) => {
    const v = { base: 0, extra: 0, total: 0 };
    const declared = (k: 'base' | 'extra' | 'total'): string =>
      k === 'base'
        ? `    static int ${names.base} = ${b};`
        : k === 'extra'
          ? `    static int ${names.extra} = ${e};`
          : `    static int ${names.total} = ${names.cls}.${names.base} ${op} ${names.cls}.${names.extra};`;
    let seen = { base: 0, extra: 0 };
    for (const k of order) {
      if (k === 'base') v.base = b;
      else if (k === 'extra') v.extra = e;
      else {
        seen = { base: v.base, extra: v.extra };
        v.total = op === '+' ? v.base + v.extra : v.base * v.extra;
      }
    }
    const pending = (['base', 'extra'] as const).filter(
      (k) => order.indexOf(k) > order.indexOf('total'),
    );
    return {
      interesting: pending.length > 0,
      code: `public class Main {
    public static void main(String[] args) {
        System.out.println(${names.cls}.${names.base} + " " + ${names.cls}.${names.extra} + " " + ${names.cls}.${names.total});
    }
}

class ${names.cls} {
${order.map(declared).join('\n')}
}`,
      output: `${b} ${e} ${v.total}`,
      why: `Static fields are initialized in source order, and all of them before \`main\` reads any. When \`${names.total}\` is computed, ${list(pending.map((k) => `\`${k === 'base' ? names.base : names.extra}\``))} ${pending.length === 1 ? 'has' : 'have'} not been initialized yet and still ${pending.length === 1 ? 'holds' : 'hold'} the default \`0\`, so \`${names.total}\` is ${seen.base} ${op} ${seen.extra} = ${v.total}. (The qualified \`${names.cls}.\` names make the forward reference legal; plain names would not compile.) By the time \`main\` prints, \`${names.base}\` and \`${names.extra}\` hold ${b} and ${e}, but \`${names.total}\` keeps the value it got.`,
    };
  },
});

export const classesObjectsGenerated: readonly QuestionSource[] = [
  ...objectState,
  ...staticCounter,
  ...tagged('shared', staticViaInstance),
  ...passByValueObject,
  ...tagged('list', passByValueList),
  ...initOrderBlocks,
  ...tagged('static', initOrderStatic),
];

// ================================================================ Inheritance and interfaces

const HIERARCHIES = [
  ['Device', 'Phone', 'SmartPhone', 'FoldPhone'],
  ['Shape', 'Polygon', 'Rectangle', 'Square'],
  ['Account', 'Savings', 'BonusSavings', 'KidsSavings'],
  ['Base', 'Middle', 'Leaf', 'Tip'],
  ['Vehicle', 'Car', 'SportsCar', 'RaceCar'],
] as const;

const superConstructorOrder = generatedOutputs({
  family: 'java-super-constructor-order',
  difficulty: 1,
  language: 'java',
  hints: [
    'A constructor first calls its superclass constructor (`super()`, implicitly if not written).',
    'Field initializers of a class run after its superclass constructor returns, before the rest of its own constructor.',
  ],
  count: 7,
  exclude: ['vehicle\ntruck', 'employee Ada\nmanager\nAda manages 3', 'ABC'],
  params: (r: Rng) => {
    const depth = r.int(2, 4);
    const fields = Array.from({ length: depth }, () => r.chance(0.5));
    if (!fields.some(Boolean)) return undefined;
    return { names: r.pick(HIERARCHIES).slice(0, depth), fields };
  },
  render: ({ names, fields }) => {
    const out: string[] = [];
    names.forEach((n, i) => {
      if (fields[i]) out.push(`${n} field`);
      out.push(`${n} constructor`);
    });
    const classes = names.map((n, i) => {
      const ext = i === 0 ? '' : ` extends ${names[i - 1]}`;
      const field = fields[i] ? `    private int id = Main.trace("${n} field");\n\n` : '';
      return `class ${n}${ext} {
${field}    ${n}() {
        System.out.println("${n} constructor");
    }
}`;
    });
    const leaf = names[names.length - 1]!;
    return {
      code: `public class Main {
    static int trace(String text) {
        System.out.println(text);
        return 1;
    }

    public static void main(String[] args) {
        new ${leaf}();
    }
}

${classes.join('\n\n')}`,
      output: lines(out),
      why: `\`new ${leaf}()\` starts with the implicit \`super()\` call, all the way up to \`${names[0]}\`, so the classes are initialized from the top down. Within each class, its field initializers run right after its superclass constructor returns and before its own constructor body: ${list(names.map((n, i) => (fields[i] ? `\`${n}\` prints its field line, then its constructor line` : `\`${n}\` has only its constructor line`)))}.`,
    };
  },
});

const ROWS = ['ada', 'linus', 'grace', 'alan', 'ken', 'barbara', 'tim', 'joan'] as const;

interface Format {
  readonly cls: string;
  readonly body: string;
  readonly apply: (row: string) => string;
  readonly text: string;
}

const FORMATS: readonly Format[] = [
  { cls: 'CsvExporter', body: 'row + ";"', apply: (s) => `${s};`, text: 'appends `;` to each row' },
  {
    cls: 'BracketExporter',
    body: '"[" + row + "]"',
    apply: (s) => `[${s}]`,
    text: 'wraps each row in brackets',
  },
  {
    cls: 'UpperExporter',
    body: 'row.toUpperCase() + "|"',
    apply: (s) => `${s.toUpperCase()}|`,
    text: 'uppercases each row and appends `|`',
  },
  {
    cls: 'LengthExporter',
    body: 'row.length() + ","',
    apply: (s) => `${s.length},`,
    text: "writes each row's length and `,`",
  },
  {
    cls: 'InitialExporter',
    body: 'row.charAt(0) + "."',
    apply: (s) => `${s.charAt(0)}.`,
    text: "writes each row's first letter and `.`",
  },
];

const templateMethod = generatedOutputs({
  family: 'java-template-method',
  difficulty: 2,
  language: 'java',
  hints: [
    'The superclass fixes the steps; subclasses fill in the abstract step and may override the hooks.',
    'A hook that is not overridden keeps the superclass’s default behavior.',
  ],
  count: 7,
  exclude: ['name;ada;linus;', 'nightly\nweekly +mail'],
  params: (r: Rng) => {
    const formats = r.sample(FORMATS, 2);
    return {
      rows: r.sample(ROWS, 3),
      subs: formats.map((f) => ({
        f,
        header: r.chance(0.5) ? r.pick(['rows:', '#', '>']) : undefined,
        minLength: r.chance(0.5) ? r.int(4, 5) : undefined,
      })),
    };
  },
  render: ({ rows, subs }) => {
    const results = subs.map((s) => {
      const kept = rows.filter((row) => s.minLength === undefined || row.length >= s.minLength);
      return { s, kept, out: (s.header ?? '') + kept.map(s.f.apply).join('') };
    });
    const classes = subs.map(
      (s) => `class ${s.f.cls} extends Exporter {
    String format(String row) { return ${s.f.body}; }${s.header ? `\n\n    @Override\n    String header() { return "${s.header}"; }` : ''}${s.minLength ? `\n\n    @Override\n    boolean skip(String row) { return row.length() < ${s.minLength}; }` : ''}
}`,
    );
    const explain = results.map(
      ({ s, kept, out }) =>
        `\`${s.f.cls}\` ${s.header ? `overrides \`header()\` with \`${s.header}\`` : 'keeps the empty default header'}, ${s.minLength ? `skips rows shorter than ${s.minLength} (keeping ${list(kept)})` : 'keeps every row'}, and its \`format\` ${s.f.text}: \`${out}\``,
    );
    return {
      interesting: results.every((x) => x.kept.length > 0),
      code: `public class Main {
    public static void main(String[] args) {
        String[] rows = {${rows.map((s) => `"${s}"`).join(', ')}};
        Exporter first = new ${subs[0]!.f.cls}();
        Exporter second = new ${subs[1]!.f.cls}();
        System.out.println(first.export(rows));
        System.out.println(second.export(rows));
    }
}

abstract class Exporter {
    final String export(String[] rows) {
        StringBuilder out = new StringBuilder(header());
        for (String row : rows) {
            if (!skip(row)) out.append(format(row));
        }
        return out.toString();
    }

    abstract String format(String row);

    String header() { return ""; }

    boolean skip(String row) { return false; }
}

${classes.join('\n\n')}`,
      output: lines(results.map((x) => x.out)),
      why: `\`export\` is the template: header, then each row that is not skipped, formatted. ${explain.map(cap).join('. ')}.`,
    };
  },
});

type NotifierKind = 'plain' | 'override' | 'superUpper' | 'superBang' | 'classWins';
const CHANNELS = ['email', 'sms', 'push', 'chat', 'pager'] as const;

const defaultMethods = generatedOutputs({
  family: 'java-interface-default-methods',
  difficulty: 3,
  language: 'java',
  hints: [
    'A class inherits a default method unless it, or a superclass, declares the method.',
    '`Interface.super.method()` calls the default from an overriding method; a superclass method always wins over a default.',
  ],
  count: 7,
  exclude: ['[email] hi\n[sms] HI', '180\n200', 'superclass'],
  params: (r: Rng) => ({
    kinds: r.sample<NotifierKind>(['plain', 'override', 'superUpper', 'superBang', 'classWins'], 3),
    channels: r.sample(CHANNELS, 3),
    message: r.pick(['hi', 'ready', 'done', 'ping', 'later']),
  }),
  render: ({ kinds, channels, message }) => {
    const impls = kinds.map((kind, i) => {
      const ch = channels[i]!;
      const cls = `${cap(ch)}Notifier`;
      const channel = `    public String channel() { return "${ch}"; }`;
      switch (kind) {
        case 'plain':
          return {
            cls,
            code: `class ${cls} implements Notifier {\n${channel}\n}`,
            out: `[${ch}] ${message}`,
            why: `\`${cls}\` inherits the default \`send\``,
          };
        case 'override':
          return {
            cls,
            code: `class ${cls} implements Notifier {\n${channel}\n\n    @Override\n    public String send(String message) {\n        return channel() + ": " + message;\n    }\n}`,
            out: `${ch}: ${message}`,
            why: `\`${cls}\` replaces it completely`,
          };
        case 'superUpper':
          return {
            cls,
            code: `class ${cls} implements Notifier {\n${channel}\n\n    @Override\n    public String send(String message) {\n        return Notifier.super.send(message.toUpperCase());\n    }\n}`,
            out: `[${ch}] ${message.toUpperCase()}`,
            why: `\`${cls}\` uppercases the message and then calls the default through \`Notifier.super\``,
          };
        case 'superBang':
          return {
            cls,
            code: `class ${cls} implements Notifier {\n${channel}\n\n    @Override\n    public String send(String message) {\n        return Notifier.super.send(message) + "!";\n    }\n}`,
            out: `[${ch}] ${message}!`,
            why: `\`${cls}\` calls the default through \`Notifier.super\` and appends \`!\``,
          };
        case 'classWins':
          return {
            cls,
            code: `class LegacySender {\n    public String send(String message) {\n        return "legacy " + message;\n    }\n}\n\nclass ${cls} extends LegacySender implements Notifier {\n${channel}\n}`,
            out: `legacy ${message}`,
            why: `\`${cls}\` inherits \`send\` from its superclass \`LegacySender\`, and a class method always wins over an interface default`,
          };
      }
    });
    return {
      code: `public class Main {
    public static void main(String[] args) {
        Notifier[] notifiers = {${impls.map((x) => `new ${x.cls}()`).join(', ')}};
        for (Notifier n : notifiers) {
            System.out.println(n.send("${message}"));
        }
    }
}

interface Notifier {
    String channel();

    default String send(String message) {
        return "[" + channel() + "] " + message;
    }
}

${impls.map((x) => x.code).join('\n\n')}`,
      output: lines(impls.map((x) => x.out)),
      why: `The default \`send\` formats \`[channel] message\`. ${impls.map((x) => `${cap(x.why)}: \`${x.out}\``).join('. ')}.`,
    };
  },
});

const staticInterfaceMethods = generatedOutputs({
  family: 'java-interface-default-methods',
  difficulty: 3,
  language: 'java',
  hints: [
    'Static interface methods are called on the interface name; default methods on an instance.',
    'Integer arithmetic truncates, and composing two discounts in a different order can change the result.',
  ],
  count: 7,
  exclude: ['[email] hi\n[sms] HI', '180\n200', 'superclass'],
  params: (r: Rng) => ({
    p: r.pick([5, 10, 15, 20, 25, 30]),
    m: r.int(2, 12) * 5,
    price: r.int(40, 400),
  }),
  render: ({ p, m, price }) => {
    const percent = (x: number) => x - idiv(x * p, 100);
    const minus = (x: number) => Math.max(0, x - m);
    const a1 = percent(price);
    const a = minus(a1);
    const b1 = minus(price);
    const bb = percent(b1);
    return {
      interesting: a !== bb,
      code: `public class Main {
    public static void main(String[] args) {
        Discount percentFirst = Discount.percent(${p}).then(Discount.minus(${m}));
        Discount minusFirst = Discount.minus(${m}).then(Discount.percent(${p}));
        System.out.println(percentFirst.apply(${price}));
        System.out.println(minusFirst.apply(${price}));
    }
}

interface Discount {
    int apply(int price);

    static Discount percent(int p) {
        return price -> price - price * p / 100;
    }

    static Discount minus(int amount) {
        return price -> Math.max(0, price - amount);
    }

    default Discount then(Discount next) {
        return price -> next.apply(apply(price));
    }
}`,
      output: `${a}\n${bb}`,
      why: `\`then\` is a default method: it applies this discount first, then \`next\`. Percent first: ${price} - ${price} * ${p} / 100 = ${a1}${(price * p) % 100 !== 0 || (b1 * p) % 100 !== 0 ? ' (`int` division drops the fraction)' : ''}, then minus ${m} gives ${a}. Minus first: ${price} - ${m} = ${b1}, then ${b1} - ${b1} * ${p} / 100 = ${bb}.`,
    };
  },
});

export const inheritanceInterfacesGenerated: readonly QuestionSource[] = [
  ...superConstructorOrder,
  ...templateMethod,
  ...defaultMethods,
  ...tagged('static', staticInterfaceMethods),
];

// ================================================================ Polymorphism

const DISPATCH = [
  ['Shipping', 'Standard', 'Express', 'Overnight'],
  ['Ticket', 'Regular', 'Premium', 'Vip'],
  ['Plan', 'Basic', 'Pro', 'Enterprise'],
] as const;

const dynamicDispatch = generatedOutputs({
  family: 'java-dynamic-dispatch',
  difficulty: 1,
  language: 'java',
  hints: [
    'The method that runs is chosen from the object’s runtime class, not the variable’s type.',
    'A subclass that does not override a method inherits it; `super.method()` calls the parent’s version.',
  ],
  count: 7,
  exclude: ['30', 'woof woof', 'TOTAL\n[total]'],
  params: (r: Rng) => {
    const picks = Array.from({ length: r.int(3, 5) }, () => r.int(0, 3));
    if (!picks.includes(3) || new Set(picks).size < 3) return undefined;
    return {
      names: r.pick(DISPATCH),
      base: r.int(3, 9),
      over: r.int(10, 30),
      plus: r.int(2, 15),
      picks,
    };
  },
  render: ({ names, base, over, plus, picks }) => {
    const [b, s1, s2, s3] = names;
    const cost = [base, base, over, over + plus];
    const total = picks.reduce((s, k) => s + cost[k]!, 0);
    const reason = [
      `\`${b}\` costs ${base}`,
      `\`${s1}\` inherits ${base}`,
      `\`${s2}\` overrides it with ${over}`,
      `\`${s3}\` adds ${plus} to \`super.cost()\`, which is \`${s2}\`'s ${over}, for ${over + plus}`,
    ];
    const used = [...new Set(picks)].sort();
    return {
      code: `import java.util.List;

public class Main {
    public static void main(String[] args) {
        List<${b}> items = List.of(${picks.map((k) => `new ${names[k]}()`).join(', ')});
        int total = 0;
        for (${b} item : items) total += item.cost();
        System.out.println(total);
    }
}

class ${b} {
    int cost() { return ${base}; }
}

class ${s1} extends ${b} {
}

class ${s2} extends ${b} {
    @Override
    int cost() { return ${over}; }
}

class ${s3} extends ${s2} {
    @Override
    int cost() { return super.cost() + ${plus}; }
}`,
      output: String(total),
      why: `Each call runs the \`cost()\` of the object's own class: ${list(used.map((k) => reason[k]!))}. The total is ${picks.map((k) => cost[k]).join(' + ')} = ${total}.`,
    };
  },
});

interface CtorField {
  readonly type: string;
  readonly name: string;
  readonly def: string;
  readonly literal: string;
  readonly shown: string;
}

const CTOR_FIELDS = (r: Rng): CtorField[] => {
  const owner = r.pick(['ada', 'linus', 'grace', 'alan']);
  const n = r.int(2, 99);
  const id = r.int(100, 999);
  return [
    { type: 'String', name: 'owner', def: 'null', literal: `"${owner}"`, shown: owner },
    { type: 'int', name: 'limit', def: '0', literal: String(n), shown: String(n) },
    { type: 'boolean', name: 'active', def: 'false', literal: 'true', shown: 'true' },
    { type: 'long', name: 'id', def: '0', literal: `${id}L`, shown: String(id) },
  ];
};

const CTOR_CLASSES = [
  ['Report', 'AuditedReport'],
  ['Widget', 'Button'],
  ['Account', 'LimitedAccount'],
  ['Task', 'ScheduledTask'],
] as const;

type Init = 'init' | 'before' | 'after';

const overridableInConstructor = generatedOutputs({
  family: 'java-overridable-in-constructor',
  difficulty: 5,
  language: 'java',
  hints: [
    'The superclass constructor runs before the subclass’s field initializers and constructor body.',
    'An overridden method called from the superclass constructor sees the subclass fields at their default values.',
  ],
  count: 7,
  exclude: ['null 0\nada 5', 'valid: false\n500'],
  params: (r: Rng) => {
    const fields = r.sample(CTOR_FIELDS(r), r.int(2, 3));
    const inits = fields.map(() => r.pick<Init>(['init', 'init', 'before', 'after']));
    if (!inits.includes('init')) return undefined;
    return { names: r.pick(CTOR_CLASSES), fields, inits };
  },
  render: ({ names, fields, inits }) => {
    const [base, sub] = names;
    const anyAfter = inits.includes('after');
    const show = (stage: 0 | 1 | 2) =>
      fields
        .map((f, i) =>
          stage === 0 || (stage === 1 && inits[i] === 'after')
            ? f.def === '0'
              ? '0'
              : f.def
            : f.shown,
        )
        .join(' ');
    const out = [show(0), show(1), ...(anyAfter ? [show(2)] : [])];
    const decl = fields
      .map(
        (f, i) => `    private ${f.type} ${f.name}${inits[i] === 'init' ? ` = ${f.literal}` : ''};`,
      )
      .join('\n');
    const assigns = (when: Init) =>
      fields.filter((_, i) => inits[i] === when).map((f) => `        ${f.name} = ${f.literal};`);
    const body = [...assigns('before'), '        describe();', ...assigns('after')].join('\n');
    const byKind = (k: Init) => fields.filter((_, i) => inits[i] === k).map((f) => `\`${f.name}\``);
    const after = byKind('after');
    return {
      code: `public class Main {
    public static void main(String[] args) {
        ${sub} item = new ${sub}();${anyAfter ? '\n        item.describe();' : ''}
    }
}

class ${base} {
    ${base}() {
        describe();
    }

    void describe() {
        System.out.println("${base.toLowerCase()}");
    }
}

class ${sub} extends ${base} {
${decl}

    ${sub}() {
${body}
    }

    @Override
    void describe() {
        System.out.println(${fields.map((f) => f.name).join(' + " " + ')});
    }
}`,
      output: lines(out),
      why: `\`new ${sub}()\` first runs \`${base}()\`, which calls the overridden \`describe()\` before any of \`${sub}\`'s initializers have run: every field still has its default (\`null\`, \`0\` or \`false\`), so it prints \`${out[0]}\`. Then the field initializers run, then the constructor body${byKind('before').length ? ` sets ${list(byKind('before'))} and` : ''} calls \`describe()\` again: \`${out[1]}\`.${anyAfter ? ` ${list(after)} ${after.length === 1 ? 'is' : 'are'} assigned only after that call, so only the last \`describe()\` from \`main\` shows every value: \`${out[2]}\`.` : ''}`,
    };
  },
});

type ArgKey =
  'objStr' | 'str' | 'intLit' | 'integerVar' | 'numberVar' | 'longLit' | 'charLit' | 'longVar';

const ARGS: Record<ArgKey, { decl?: string; expr: string; desc: string }> = {
  objStr: { decl: 'Object item = "pen";', expr: 'item', desc: '`item` (declared `Object`)' },
  str: { expr: '"pen"', desc: 'the `String` literal' },
  intLit: { expr: '7', desc: 'the `int` literal `7`' },
  integerVar: { decl: 'Integer count = 7;', expr: 'count', desc: '`count` (an `Integer`)' },
  numberVar: { decl: 'Number amount = 7;', expr: 'amount', desc: '`amount` (declared `Number`)' },
  longLit: { expr: '7L', desc: 'the `long` literal `7L`' },
  charLit: { expr: "'x'", desc: "the `char` `'x'`" },
  longVar: { decl: 'Long id = 7L;', expr: 'id', desc: '`id` (a `Long`)' },
};

interface OverloadSet {
  readonly params: readonly string[];
  readonly res: Record<ArgKey, readonly [string, string]>;
}

const OVERLOAD_SETS: readonly OverloadSet[] = [
  {
    params: ['Object', 'String', 'Integer'],
    res: {
      objStr: ['Object', 'the declared type `Object` decides, not the runtime `String`'],
      str: ['String', '`String` matches exactly'],
      intLit: [
        'Integer',
        'no overload takes an `int` directly, so it is boxed to `Integer`, the most specific match',
      ],
      integerVar: ['Integer', '`Integer` matches exactly'],
      numberVar: [
        'Object',
        'a `Number` is neither a `String` nor an `Integer`, so only `Object` fits',
      ],
      longLit: ['Object', 'it is boxed to `Long`, which only `Object` accepts'],
      charLit: ['Object', 'it is boxed to `Character`, which only `Object` accepts'],
      longVar: ['Object', 'a `Long` is not an `Integer`, so only `Object` fits'],
    },
  },
  {
    params: ['Object', 'long', 'Integer'],
    res: {
      objStr: ['Object', 'the declared type `Object` decides'],
      str: ['Object', 'there is no `String` overload, so `Object` is used'],
      intLit: ['long', 'widening `int` to `long` is tried before boxing to `Integer`'],
      integerVar: ['Integer', '`Integer` matches without unboxing, which beats unboxing to `long`'],
      numberVar: ['Object', 'a `Number` fits only `Object`'],
      longLit: ['long', '`long` matches exactly'],
      charLit: ['long', 'a `char` widens to `long` before any boxing is considered'],
      longVar: [
        'Object',
        '`Long` is an `Object` without unboxing, and that phase is tried before unboxing to `long`',
      ],
    },
  },
  {
    params: ['Object', 'Number', 'int'],
    res: {
      objStr: ['Object', 'the declared type `Object` decides'],
      str: ['Object', 'a `String` is not a `Number`, so only `Object` fits'],
      intLit: ['int', '`int` matches exactly'],
      integerVar: [
        'Number',
        '`Integer` is a `Number` without unboxing, which is tried before unboxing to `int`',
      ],
      numberVar: ['Number', '`Number` matches exactly'],
      longLit: [
        'Number',
        '`long` cannot narrow to `int`, so it is boxed to `Long`, and `Number` is more specific than `Object`',
      ],
      charLit: ['int', 'a `char` widens to `int` before any boxing is considered'],
      longVar: ['Number', 'a `Long` is a `Number`, more specific than `Object`'],
    },
  },
];

const overloadResolution = generatedOutputs({
  family: 'java-overload-resolution-output',
  difficulty: 3,
  language: 'java',
  hints: [
    'Overloads are chosen at compile time, from the declared types of the arguments.',
    'Exact matches and widening come first, then boxing and unboxing, then varargs.',
  ],
  count: 8,
  exclude: ['object string', 'string', 'long', 'Printer.object'],
  params: (r: Rng) => {
    const set = r.pick(OVERLOAD_SETS);
    const args = r.sample(Object.keys(ARGS) as ArgKey[], 3);
    const results = args.map((a) => set.res[a][0]);
    if (new Set(results).size < 2) return undefined;
    return { set, args, name: r.pick(['kind', 'describe', 'store']) };
  },
  render: ({ set, args, name }) => {
    const decls = args.map((a) => ARGS[a].decl).filter((d): d is string => d !== undefined);
    const results = args.map((a) => set.res[a][0]);
    return {
      code: `public class Main {
${set.params.map((p) => `    static String ${name}(${p} value) { return "${p}"; }`).join('\n')}

    public static void main(String[] args) {
${decls.map((d) => `        ${d}`).join('\n')}${decls.length ? '\n' : ''}        System.out.println(${args.map((a) => `${name}(${ARGS[a].expr})`).join(' + " " + ')});
    }
}`,
      output: results.join(' '),
      why: `The compiler picks each overload from the argument's declared type: ${list(args.map((a) => `for ${ARGS[a].desc}, ${set.res[a][1]} (\`${set.res[a][0]}\`)`))}.`,
    };
  },
});

const HIDING = [
  { p: 'Plan', c: 'ProPlan', pv: 'basic', cv: 'pro', ps: 'plan', cs: 'pro-plan' },
  { p: 'Vehicle', c: 'Truck', pv: 'vehicle', cv: 'truck', ps: 'generic', cs: 'heavy' },
  { p: 'Account', c: 'Savings', pv: 'account', cv: 'savings', ps: 'bank', cs: 'interest' },
  { p: 'Parser', c: 'JsonParser', pv: 'text', cv: 'json', ps: 'any', cs: 'strict' },
] as const;

type HidingExpr = 'field' | 'method' | 'cast' | 'describe' | 'staticVia' | 'staticChild';

const hidingNotOverriding = generatedOutputs({
  family: 'java-hiding-not-overriding-output',
  difficulty: 4,
  language: 'java',
  hints: [
    'Only instance methods are dispatched at run time.',
    'Fields and static methods are resolved from the declared type: a subclass hides them, it does not override them.',
  ],
  count: 7,
  exclude: ['basic pro', 'generic json', 'parent'],
  params: (r: Rng) => {
    const exprs = r.sample<HidingExpr>(
      ['field', 'method', 'cast', 'describe', 'staticVia', 'staticChild'],
      3,
    );
    const traps = exprs.filter((e) => e === 'field' || e === 'describe' || e === 'staticVia');
    if (traps.length === 0 || traps.length === 3) return undefined;
    return { h: r.pick(HIDING), exprs };
  },
  render: ({ h, exprs }) => {
    const table: Record<HidingExpr, { code: string; value: string; why: string }> = {
      field: {
        code: 'item.name',
        value: h.pv,
        why: `\`item.name\` reads the field of the declared type \`${h.p}\`: \`${h.pv}\``,
      },
      method: {
        code: 'item.name()',
        value: h.cv,
        why: `\`item.name()\` is overridden, so \`${h.c}.name()\` runs and reads its own field: \`${h.cv}\``,
      },
      cast: {
        code: `((${h.c}) item).name`,
        value: h.cv,
        why: `\`((${h.c}) item).name\` reads the field through the type \`${h.c}\`: \`${h.cv}\``,
      },
      describe: {
        code: 'item.describe()',
        value: h.pv,
        why: `\`describe()\` exists only in \`${h.p}\`, and inside it \`name\` means \`${h.p}\`'s field: \`${h.pv}\``,
      },
      staticVia: {
        code: 'item.kind()',
        value: h.ps,
        why: `\`item.kind()\` is a static method called through a variable, resolved from the declared type \`${h.p}\`: \`${h.ps}\``,
      },
      staticChild: {
        code: `${h.c}.kind()`,
        value: h.cs,
        why: `\`${h.c}.kind()\` names the subclass method explicitly: \`${h.cs}\``,
      },
    };
    const used = exprs.map((e) => table[e]);
    return {
      code: `public class Main {
    public static void main(String[] args) {
        ${h.p} item = new ${h.c}();
        System.out.println(${used.map((u) => u.code).join(' + " " + ')});
    }
}

class ${h.p} {
    String name = "${h.pv}";

    String name() { return name; }

    String describe() { return name; }

    static String kind() { return "${h.ps}"; }
}

class ${h.c} extends ${h.p} {
    String name = "${h.cv}";

    @Override
    String name() { return name; }

    static String kind() { return "${h.cs}"; }
}`,
      output: used.map((u) => u.value).join(' '),
      why: `A \`${h.c}\` object has both \`name\` fields; only the instance method \`name()\` is overridden. ${used.map((u) => cap(u.why)).join('. ')}.`,
    };
  },
});

export const polymorphismGenerated: readonly QuestionSource[] = [
  ...dynamicDispatch,
  ...overridableInConstructor,
  ...overloadResolution,
  ...hidingNotOverriding,
];

// ================================================================ Records and enums

interface RecordShape {
  readonly name: string;
  readonly comps: readonly { readonly type: 'int' | 'long' | 'String'; readonly name: string }[];
  readonly values: (r: Rng) => (string | number)[];
}

const RECORDS: readonly RecordShape[] = [
  {
    name: 'Point',
    comps: [
      { type: 'int', name: 'x' },
      { type: 'int', name: 'y' },
    ],
    values: (r) => [r.int(-9, 9), r.int(-9, 9)],
  },
  {
    name: 'Money',
    comps: [
      { type: 'long', name: 'cents' },
      { type: 'String', name: 'currency' },
    ],
    values: (r) => [r.int(1, 99) * 50, r.pick(['EUR', 'USD', 'GBP'])],
  },
  {
    name: 'Seat',
    comps: [
      { type: 'String', name: 'row' },
      { type: 'int', name: 'number' },
    ],
    values: (r) => [r.pick(['A', 'B', 'C', 'F']), r.int(1, 30)],
  },
  {
    name: 'Version',
    comps: [
      { type: 'int', name: 'major' },
      { type: 'int', name: 'minor' },
      { type: 'int', name: 'patch' },
    ],
    values: (r) => [r.int(1, 5), r.int(0, 12), r.int(0, 9)],
  },
];

const literal = (v: string | number): string => (typeof v === 'string' ? `"${v}"` : String(v));

const recordBasics = generatedOutputs({
  family: 'java-record-basics',
  difficulty: 1,
  language: 'java',
  hints: [
    'A record’s `equals` compares its components; `==` compares references.',
    'A record’s `toString` is `Name[component=value, ...]`.',
  ],
  count: 7,
  exclude: [
    'pen 750\nOrderLine[product=pen, quantity=3, unitCents=250]',
    'true false\ntrue',
    'ada@old.example\nada@new.example',
  ],
  params: (r: Rng) => {
    const shape = r.pick(RECORDS);
    const a = shape.values(r);
    const bSame = r.chance(0.6);
    const b = bSame ? [...a] : shape.values(r);
    const c = shape.values(r);
    return { shape, a, b, c, printB: r.chance(0.5) };
  },
  render: ({ shape, a, b, c, printB }) => {
    const eq = (x: readonly (string | number)[], y: readonly (string | number)[]) =>
      x.every((v, i) => v === y[i]);
    const show = (v: readonly (string | number)[]) =>
      `${shape.name}[${shape.comps.map((cp, i) => `${cp.name}=${v[i]}`).join(', ')}]`;
    const ab = eq(a, b);
    const ac = eq(a, c);
    const printed = printB ? b : c;
    const ctor = (v: readonly (string | number)[]) =>
      `new ${shape.name}(${v.map(literal).join(', ')})`;
    return {
      interesting: !ac,
      code: `public class Main {
    public static void main(String[] args) {
        ${shape.name} a = ${ctor(a)};
        ${shape.name} b = ${ctor(b)};
        ${shape.name} c = ${ctor(c)};
        System.out.println(a.equals(b) + " " + (a == b) + " " + a.equals(c));
        System.out.println(${printB ? 'b' : 'c'});
    }
}

record ${shape.name}(${shape.comps.map((cp) => `${cp.type} ${cp.name}`).join(', ')}) {}`,
      output: `${ab} false ${ac}\n${show(printed)}`,
      why: `The generated \`equals\` compares every component: \`a\` and \`b\` ${ab ? 'have the same values, so it is `true`' : 'differ in at least one component, so it is `false`'}, and \`a\` and \`c\` differ, so \`false\`. \`a == b\` compares references, and two \`new\` objects are never the same reference: \`false\`. The generated \`toString\` lists the components by name: \`${show(printed)}\`.`,
    };
  },
});

type Compact = 'range' | 'clamp' | 'sku' | 'round';

const compactConstructors = generatedOutputs({
  family: 'java-compact-constructors',
  difficulty: 2,
  language: 'java',
  hints: [
    'A compact constructor runs before the fields are assigned; reassigning a parameter there changes the stored value.',
    'Integer division truncates toward zero.',
  ],
  count: 8,
  exclude: ['[ada@example.com]', 'Page[number=0, size=20] Page[number=3, size=50]', '15 30'],
  params: (r: Rng) => {
    const kind = r.pick<Compact>(['range', 'clamp', 'sku', 'round']);
    switch (kind) {
      case 'range':
        return { kind, inputs: [r.int(1, 20), r.int(1, 20), r.int(1, 20), r.int(1, 20)], max: 0 };
      case 'clamp':
        return { kind, inputs: [r.int(-20, 120), r.int(-20, 120)], max: r.pick([50, 99, 100]) };
      case 'round':
        return { kind, inputs: [r.int(1, 99), r.int(-49, -1)], max: 0 };
      case 'sku':
        return {
          kind,
          inputs: [
            r.pick(['  ab-12 ', 'xk-7  ', ' Qa-3', ' mm-40 ']),
            r.pick(['ZZ-1', ' zz-1', 'b-20 ']),
          ],
          max: 0,
        };
    }
  },
  render: ({ kind, inputs, max }) => {
    let code: string;
    let out: string;
    let why: string;
    let changed: boolean;
    if (kind === 'range') {
      const [a, b, c, d] = inputs as number[];
      const norm = (x: number, y: number) => (x > y ? [y, x] : [x, y]);
      const [p, q] = [norm(a!, b!), norm(c!, d!)];
      changed = a! > b! || c! > d!;
      out = `Range[low=${p[0]}, high=${p[1]}] Range[low=${q[0]}, high=${q[1]}]`;
      code = `public class Main {
    public static void main(String[] args) {
        System.out.println(new Range(${a}, ${b}) + " " + new Range(${c}, ${d}));
    }
}

record Range(int low, int high) {
    Range {
        if (low > high) {
            int swap = low;
            low = high;
            high = swap;
        }
    }
}`;
      why = `The compact constructor swaps the bounds when \`low > high\`, and the fields get the swapped parameter values: \`Range(${a}, ${b})\` ${a! > b! ? 'is swapped' : 'is already in order'} and \`Range(${c}, ${d})\` ${c! > d! ? 'is swapped' : 'is already in order'}.`;
      if (a === b || c === d) changed = false;
    } else if (kind === 'clamp') {
      const vals = inputs as number[];
      const clamp = (v: number) => Math.max(0, Math.min(v, max));
      changed = vals.some((v) => clamp(v) !== v);
      out = vals.map((v) => `Quantity[value=${clamp(v)}]`).join(' ');
      code = `public class Main {
    public static void main(String[] args) {
        System.out.println(${vals.map((v) => `new Quantity(${v})`).join(' + " " + ')});
    }
}

record Quantity(int value) {
    Quantity {
        value = Math.max(0, Math.min(value, ${max}));
    }
}`;
      why = `The compact constructor reassigns the parameter \`value\` before the field is set, clamping it to 0..${max}: ${list(vals.map((v) => (clamp(v) === v ? `${v} stays` : `${v} becomes ${clamp(v)}`)))}.`;
    } else if (kind === 'round') {
      const vals = inputs as number[];
      const round = (v: number) => idiv(v, 5) * 5;
      changed = vals.some((v) => round(v) !== v);
      out = vals.map((v) => `Price[cents=${round(v)}]`).join(' ');
      code = `public class Main {
    public static void main(String[] args) {
        System.out.println(${vals.map((v) => `new Price(${v})`).join(' + " " + ')});
    }
}

record Price(int cents) {
    Price {
        cents = cents / 5 * 5;
    }
}`;
      why = `\`cents / 5 * 5\` rounds to a multiple of 5 with integer division, which truncates toward zero: ${list(vals.map((v) => (round(v) === v ? `${v} stays` : `${v} becomes ${round(v)}`)))}${vals.some((v) => v < 0 && round(v) !== v) ? ', so the negative price is rounded up, toward zero, not down' : ''}.`;
    } else {
      const vals = inputs as string[];
      const norm = (s: string) => s.trim().toUpperCase();
      changed = true;
      out = vals.map((v) => `[${norm(v)}]`).join(' ');
      code = `public class Main {
    public static void main(String[] args) {
        Sku first = new Sku("${vals[0]}");
        Sku second = new Sku("${vals[1]}");
        System.out.println("[" + first.code() + "] [" + second.code() + "]");
    }
}

record Sku(String code) {
    Sku {
        code = code.strip().toUpperCase();
    }
}`;
      why = `The compact constructor reassigns the parameter \`code\`, and the field is assigned from it afterward: surrounding spaces are stripped and the letters uppercased, so the accessors return ${list(vals.map((v) => `\`${norm(v)}\``))}.`;
    }
    return { interesting: changed, code, output: out, why };
  },
});

const ENUMS = [
  { name: 'Level', values: ['TRACE', 'DEBUG', 'INFO', 'WARN', 'ERROR'] },
  { name: 'Size', values: ['SMALL', 'MEDIUM', 'LARGE', 'XLARGE'] },
  { name: 'Status', values: ['NEW', 'PAID', 'PACKED', 'SHIPPED', 'DELIVERED'] },
  { name: 'Day', values: ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'] },
] as const;

const enumBasics = generatedOutputs({
  family: 'java-enum-basics',
  difficulty: 1,
  language: 'java',
  hints: [
    '`ordinal()` is the zero-based position in the declaration; `values()` returns the constants in that order.',
    '`compareTo` compares positions: for enums it returns the difference of the ordinals.',
  ],
  count: 7,
  exclude: ['PAID 1 4\ntrue', '70 Team', '4'],
  params: (r: Rng) => {
    const e = r.pick(ENUMS);
    const n = e.values.length;
    const [i, j] = r.sample(
      Array.from({ length: n }, (_, k) => k),
      2,
    ) as [number, number];
    return { e, i, j, k: r.int(0, n - 1) };
  },
  render: ({ e, i, j, k }) => {
    const a = e.values[i]!;
    const b = e.values[j]!;
    return {
      code: `public class Main {
    public static void main(String[] args) {
        ${e.name} a = ${e.name}.valueOf("${a}");
        ${e.name} b = ${e.name}.${b};
        System.out.println(a.ordinal() + " " + b.compareTo(a) + " " + ${e.name}.values()[${k}]);
    }
}

enum ${e.name} { ${e.values.join(', ')} }`,
      output: `${i} ${j - i} ${e.values[k]}`,
      why: `Ordinals count from 0 in declaration order, so \`${a}\` is ${i}. \`b.compareTo(a)\` is \`${b}\`'s ordinal minus \`${a}\`'s: ${j} - ${i} = ${j - i}. \`values()[${k}]\` is the constant at position ${k}, \`${e.values[k]}\`.`,
    };
  },
});

const TIERS = ['BRONZE', 'SILVER', 'GOLD', 'PLATINUM', 'COPPER'] as const;

const enumFields = generatedOutputs({
  family: 'java-enum-basics',
  difficulty: 1,
  language: 'java',
  hints: [
    'Enum constants can carry fields set by the enum’s constructor.',
    '`values()` returns the constants in declaration order.',
  ],
  count: 6,
  exclude: ['PAID 1 4\ntrue', '70 Team', '4'],
  params: (r: Rng) => {
    const names = TIERS.slice(0, r.int(3, 5));
    const prices = names.map(() => r.int(0, 12) * 5);
    const min = r.int(2, 8) * 5;
    const picked = prices.filter((p) => p >= min).length;
    if (picked < 2 || picked === names.length) return undefined;
    return { names, prices, min };
  },
  render: ({ names, prices, min }) => {
    const kept = names.filter((_, i) => prices[i]! >= min);
    const total = prices.filter((p) => p >= min).reduce((s, p) => s + p, 0);
    return {
      code: `public class Main {
    public static void main(String[] args) {
        int total = 0;
        String picked = "";
        for (Tier t : Tier.values()) {
            if (t.price() >= ${min}) {
                total += t.price();
                picked += t.name().charAt(0);
            }
        }
        System.out.println(total + " " + picked);
    }
}

enum Tier {
    ${names.map((n, i) => `${n}(${prices[i]})`).join(', ')};

    private final int price;

    Tier(int price) {
        this.price = price;
    }

    int price() { return price; }
}`,
      output: `${total} ${kept.map((k) => k.charAt(0)).join('')}`,
      why: `\`values()\` visits the constants in declaration order. The tiers priced at least ${min} are ${list(kept.map((k) => `\`${k}\` (${prices[names.indexOf(k)]})`))}: their prices add up to ${total}, and their first letters, in that order, are \`${kept.map((k) => k.charAt(0)).join('')}\`.`,
    };
  },
});

type FeeKind = 'FLAT' | 'PERCENT' | 'CAPPED' | 'TIERED';

const enumConstantBodies = generatedOutputs({
  family: 'java-enum-behavior',
  difficulty: 3,
  language: 'java',
  hints: [
    'Each enum constant can have its own body that implements the abstract method.',
    'Integer arithmetic truncates: `amount * 3 / 100` drops the fraction.',
  ],
  count: 7,
  exclude: ['FLAT 25\nPERCENT 30', '{LOW=7, HIGH=3, CRITICAL=1}\ntrue', 'true\nfalse'],
  params: (r: Rng) => {
    const order: FeeKind[] = ['FLAT', 'PERCENT', 'CAPPED', 'TIERED'];
    const kinds = order.filter(() => r.chance(0.7));
    if (kinds.length < 2 || kinds.length > 3) return undefined;
    return {
      kinds,
      amount: r.int(150, 2500),
      flat: r.int(1, 9) * 5,
      p: r.int(2, 7),
      cap: r.int(2, 8) * 10,
      t: r.int(5, 20) * 100,
      lo: r.int(1, 5) * 10,
      hi: r.int(6, 12) * 10,
    };
  },
  render: ({ kinds, amount, flat, p, cap: capValue, t, lo, hi }) => {
    const pct = idiv(amount * p, 100);
    const def: Record<FeeKind, { body: string; value: number; why: string }> = {
      FLAT: { body: `return ${flat};`, value: flat, why: `\`FLAT\` ignores the amount: ${flat}` },
      PERCENT: {
        body: `return amount * ${p} / 100;`,
        value: pct,
        why: `\`PERCENT\` is ${amount} * ${p} / 100 = ${amount * p} / 100 = ${pct} (truncated)`,
      },
      CAPPED: {
        body: `return Math.min(amount * ${p} / 100, ${capValue});`,
        value: Math.min(pct, capValue),
        why: `\`CAPPED\` is the smaller of ${pct} and ${capValue}: ${Math.min(pct, capValue)}`,
      },
      TIERED: {
        body: `return amount >= ${t} ? ${hi} : ${lo};`,
        value: amount >= t ? hi : lo,
        why: `\`TIERED\`: ${amount} is ${amount >= t ? 'at least' : 'below'} ${t}, so ${amount >= t ? hi : lo}`,
      },
    };
    return {
      code: `public class Main {
    public static void main(String[] args) {
        for (Fee fee : Fee.values()) {
            System.out.println(fee + " " + fee.on(${amount}));
        }
    }
}

enum Fee {
${kinds
  .map(
    (k) => `    ${k} {
        int on(int amount) { ${def[k].body} }
    }`,
  )
  .join(',\n')};

    abstract int on(int amount);
}`,
      output: lines(kinds.map((k) => `${k} ${def[k].value}`)),
      why: `\`values()\` returns the constants in declaration order, and each call runs that constant's own \`on\`: ${list(kinds.map((k) => def[k].why))}.`,
    };
  },
});

const TEXT_LINES = [
  ['SELECT id', 'FROM orders', 'WHERE paid'],
  ['{', '"id": 7', '}'],
  ['Dear Ada', 'Thanks', 'Bye'],
  ['- milk', '- eggs', '- bread'],
] as const;

const textBlocks = generatedOutputs({
  family: 'java-text-blocks',
  difficulty: 3,
  language: 'java',
  hints: [
    'The common leading whitespace of the content lines and of the closing `"""` line is removed.',
    'A closing `"""` on its own line adds a final line break; at the end of the last line it does not.',
  ],
  count: 7,
  exclude: [
    '3 true\n.."id":.7',
    '..SELECT.*|FROM.orders',
    'Dear Ada,\nyour order 42 has shipped. Thank you!',
  ],
  params: (r: Rng) => {
    const content = r.pick(TEXT_LINES);
    const indents = content.map(() => r.pick([0, 0, 2, 4]));
    const closing = r.pick<'own' | 'inline'>(['own', 'own', 'inline']);
    const closeIndent = closing === 'own' ? r.pick([-4, -2, 0, 2]) : 0;
    return { content, indents, closing, closeIndent };
  },
  render: ({ content, indents, closing, closeIndent }) => {
    const base = 12;
    const all = closing === 'own' ? [...indents, closeIndent] : [...indents];
    const strip = Math.min(...all);
    const result = content.map((l, i) => ' '.repeat(indents[i]! - strip) + l);
    const text = result.join('\n') + (closing === 'own' ? '\n' : '');
    const out = text.replaceAll(' ', '.').replaceAll('\n', '|');
    const src = content.map((l, i) => ' '.repeat(base + indents[i]!) + l);
    const body =
      closing === 'own'
        ? `${src.join('\n')}\n${' '.repeat(base + closeIndent)}""";`
        : `${src.join('\n')}""";`;
    const minContent = Math.min(...indents);
    const closingNote =
      closing === 'inline'
        ? 'The closing `"""` ends the last line, so it does not count for the indentation and there is no final line break'
        : closeIndent < minContent
          ? `The closing \`"""\` sits ${minContent - closeIndent} columns left of the leftmost content line, so it sets the margin and every line keeps at least ${minContent - closeIndent} leading spaces; it also adds a final line break`
          : 'The closing `"""` is not left of the content, so the leftmost content line sets the margin; it adds a final line break';
    return {
      code: `public class Main {
    public static void main(String[] args) {
        String text = """
${body}
        System.out.println(text.replace(' ', '.').replace("\\n", "|"));
    }
}`,
      output: out,
      why: `${closingNote}. The common indentation is removed and the rest is kept, so the text is ${result.map((l) => `\`${l.replaceAll(' ', '.')}\``).join(', ')}${closing === 'own' ? ' plus a final `\\n`' : ''}; spaces print as \`.\` and line breaks as \`|\`.`,
    };
  },
});

export const recordsEnumsGenerated: readonly QuestionSource[] = [
  ...recordBasics,
  ...compactConstructors,
  ...enumBasics,
  ...tagged('fields', enumFields),
  ...enumConstantBodies,
  ...textBlocks,
];

// ================================================================ Switch and pattern matching

const GRADE_SCHEMES = [
  {
    cases: [
      [[10, 9], 'A'],
      [[8], 'B'],
      [[7], 'C'],
    ],
    fallback: 'F',
  },
  {
    cases: [
      [[10, 9, 8], 'A'],
      [[7, 6], 'B'],
      [[5], 'C'],
    ],
    fallback: 'F',
  },
  {
    cases: [
      [[10], 'S'],
      [[9], 'A'],
      [[8, 7], 'B'],
    ],
    fallback: 'C',
  },
] as const;

const switchGrades = generatedOutputs({
  family: 'java-switch-expressions',
  difficulty: 1,
  language: 'java',
  hints: [
    'An arrow case can list several labels; `default` handles everything else.',
    'Integer division truncates: `79 / 10` is `7`.',
  ],
  count: 7,
  exclude: ['weekend, weekday', '1499\n499', 'ABCF'],
  params: (r: Rng) => ({
    scheme: r.pick(GRADE_SCHEMES),
    scores: Array.from({ length: 4 }, () =>
      r.pick([r.int(0, 100), r.int(6, 9) * 10 - 1, r.int(6, 9) * 10]),
    ),
  }),
  render: ({ scheme, scores }) => {
    const grade = (s: number): string =>
      scheme.cases.find(([labels]) => (labels as readonly number[]).includes(idiv(s, 10)))?.[1] ??
      scheme.fallback;
    const out = scores.map(grade).join('');
    return {
      interesting: new Set(out).size >= 3,
      code: `public class Main {
    static char grade(int score) {
        return switch (score / 10) {
${scheme.cases.map(([labels, g]) => `            case ${labels.join(', ')} -> '${g}';`).join('\n')}
            default -> '${scheme.fallback}';
        };
    }

    public static void main(String[] args) {
        System.out.println("" + ${scores.map((s) => `grade(${s})`).join(' + ')});
    }
}`,
      output: out,
      why: `\`score / 10\` truncates, so the scores give ${list(scores.map((s) => `${s} / 10 = ${idiv(s, 10)}, \`${grade(s)}\``))}. The leading \`""\` makes \`+\` join the characters as text.`,
    };
  },
});

const switchYield = generatedOutputs({
  family: 'java-switch-expressions',
  difficulty: 1,
  language: 'java',
  hints: [
    'A case block in a switch expression produces its value with `yield`.',
    'Only the matching case runs: there is no fall-through with arrows.',
  ],
  count: 7,
  exclude: ['weekend, weekday', '1499\n499', 'ABCF'],
  params: (r: Rng) => ({
    standard: r.int(3, 6) * 100 - 1,
    express: r.int(8, 13) * 100 - 1,
    limit: r.int(2, 10),
    extra: r.int(1, 6) * 100,
    calls: r.sample(
      [
        ['express', r.int(1, 4)],
        ['express', r.int(11, 20)],
        ['standard', r.int(1, 20)],
        ['pickup', r.int(1, 20)],
      ] as [string, number][],
      3,
    ),
  }),
  render: ({ standard, express, limit, extra, calls }) => {
    const cost = (m: string, w: number) =>
      m === 'standard' ? standard : m === 'pickup' ? 0 : w > limit ? express + extra : express;
    const why = calls.map(([m, w]) =>
      m === 'express'
        ? `\`express\` with ${w} kg ${w > limit ? `is over ${limit} kg, so the block yields ${express} + ${extra} = ${express + extra}` : `is not over ${limit} kg, so the block yields ${express}`}`
        : `\`${m}\` returns ${cost(m, w)}, whatever the weight`,
    );
    return {
      interesting: calls.some(([m]) => m === 'express'),
      code: `public class Main {
    static int shippingCents(String method, int weightKg) {
        return switch (method) {
            case "standard" -> ${standard};
            case "pickup" -> 0;
            case "express" -> {
                int base = ${express};
                yield weightKg > ${limit} ? base + ${extra} : base;
            }
            default -> throw new IllegalArgumentException(method);
        };
    }

    public static void main(String[] args) {
${calls.map(([m, w]) => `        System.out.println(shippingCents("${m}", ${w}));`).join('\n')}
    }
}`,
      output: lines(calls.map(([m, w]) => String(cost(m, w)))),
      why: `${why.map(cap).join('. ')}.`,
    };
  },
});

interface Pv {
  readonly code: string;
  readonly kind: 'string' | 'int' | 'other';
  readonly s?: string;
  readonly n?: number;
  readonly note?: string;
}

const PATTERN_VALUES: readonly Pv[] = [
  { code: '"hello"', kind: 'string', s: 'hello' },
  { code: '"ok"', kind: 'string', s: 'ok' },
  { code: '" "', kind: 'string', s: ' ' },
  { code: '""', kind: 'string', s: '' },
  { code: '41', kind: 'int', n: 41 },
  { code: '7', kind: 'int', n: 7 },
  { code: '5L', kind: 'other', note: '`5L` is boxed to a `Long`, not an `Integer`' },
  { code: "'x'", kind: 'other', note: "`'x'` is boxed to a `Character`, not a `String`" },
  { code: 'null', kind: 'other', note: '`null` is never an instance of anything' },
];

const instanceofPatterns = generatedOutputs({
  family: 'java-instanceof-patterns',
  difficulty: 2,
  language: 'java',
  hints: [
    '`instanceof` with a pattern tests the runtime type and binds a variable when it matches.',
    'The condition after `&&` only runs, and only matters, when the pattern matched.',
  ],
  count: 7,
  exclude: ['text of length 5\nnumber 42\nunsupported', '10 0', 'false\nnothing'],
  params: (r: Rng) => {
    const values = r.sample(PATTERN_VALUES, r.int(3, 4));
    if (!values.some((v) => v.kind === 'other') || !values.some((v) => v.kind !== 'other'))
      return undefined;
    return {
      values,
      guard: r.pick(['notBlank', 'long'] as const),
      op: r.pick([
        ['+', 1],
        ['*', 2],
        ['-', 1],
      ] as const),
    };
  },
  render: ({ values, guard, op }) => {
    const guardCode = guard === 'notBlank' ? '!s.isBlank()' : 's.length() > 2';
    const passes = (s: string) => (guard === 'notBlank' ? s.trim() !== '' : s.length > 2);
    const calc = (n: number) => (op[0] === '+' ? n + op[1] : op[0] === '*' ? n * op[1] : n - op[1]);
    const res = values.map((v) => {
      if (v.kind === 'string') {
        const ok = passes(v.s!);
        return {
          out: ok ? `text of length ${v.s!.length}` : 'unsupported',
          why: ok
            ? `\`${v.code}\` is a \`String\` and passes \`${guardCode}\``
            : `\`${v.code}\` is a \`String\` but fails \`${guardCode}\`, and it is not an \`Integer\``,
        };
      }
      if (v.kind === 'int')
        return { out: `number ${calc(v.n!)}`, why: `\`${v.code}\` is boxed to an \`Integer\`` };
      return { out: 'unsupported', why: v.note! };
    });
    return {
      code: `public class Main {
    static String describe(Object value) {
        if (value instanceof String s && ${guardCode}) {
            return "text of length " + s.length();
        }
        if (value instanceof Integer i) {
            return "number " + (i ${op[0]} ${op[1]});
        }
        return "unsupported";
    }

    public static void main(String[] args) {
${values.map((v) => `        System.out.println(describe(${v.code}));`).join('\n')}
    }
}`,
      output: lines(res.map((x) => x.out)),
      why: `${res.map((x) => `${cap(x.why)}: \`${x.out}\``).join('. ')}.`,
    };
  },
});

const CITIES = [
  ['Berlin', 'DE'],
  ['Munich', 'DE'],
  ['Paris', 'FR'],
  ['Lyon', 'FR'],
  ['Rome', 'IT'],
  ['Madrid', 'ES'],
  ['Vienna', 'AT'],
] as const;

const recordPatternsRoute = generatedOutputs({
  family: 'java-record-patterns',
  difficulty: 3,
  language: 'java',
  hints: [
    'Nested record patterns take a record apart in one step; `when` adds a condition.',
    'Cases are tried from top to bottom, and the first match wins.',
  ],
  count: 7,
  exclude: ['10.0', 'domestic to Berlin\nfreight to FR\nparcel to IT', 'o-7 large'],
  params: (r: Rng) => {
    const home = r.pick(['DE', 'FR'] as const);
    const limit = r.int(2, 5) * 5;
    const shipments = r.sample(CITIES, 3).map(([city, country]) => ({
      city,
      country,
      weight: r.pick([r.int(1, limit), r.int(limit + 1, 40)]),
    }));
    const both = shipments.some((s) => s.country === home && s.weight > limit);
    if (!both) return undefined;
    return { home, limit, shipments, freightFirst: r.chance(0.5) };
  },
  render: ({ home, limit, shipments, freightFirst }) => {
    const domestic = `            case Shipment(Address(var city, var country), var weight) when country.equals("${home}") -> "domestic to " + city;`;
    const freight = `            case Shipment(Address(var city, var country), var weight) when weight > ${limit} -> "freight to " + country;`;
    const route = (s: (typeof shipments)[number]): string => {
      const d = s.country === home;
      const f = s.weight > limit;
      if (freightFirst)
        return f
          ? `freight to ${s.country}`
          : d
            ? `domestic to ${s.city}`
            : `parcel to ${s.country}`;
      return d ? `domestic to ${s.city}` : f ? `freight to ${s.country}` : `parcel to ${s.country}`;
    };
    const both = shipments.find((s) => s.country === home && s.weight > limit)!;
    return {
      code: `public class Main {
    static String route(Shipment s) {
        return switch (s) {
${freightFirst ? `${freight}\n${domestic}` : `${domestic}\n${freight}`}
            case Shipment(var address, var weight) -> "parcel to " + address.country();
        };
    }

    public static void main(String[] args) {
${shipments.map((s) => `        System.out.println(route(new Shipment(new Address("${s.city}", "${s.country}"), ${s.weight})));`).join('\n')}
    }
}

record Address(String city, String country) {}
record Shipment(Address to, int weight) {}`,
      output: lines(shipments.map(route)),
      why: `Cases are tried in order. ${freightFirst ? `The weight guard (over ${limit}) comes first` : `The country guard (\`${home}\`) comes first`}, so the ${both.weight} kg shipment to ${both.city}, which satisfies both guards, prints \`${route(both)}\`. ${shipments
        .filter((s) => s !== both)
        .map((s) => `${s.city} (${s.country}, ${s.weight} kg) gives \`${route(s)}\``)
        .join('; ')}.`,
    };
  },
});

type ShapeV =
  | { kind: 'Rect'; a: number; b: number }
  | { kind: 'Square'; a: number }
  | { kind: 'Triangle'; a: number; b: number };

const recordPatternsAreas = generatedOutputs({
  family: 'java-record-patterns',
  difficulty: 3,
  language: 'java',
  hints: [
    'A record pattern binds the components directly: `case Rect(int w, int h)`.',
    'With `int` components, `base * height / 2` uses integer division.',
  ],
  count: 7,
  exclude: ['10.0', 'domestic to Berlin\nfreight to FR\nparcel to IT', 'o-7 large'],
  params: (r: Rng) => {
    const shapes: ShapeV[] = Array.from({ length: 3 }, () =>
      r.pick<ShapeV>([
        { kind: 'Rect', a: r.int(2, 9), b: r.int(2, 9) },
        { kind: 'Square', a: r.int(2, 9) },
        { kind: 'Triangle', a: r.int(2, 9), b: r.int(2, 9) },
      ]),
    );
    if (!shapes.some((s) => s.kind === 'Triangle' && (s.a * s.b) % 2 === 1)) return undefined;
    return { shapes };
  },
  render: ({ shapes }) => {
    const area = (s: ShapeV) =>
      s.kind === 'Rect' ? s.a * s.b : s.kind === 'Square' ? s.a * s.a : idiv(s.a * s.b, 2);
    const ctor = (s: ShapeV) =>
      s.kind === 'Square' ? `new Square(${s.a})` : `new ${s.kind}(${s.a}, ${s.b})`;
    const explain = (s: ShapeV) =>
      s.kind === 'Rect'
        ? `\`Rect\` ${s.a} * ${s.b} = ${area(s)}`
        : s.kind === 'Square'
          ? `\`Square\` ${s.a} * ${s.a} = ${area(s)}`
          : (s.a * s.b) % 2 === 1
            ? `\`Triangle\` ${s.a} * ${s.b} / 2 = ${s.a * s.b} / 2 = ${area(s)} (integer division drops the .5)`
            : `\`Triangle\` ${s.a} * ${s.b} / 2 = ${area(s)}`;
    return {
      code: `import java.util.List;

public class Main {
    static int area(Shape shape) {
        return switch (shape) {
            case Rect(int w, int h) -> w * h;
            case Square(int side) -> side * side;
            case Triangle(int base, int height) -> base * height / 2;
        };
    }

    public static void main(String[] args) {
        List<Shape> shapes = List.of(${shapes.map(ctor).join(', ')});
        for (Shape s : shapes) {
            System.out.print(area(s) + " ");
        }
        System.out.println();
    }
}

sealed interface Shape permits Rect, Square, Triangle {}
record Rect(int width, int height) implements Shape {}
record Square(int side) implements Shape {}
record Triangle(int base, int height) implements Shape {}`,
      output: shapes.map(area).join(' '),
      why: `The sealed interface makes the switch exhaustive without \`default\`, and each record pattern binds the components: ${list(shapes.map(explain))}.`,
    };
  },
});

const GUARD_INPUTS = [
  { code: 'null', v: null },
  { code: '3', v: 3 },
  { code: '12', v: 12 },
  { code: '150', v: 150 },
  { code: '-4', v: -4 },
  { code: '""', v: '' },
  { code: '"id"', v: 'id' },
  { code: '"invoice"', v: 'invoice' },
  { code: '2.5', v: 'double' },
  { code: 'true', v: 'boolean' },
] as const;

const guardedPatterns = generatedOutputs({
  family: 'java-guarded-patterns-output',
  difficulty: 4,
  language: 'java',
  hints: [
    'Pattern cases are tested from top to bottom; a `when` guard adds a condition.',
    'A guarded case must come before the unguarded case for the same type.',
  ],
  count: 7,
  exclude: ['null, big, int, empty, text 7, other'],
  params: (r: Rng) => {
    const intGuard = r.pick([
      { code: `i > ${r.int(5, 100)}`, label: 'big' },
      { code: 'i % 2 == 0', label: 'even' },
      { code: 'i < 0', label: 'negative' },
    ]);
    const strGuard = r.pick([
      { code: 's.isEmpty()', label: 'empty' },
      { code: `s.length() > ${r.int(2, 5)}`, label: 'long' },
    ]);
    return { intGuard, strGuard, inputs: r.sample(GUARD_INPUTS, 5) };
  },
  render: ({ intGuard, strGuard, inputs }) => {
    const intOk = (i: number): boolean => {
      const m = /^i > (\d+)$/.exec(intGuard.code);
      if (m) return i > Number(m[1]);
      if (intGuard.code === 'i % 2 == 0') return i % 2 === 0;
      return i < 0;
    };
    const strOk = (s: string): boolean => {
      const m = /^s\.length\(\) > (\d+)$/.exec(strGuard.code);
      return m ? s.length > Number(m[1]) : s.length === 0;
    };
    const classify = (v: (typeof inputs)[number]['v']): [string, string] => {
      if (v === null) return ['null', '`null` matches only `case null`'];
      if (typeof v === 'number')
        return intOk(v)
          ? [intGuard.label, `${v} passes \`${intGuard.code}\``]
          : ['int', `${v} fails \`${intGuard.code}\`, so the plain \`Integer\` case matches`];
      if (v === 'double' || v === 'boolean')
        return [
          'other',
          `\`${v === 'double' ? '2.5' : 'true'}\` is a \`${v === 'double' ? 'Double' : 'Boolean'}\`, so only \`default\` matches`,
        ];
      return strOk(v)
        ? [strGuard.label, `\`"${v}"\` passes \`${strGuard.code}\``]
        : [
            `text ${v.length}`,
            `\`"${v}"\` fails \`${strGuard.code}\`, so the plain \`String\` case gives its length`,
          ];
    };
    const res = inputs.map((x) => classify(x.v));
    const labels = new Set(res.map((x) => x[0].split(' ')[0]));
    return {
      interesting: labels.size >= 4,
      code: `public class Main {
    static String classify(Object o) {
        return switch (o) {
            case null -> "null";
            case Integer i when ${intGuard.code} -> "${intGuard.label}";
            case Integer i -> "int";
            case String s when ${strGuard.code} -> "${strGuard.label}";
            case String s -> "text " + s.length();
            default -> "other";
        };
    }

    public static void main(String[] args) {
        Object[] values = {${inputs.map((x) => x.code).join(', ')}};
        StringBuilder out = new StringBuilder();
        for (Object v : values) {
            if (out.length() > 0) out.append(", ");
            out.append(classify(v));
        }
        System.out.println(out);
    }
}`,
      output: res.map((x) => x[0]).join(', '),
      why: `Each value goes to the first case that matches, guard included: ${res.map((x) => x[1]).join('; ')}.`,
    };
  },
});

export const patternMatchingGenerated: readonly QuestionSource[] = [
  ...switchGrades,
  ...tagged('yield', switchYield),
  ...instanceofPatterns,
  ...recordPatternsRoute,
  ...tagged('areas', recordPatternsAreas),
  ...guardedPatterns,
];
