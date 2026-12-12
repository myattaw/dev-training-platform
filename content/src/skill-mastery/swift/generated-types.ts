import type { QuestionSource } from '@pracstack/content-model';
import { genericsAdvancedFamilies } from './advanced';
import { generatedOutputs } from '../generated';
import { dbl, ints, list, strLiteral, sw, tagged, written } from './generated-helpers';
import {
  enumsFamilies,
  genericsFamilies,
  protocolsFamilies,
  structsClassesFamilies,
} from './types';

/**
 * Generated versions of the Swift structs and classes, enums, protocols and
 * generics output questions (see ../generated.ts). Each `render` applies
 * Swift's rules (value versus reference copies, property observers, dynamic
 * dispatch, static dispatch of protocol-extension methods that are not
 * requirements, implicit raw values); the build runs every program on the
 * real Swift toolchain.
 */

const genericQuestions = [...genericsFamilies, ...genericsAdvancedFamilies];

const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

// ---------------------------------------------------------------- inheritance

type Override = 'none' | 'replace' | 'super';

const HIERARCHIES = [
  ['Animal', 'Dog', 'Puppy'],
  ['Vehicle', 'Car', 'Racer'],
  ['Shape', 'Polygon', 'Square'],
  ['Bird', 'Parrot', 'Macaw'],
] as const;

// ---------------------------------------------------------------- enums

type Light = 'red' | 'green' | 'yellow';
const LIGHT_NEXT: Record<Light, Light> = { red: 'green', green: 'yellow', yellow: 'red' };
type Heading = 'north' | 'east' | 'south' | 'west';
const HEADING_NEXT: Record<Heading, Heading> = {
  north: 'east',
  east: 'south',
  south: 'west',
  west: 'north',
};

type Payment =
  | { kind: 'cash' }
  | { kind: 'card'; last4: string }
  | { kind: 'transfer'; iban: string; amount: number };

type Figure =
  | { kind: 'square'; side: number }
  | { kind: 'rect'; w: number; h: number }
  | { kind: 'triangle'; base: number; height: number };

const figureCode = (f: Figure): string =>
  f.kind === 'square'
    ? `.square(side: ${f.side})`
    : f.kind === 'rect'
      ? `.rect(width: ${f.w}, height: ${f.h})`
      : `.triangle(base: ${f.base}, height: ${f.height})`;

const figureArea = (f: Figure): number =>
  f.kind === 'square'
    ? f.side * f.side
    : f.kind === 'rect'
      ? f.w * f.h
      : Math.trunc((f.base * f.height) / 2);

// ---------------------------------------------------------------- protocols

const GREETERS = [
  ['Dog', 'Woof'],
  ['Cat', 'Meow'],
  ['Robot', 'Beep'],
  ['Pirate', 'Ahoy'],
  ['Owl', 'Hoot'],
] as const;

const PETS = ['Rex', 'Tom', 'Kit', 'Max', 'Bo', 'Luna'] as const;

const WORDS = ['apple', 'Zebra', 'mango', 'Kiwi', 'banana', 'Cherry', 'date', 'Lemon'] as const;

export const structsClassesGenerated: readonly QuestionSource[] = [
  // struct copy versus shared class instance.
  ...generatedOutputs({
    family: 'swift-value-vs-reference',
    difficulty: 1,
    language: 'swift',
    hints: [
      'Assigning a struct copies it; assigning a class instance copies a reference to the same object.',
    ],
    count: 8,
    exclude: written(structsClassesFamilies, 'swift-value-vs-reference'),
    params: (r) => ({
      isClass: r.chance(0.5),
      start: r.int(1, 9),
      value: r.int(10, 50),
      delta: r.chance(0.6) ? r.int(1, 5) : 0,
    }),
    render: ({ isClass, start, value, delta }) => {
      const a = isClass ? value + delta : start + delta;
      const b = isClass ? value + delta : value;
      const decl = isClass
        ? `final class Point {
    var x: Int
    init(x: Int) { self.x = x }
}
let a = Point(x: ${start})
let b = a`
        : `struct Point { var x: Int }
var a = Point(x: ${start})
var b = a`;
      return {
        code: sw`${decl}
b.x = ${value}${delta ? `\na.x += ${delta}` : ''}
print(a.x, b.x)`,
        output: `${a} ${b}`,
        why: isClass
          ? `\`Point\` is a class, so \`a\` and \`b\` refer to the same object: setting \`b.x = ${value}\`${delta ? ` and then \`a.x += ${delta}\`` : ''} changes that one object, and both print ${a}.`
          : `\`Point\` is a struct, so \`var b = a\` makes an independent copy: \`b.x = ${value}\` changes only \`b\`${delta ? `, and \`a.x += ${delta}\` changes only \`a\` (${start} + ${delta} = ${a})` : `, and \`a.x\` is still ${start}`}.`,
      };
    },
  }),
  // Passing a struct, an inout struct and a class to a function.
  ...tagged(
    'f',
    generatedOutputs({
      family: 'swift-value-vs-reference',
      difficulty: 1,
      language: 'swift',
      hints: ['A function gets a copy of a struct argument, but a reference to a class argument.'],
      count: 7,
      exclude: written(structsClassesFamilies, 'swift-value-vs-reference'),
      params: (r) => ({
        cash: r.int(10, 50),
        balance: r.int(20, 90),
        amount: r.int(2, 9),
        times: r.int(1, 3),
        inout: r.chance(0.4),
      }),
      render: ({ cash, balance, amount, times, inout }) => {
        const spent = amount * times;
        const call = inout ? 'spend(&wallet, account)' : 'spend(wallet, account)';
        return {
          code: inout
            ? sw`struct Wallet { var cash = ${cash} }
final class Account { var balance = ${balance} }
func spend(_ w: inout Wallet, _ a: Account) {
    w.cash -= ${amount}
    a.balance -= ${amount}
}
var wallet = Wallet()
let account = Account()
${Array.from({ length: times }, () => call).join('\n')}
print(wallet.cash, account.balance)`
            : sw`struct Wallet { var cash = ${cash} }
final class Account { var balance = ${balance} }
func spend(_ w: Wallet, _ a: Account) {
    var w = w
    w.cash -= ${amount}
    a.balance -= ${amount}
}
let wallet = Wallet()
let account = Account()
${Array.from({ length: times }, () => call).join('\n')}
print(wallet.cash, account.balance)`,
          output: `${inout ? cash - spent : cash} ${balance - spent}`,
          why: inout
            ? `\`Wallet\` is a struct passed \`inout\`, so each call's change is copied back: ${cash} - ${spent} = ${cash - spent}. \`Account\` is a class, so the function changes the caller's object directly: ${balance} - ${spent} = ${balance - spent}.`
            : `\`Wallet\` is a struct: the function changes its own copy \`w\`, so \`wallet.cash\` stays ${cash}. \`Account\` is a class: the function changes the shared object, ${times === 1 ? 'once' : `${times} times`}, so the balance is ${balance} - ${spent} = ${balance - spent}.`,
        };
      },
    }),
  ),
  // willSet / didSet with a clamp.
  ...generatedOutputs({
    family: 'swift-properties',
    difficulty: 3,
    language: 'swift',
    hints: ['Assigning the property inside its own `didSet` does not call the observers again.'],
    count: 7,
    exclude: written(structsClassesFamilies, 'swift-properties'),
    params: (r) => {
      const max = r.int(25, 35);
      const start = r.int(15, 22);
      const sets = [r.int(18, max), r.int(max + 1, max + 15)];
      if (r.chance(0.5)) sets.push(r.int(10, max + 10));
      return { max, start, sets: r.chance(0.5) ? sets : [sets[1]!, sets[0]!, ...sets.slice(2)] };
    },
    render: ({ max, start, sets }) => {
      let target = start;
      const out: string[] = [];
      for (const v of sets) {
        out.push(`will ${target} -> ${v}`);
        const old = target;
        target = v > max ? max : v;
        out.push(`did ${old} -> ${target}`);
      }
      out.push(String(target));
      const clamped = sets.filter((v) => v > max);
      return {
        code: sw`struct Thermostat {
    var target = ${start} {
        willSet { print("will \(target) -> \(newValue)") }
        didSet {
            if target > ${max} { target = ${max} }
            print("did \(oldValue) -> \(target)")
        }
    }
}
var t = Thermostat()
${sets.map((v) => `t.target = ${v}`).join('\n')}
print(t.target)`,
        output: out.join('\n'),
        why: `\`willSet\` sees the old value and \`newValue\`; \`didSet\` runs after the store and sees \`oldValue\`. For ${list(clamped.map(String))}, \`didSet\` clamps the value to ${max}; that assignment inside \`didSet\` does not trigger the observers again, and the next \`willSet\` starts from the clamped value.`,
      };
    },
  }),
  // Observers do not run during the type's own initializer.
  ...tagged(
    'i',
    generatedOutputs({
      family: 'swift-properties',
      difficulty: 3,
      language: 'swift',
      hints: [
        '`willSet` and `didSet` do not run while the type’s own initializer sets the property.',
      ],
      count: 7,
      exclude: written(structsClassesFamilies, 'swift-properties'),
      params: (r) => ({
        start: r.int(1, 9),
        bump: r.int(1, 5),
        set: r.int(10, 40),
        add: r.int(2, 9),
      }),
      render: ({ start, bump, set, add }) => {
        const afterInit = start + bump;
        const final = set + add;
        return {
          code: sw`struct Tracked {
    var value: Int {
        didSet { print("changed \(oldValue) -> \(value)") }
    }
    init(value: Int) {
        self.value = value
        self.value += ${bump}
    }
}
var x = Tracked(value: ${start})
x.value = ${set}
x.value += ${add}
print(x.value)`,
          output: `changed ${afterInit} -> ${set}\nchanged ${set} -> ${final}\n${final}`,
          why: `Inside \`init\`, both assignments (${start}, then ${afterInit}) happen without calling \`didSet\`. After initialization, every change calls it: ${afterInit} -> ${set}, then \`+= ${add}\` gives ${set} -> ${final}.`,
        };
      },
    }),
  ),
  // Dynamic dispatch through a class hierarchy.
  ...generatedOutputs({
    family: 'swift-inheritance',
    difficulty: 4,
    language: 'swift',
    hints: [
      'Calls to overridden methods are dispatched on the object’s runtime class, whatever the variable’s declared type.',
    ],
    count: 7,
    exclude: written(structsClassesFamilies, 'swift-inheritance'),
    params: (r) => ({
      names: r.pick(HIERARCHIES),
      mid: r.pick(['none', 'replace', 'super'] as const),
      leaf: r.pick(['none', 'replace', 'super'] as const),
      order: r.sample([0, 1, 2], 3),
    }),
    render: ({ names, mid, leaf, order }) => {
      const [base, middle, bottom] = names;
      const lower = names.map((n) => n.toLowerCase());
      const nameOf = (level: number): string => {
        if (level === 0) return lower[0]!;
        const mode: Override = level === 1 ? mid : leaf;
        if (mode === 'none') return nameOf(level - 1);
        if (mode === 'replace') return lower[level]!;
        return `${lower[level]} ${nameOf(level - 1)}`;
      };
      const body = (level: number, mode: Override): string =>
        mode === 'none'
          ? ''
          : mode === 'replace'
            ? `\n    override func name() -> String { "${lower[level]}" }\n`
            : `\n    override func name() -> String { "${lower[level]} " + super.name() }\n`;
      const how = (level: number): string => {
        const mode: Override = level === 1 ? mid : leaf;
        return mode === 'none'
          ? `\`${names[level]}\` does not override \`name()\`, so it inherits "${nameOf(level - 1)}"`
          : mode === 'replace'
            ? `\`${names[level]}\` overrides it with "${lower[level]}"`
            : `\`${names[level]}\` prepends "${lower[level]}" to \`super.name()\`, giving "${nameOf(level)}"`;
      };
      return {
        interesting: mid !== 'none' || leaf !== 'none',
        code: sw`class ${base} {
    func name() -> String { "${lower[0]}" }
    func describe() -> String { "I am a \(name())" }
}
class ${middle}: ${base} {${body(1, mid)}}
class ${bottom}: ${middle} {${body(2, leaf)}}
let items: [${base}] = [${order.map((i) => `${names[i]}()`).join(', ')}]
for item in items { print(item.describe()) }`,
        output: order.map((i) => `I am a ${nameOf(i)}`).join('\n'),
        why: `\`describe()\` is defined once, in \`${base}\`, but its call to \`name()\` is dispatched on each object's runtime class, even though the array's type is \`[${base}]\`. ${cap(how(1))}; ${how(2)}.`,
      };
    },
  }),
];

export const enumsGenerated: readonly QuestionSource[] = [
  // Implicit Int and String raw values, init?(rawValue:).
  ...generatedOutputs({
    family: 'swift-enum-raw-values',
    difficulty: 1,
    language: 'swift',
    hints: [
      'Integer raw values count up from the previous case; `String` raw values default to the case name.',
    ],
    count: 8,
    exclude: written(enumsFamilies, 'swift-enum-raw-values'),
    params: (r) => {
      const low = r.int(0, 5);
      const urgent = low + r.int(5, 10);
      return {
        low,
        urgent,
        lookups: r.sample([low, low + 1, low + 2, low + 3, urgent, urgent + 1], 2),
        venus: r.pick(['V', 'venus2', 'Morning Star']),
      };
    },
    render: ({ low, urgent, lookups, venus }) => {
      const cases: Record<number, string> = {
        [low]: 'low',
        [low + 1]: 'medium',
        [low + 2]: 'high',
        [urgent]: 'urgent',
      };
      const found = lookups.map((n) => cases[n] ?? 'none');
      return {
        code: sw`enum Priority: Int { case low = ${low}, medium, high, urgent = ${urgent} }
enum Planet: String { case mercury, venus = "${venus}", earth }
print(Priority.high.rawValue, Priority.urgent.rawValue)
print(Planet.mercury.rawValue, Planet.venus.rawValue)
${lookups.map((n) => `print(Priority(rawValue: ${n}).map { "\\($0)" } ?? "none")`).join('\n')}`,
        output: [`${low + 2} ${urgent}`, `mercury ${venus}`, ...found].join('\n'),
        why: `\`low\` is ${low}, so \`medium\` and \`high\` count up to ${low + 1} and ${low + 2}; \`urgent\` has its own value ${urgent}. \`mercury\` has no explicit raw value, so it uses the case name. \`Priority(rawValue:)\` returns an Optional: ${lookups.map((n, i) => (found[i] === 'none' ? `no case has ${n}, so it is \`nil\` and \`??\` gives "none"` : `${n} gives \`.${found[i]}\``)).join('; ')}.`,
      };
    },
  }),
  // switch over cases with associated values and a where clause.
  ...generatedOutputs({
    family: 'swift-associated-values',
    difficulty: 2,
    language: 'swift',
    hints: ['Each case can carry its own associated values; a `switch` extracts them with `let`.'],
    count: 7,
    exclude: written(enumsFamilies, 'swift-associated-values'),
    params: (r) => {
      const limit = r.pick([100, 200, 500]);
      const payments: Payment[] = Array.from({ length: r.int(3, 4) }, (): Payment => {
        const k = r.pick(['cash', 'card', 'transfer', 'transfer'] as const);
        return k === 'cash'
          ? { kind: 'cash' }
          : k === 'card'
            ? { kind: 'card', last4: String(r.int(1000, 9999)) }
            : { kind: 'transfer', iban: `DE0${r.int(1, 9)}`, amount: r.int(1, 10) * (limit / 4) };
      });
      const transfers = payments.filter(
        (p): p is Extract<Payment, { kind: 'transfer' }> => p.kind === 'transfer',
      );
      if (!transfers.some((p) => p.amount > limit) || !transfers.some((p) => p.amount <= limit))
        return undefined;
      return { limit, payments };
    },
    render: ({ limit, payments }) => {
      const code = (p: Payment) =>
        p.kind === 'cash'
          ? '.cash'
          : p.kind === 'card'
            ? `.card(last4: "${p.last4}")`
            : `.transfer(iban: "${p.iban}", amount: ${p.amount})`;
      const line = (p: Payment) =>
        p.kind === 'cash'
          ? 'cash'
          : p.kind === 'card'
            ? `card ending ${p.last4}`
            : p.amount > limit
              ? `large transfer ${p.iban}`
              : `transfer ${p.iban}`;
      return {
        code: sw`enum Payment {
    case cash
    case card(last4: String)
    case transfer(iban: String, amount: Int)
}
let payments: [Payment] = [${payments.map(code).join(', ')}]
for p in payments {
    switch p {
    case .cash: print("cash")
    case .card(let last4): print("card ending \(last4)")
    case let .transfer(iban, amount) where amount > ${limit}: print("large transfer \(iban)")
    case .transfer(let iban, _): print("transfer \(iban)")
    }
}`,
        output: payments.map(line).join('\n'),
        why: `Each case binds its own associated values. A transfer first meets the guarded case, which matches only when \`amount > ${limit}\`: ${list(
          payments
            .filter((p): p is Extract<Payment, { kind: 'transfer' }> => p.kind === 'transfer')
            .map((p) => `${p.amount} ${p.amount > limit ? 'is' : 'is not'} over ${limit}`),
        )}. Transfers that fail the guard fall through to the next \`.transfer\` case.`,
      };
    },
  }),
  // A computed property switching over associated values.
  ...tagged(
    'a',
    generatedOutputs({
      family: 'swift-associated-values',
      difficulty: 2,
      language: 'swift',
      hints: ['A computed property can `switch` over `self` and use each case’s values.'],
      count: 7,
      exclude: written(enumsFamilies, 'swift-associated-values'),
      params: (r) => {
        const figures: Figure[] = r
          .sample(['square', 'rect', 'triangle'] as const, 3)
          .map((k): Figure =>
            k === 'square'
              ? { kind: k, side: r.int(2, 9) }
              : k === 'rect'
                ? { kind: k, w: r.int(2, 9), h: r.int(2, 9) }
                : { kind: k, base: r.int(3, 9), height: r.int(3, 9) },
          );
        const tri = figures.find((f) => f.kind === 'triangle') as Extract<
          Figure,
          { kind: 'triangle' }
        >;
        return (tri.base * tri.height) % 2 === 1 ? { figures } : undefined;
      },
      render: ({ figures }) => {
        const tri = figures.find((f) => f.kind === 'triangle') as Extract<
          Figure,
          { kind: 'triangle' }
        >;
        const areas = figures.map(figureArea);
        return {
          code: sw`enum Figure {
    case square(side: Int)
    case rect(width: Int, height: Int)
    case triangle(base: Int, height: Int)
    var area: Int {
        switch self {
        case .square(let s): return s * s
        case .rect(let w, let h): return w * h
        case .triangle(let b, let h): return b * h / 2
        }
    }
}
let figures: [Figure] = [${figures.map(figureCode).join(', ')}]
print(figures.map { $0.area })`,
          output: ints(areas),
          why: `Each case's values are bound by its pattern: ${list(
            figures.map((f, i) =>
              f.kind === 'square'
                ? `the square ${f.side} × ${f.side} = ${areas[i]}`
                : f.kind === 'rect'
                  ? `the rectangle ${f.w} × ${f.h} = ${areas[i]}`
                  : `the triangle ${f.base} × ${f.height} / 2 = ${areas[i]}`,
            ),
          )}. The triangle uses \`Int\` division, so ${tri.base * tri.height} / 2 drops the .5.`,
        };
      },
    }),
  ),
  // A mutating method that replaces self.
  ...generatedOutputs({
    family: 'swift-enum-methods',
    difficulty: 3,
    language: 'swift',
    hints: [
      'Enums can have computed properties and methods; a `mutating` method can assign a new case to `self`.',
    ],
    count: 7,
    exclude: written(enumsFamilies, 'swift-enum-methods'),
    params: (r) => ({
      light: r.chance(0.5),
      startLight: r.pick(['red', 'green', 'yellow'] as const),
      startHeading: r.pick(['north', 'east', 'south', 'west'] as const),
      first: r.int(1, 3),
      second: r.int(2, 5),
    }),
    render: ({ light, startLight, startHeading, first, second }) => {
      if (light) {
        let s: Light = startLight;
        for (let i = 0; i < first; i++) s = LIGHT_NEXT[s];
        const mid = s;
        for (let i = 0; i < second; i++) s = LIGHT_NEXT[s];
        return {
          code: sw`enum Light {
    case red, yellow, green
    var canGo: Bool { self == .green }
    mutating func next() {
        switch self {
        case .red: self = .green
        case .green: self = .yellow
        case .yellow: self = .red
        }
    }
}
var light = Light.${startLight}
${Array.from({ length: first }, () => 'light.next()').join('\n')}
print(light, light.canGo)
${Array.from({ length: second }, () => 'light.next()').join('\n')}
print(light, light.canGo)`,
          output: `${mid} ${mid === 'green'}\n${s} ${s === 'green'}`,
          why: `The cycle is red → green → yellow → red, whatever the order the cases are declared in. ${first} step${first === 1 ? '' : 's'} from ${startLight} reach${first === 1 ? 'es' : ''} ${mid}, and ${second} more reach ${s}. \`canGo\` is \`true\` only for green.`,
        };
      }
      let h: Heading = startHeading;
      for (let i = 0; i < first; i++) h = HEADING_NEXT[h];
      const mid = h;
      for (let i = 0; i < second; i++) h = HEADING_NEXT[h];
      const turns = first + second;
      return {
        code: sw`enum Heading {
    case north, east, south, west
    mutating func turnRight() {
        switch self {
        case .north: self = .east
        case .east: self = .south
        case .south: self = .west
        case .west: self = .north
        }
    }
}
var heading = Heading.${startHeading}
${Array.from({ length: first }, () => 'heading.turnRight()').join('\n')}
print(heading)
for _ in 0..<${second} { heading.turnRight() }
print(heading)`,
        output: `${mid}\n${h}`,
        why: `Each \`turnRight()\` replaces \`self\` with the next case clockwise. ${first} turn${first === 1 ? '' : 's'} from ${startHeading} give${first === 1 ? 's' : ''} ${mid}; ${second} more (${turns} in all, and 4 turns make a full circle) give ${h}.`,
      };
    },
  }),
];

export const protocolsGenerated: readonly QuestionSource[] = [
  // Requirement (dynamic) versus extension-only method (static dispatch).
  ...generatedOutputs({
    family: 'swift-protocol-extensions',
    difficulty: 2,
    language: 'swift',
    hints: [
      'Only methods declared in the protocol itself are dispatched dynamically through `any Protocol`.',
    ],
    count: 8,
    exclude: written(protocolsFamilies, 'swift-protocol-extensions'),
    params: (r) => ({
      type: r.pick(GREETERS),
      pet: r.pick(PETS),
      requirement: r.chance(0.5),
      word: r.pick(['Hi', 'Hello', 'Hey']),
    }),
    render: ({ type: [type, sound], pet, requirement, word }) => {
      const dyn = requirement ? `${sound} ${pet}` : `${word} ${pet}`;
      return {
        code: sw`protocol Named {
    var name: String { get }${requirement ? '\n    func greet() -> String' : ''}
}
extension Named {
    func greet() -> String { "${word} \(name)" }
}
struct ${type}: Named {
    let name: String
    func greet() -> String { "${sound} \(name)" }
}
let concrete = ${type}(name: "${pet}")
let existential: any Named = concrete
print(concrete.greet())
print(existential.greet())`,
        output: `${sound} ${pet}\n${dyn}`,
        why: requirement
          ? `\`greet()\` is a protocol requirement, so \`${type}\`'s own version replaces the extension's default, and calls are dispatched dynamically: both the \`${type}\` value and the \`any Named\` value print "${sound} ${pet}".`
          : `\`greet()\` is not declared in the protocol, only in the extension. Called on a \`${type}\`, the type's own method wins; called through \`any Named\`, the compiler can only see the extension's method and calls it statically, so it prints "${word} ${pet}". Declaring \`greet()\` in the protocol would make both print "${sound} ${pet}".`,
      };
    },
  }),
  // Extending standard library types.
  ...tagged(
    'e',
    generatedOutputs({
      family: 'swift-protocol-extensions',
      difficulty: 2,
      language: 'swift',
      hints: [
        'An extension of `Collection` gives every collection, including `String`, the new member.',
      ],
      count: 7,
      exclude: written(protocolsFamilies, 'swift-protocol-extensions'),
      params: (r) => ({
        n: r.int(3, 12),
        k: r.int(2, 4),
        piece: r.pick(['ab', 'xo', '-', 'ha']),
        items: Array.from({ length: r.int(0, 2) }, () => r.int(1, 9)),
        text: r.pick(['', 'swift', ' ']),
      }),
      render: ({ n, k, piece, items, text }) => ({
        code: sw`extension Collection {
    var isNotEmpty: Bool { !isEmpty }
}
extension Int {
    var squared: Int { self * self }
    func times(_ s: String) -> String { String(repeating: s, count: self) }
}
print(${n}.squared, ${k}.times("${piece}"))
print(${ints(items)}.isNotEmpty, "${text}".isNotEmpty)`,
        output: `${n * n} ${piece.repeat(k)}\n${items.length > 0} ${text.length > 0}`,
        why: `The \`Int\` extension adds \`squared\` (${n} × ${n} = ${n * n}) and \`times\`, which repeats "${piece}" ${k} times. \`isNotEmpty\` is defined once on \`Collection\`, so arrays and strings both get it: ${ints(items)} is ${items.length ? 'not empty' : 'empty'}, and "${text}" is ${text === '' ? 'empty' : text === ' ' ? 'not empty (a space is still a character)' : 'not empty'}.`,
      }),
    }),
  ),
  // Default implementations, replaced by some types.
  ...tagged(
    'd',
    generatedOutputs({
      family: 'swift-protocol-extensions',
      difficulty: 2,
      language: 'swift',
      hints: [
        'A protocol extension can provide default implementations; a conforming type can replace them.',
      ],
      count: 7,
      exclude: written(protocolsFamilies, 'swift-protocol-extensions'),
      params: (r) => {
        const types = r.sample(GREETERS, 3);
        const own = types.map(() => r.chance(0.5));
        if (!own.includes(true) || !own.includes(false)) return undefined;
        return { types, own, pets: r.sample(PETS, 3), word: r.pick(['Hi', 'Hello', 'Hey']) };
      },
      render: ({ types, own, pets, word }) => {
        const lines = types.map(([, sound], i) => `${own[i] ? sound : word} ${pets[i]}`);
        return {
          code: sw`protocol Greeter {
    var name: String { get }
    func greet() -> String
}
extension Greeter {
    func greet() -> String { "${word} \(name)" }
}
${types
  .map(([t, sound], i) =>
    own[i]
      ? `struct ${t}: Greeter {
    let name: String
    func greet() -> String { "${sound} \\(name)" }
}`
      : `struct ${t}: Greeter { let name: String }`,
  )
  .join('\n')}
let all: [any Greeter] = [${types.map(([t], i) => `${t}(name: "${pets[i]}")`).join(', ')}]
for g in all { print(g.greet()) }`,
          output: lines.join('\n'),
          why: `\`greet()\` is a requirement with a default in the extension. ${list(types.filter((_, i) => own[i]).map(([t]) => `\`${t}\``))} implement${types.filter((_, i) => own[i]).length === 1 ? 's' : ''} it, and that version is used even through \`any Greeter\`; ${list(types.filter((_, i) => !own[i]).map(([t]) => `\`${t}\``))} use${types.filter((_, i) => !own[i]).length === 1 ? 's' : ''} the default "${word} …".`,
        };
      },
    }),
  ),
  // Constrained extensions.
  ...tagged(
    'w',
    generatedOutputs({
      family: 'swift-protocol-extensions',
      difficulty: 2,
      language: 'swift',
      hints: ['An extension with a `where` clause adds members only to the matching types.'],
      count: 7,
      exclude: written(protocolsFamilies, 'swift-protocol-extensions'),
      params: (r) => ({
        numbers: Array.from({ length: r.int(3, 5) }, () => r.int(1, 20)),
        words: r.sample(WORDS, 3),
        sortNumbers: r.chance(0.4),
      }),
      render: ({ numbers, words, sortNumbers }) => {
        const nums = sortNumbers ? [...numbers].sort((a, b) => a - b) : numbers;
        const asc = <T>(xs: readonly T[]) => xs.every((x, i) => i === 0 || xs[i - 1]! <= x);
        const total = nums.reduce((a, b) => a + b, 0);
        const wordsAsc = asc(words);
        const upper = words.some((w) => w[0] !== w[0]!.toLowerCase());
        return {
          code: sw`extension Collection where Element == Int {
    var total: Int { reduce(0, +) }
}
extension Array where Element: Comparable {
    var isAscending: Bool { zip(self, dropFirst()).allSatisfy { $0 <= $1 } }
}
let numbers = ${ints(nums)}
let words = ${strLiteral(words)}
print(numbers.total, numbers.isAscending, words.isAscending)`,
          output: `${total} ${asc(nums)} ${wordsAsc}`,
          why: `\`total\` exists only for collections of \`Int\`: ${nums.join(' + ')} = ${total}. \`isAscending\` compares each element with the next: the numbers ${asc(nums) ? 'never decrease, so `true`' : 'decrease somewhere, so `false`'}; the words compare by Unicode value${upper ? ', where every uppercase letter comes before every lowercase one' : ''}, so ${strLiteral(words)} ${wordsAsc ? 'is' : 'is not'} in ascending order.`,
        };
      },
    }),
  ),
];

type StackStep = { push: string } | 'pop';

export const genericsGenerated: readonly QuestionSource[] = [
  // A generic function constrained to Comparable.
  ...generatedOutputs({
    family: 'swift-generic-functions',
    difficulty: 1,
    language: 'swift',
    hints: [
      '`Comparable` strings compare by Unicode value: uppercase letters sort before lowercase.',
    ],
    count: 8,
    exclude: written(genericQuestions, 'swift-generic-functions'),
    params: (r) => {
      const words = r.sample(WORDS, 3);
      if (!words.some((w) => w[0] !== w[0]!.toLowerCase())) return undefined;
      return {
        numbers: Array.from({ length: r.int(3, 4) }, () => r.int(-20, 30)),
        words,
        fallback: r.pick([0, -1]),
      };
    },
    render: ({ numbers, words, fallback }) => {
      const maxN = Math.max(...numbers);
      const maxW = [...words].sort().pop()!;
      const naive = [...words]
        .sort((a, b) => a.toLowerCase().localeCompare(b.toLowerCase()))
        .pop()!;
      return {
        code: sw`func largest<T: Comparable>(_ items: [T]) -> T? {
    guard var best = items.first else { return nil }
    for item in items where item > best { best = item }
    return best
}
print(largest(${ints(numbers)}) ?? ${fallback})
print(largest(${strLiteral(words)}) ?? "-")
print(largest([Int]()) ?? ${fallback})`,
        output: `${maxN}\n${maxW}\n${fallback}`,
        why: `\`T\` is inferred from each call: \`Int\`, then \`String\`. The largest number is ${maxN}. Strings compare by Unicode value, and every uppercase letter comes before every lowercase one, so "${maxW}" is the largest${naive !== maxW ? `, not "${naive}" as alphabetical order ignoring case would suggest` : ''}. The empty array returns \`nil\`, so \`??\` gives ${fallback}.`,
      };
    },
  }),
  // A generic Stack.
  ...generatedOutputs({
    family: 'swift-generic-types',
    difficulty: 2,
    language: 'swift',
    hints: [
      'A generic type is written once and specialized with a concrete type, such as `Stack<String>`.',
    ],
    count: 7,
    exclude: written(genericQuestions, 'swift-generic-types'),
    params: (r) => {
      const letters = r.sample(['a', 'b', 'c', 'd', 'e', 'f'], 4);
      const steps: StackStep[] = [];
      let size = 0;
      let next = 0;
      for (let i = 0; i < 6; i++) {
        if (size > 0 && (next >= letters.length || r.chance(0.4))) {
          steps.push('pop');
          size--;
        } else if (next < letters.length) {
          steps.push({ push: letters[next++]! });
          size++;
        }
      }
      if (!steps.includes('pop')) return undefined;
      return { steps, extraPops: r.int(1, 2) };
    },
    render: ({ steps, extraPops }) => {
      const stack: string[] = [];
      const popped: string[] = [];
      const lines = steps.map((s) => {
        if (s === 'pop') {
          popped.push(stack.pop()!);
          return 'popped.append(s.pop()!)';
        }
        stack.push(s.push);
        return `s.push("${s.push}")`;
      });
      const top = stack[stack.length - 1];
      const later: string[] = [];
      for (let i = 0; i < extraPops; i++) later.push(stack.pop() ?? 'nil');
      const show = (v: string) => (v === 'nil' ? 'nil' : v);
      return {
        code: sw`struct Stack<Element> {
    private var items: [Element] = []
    mutating func push(_ x: Element) { items.append(x) }
    mutating func pop() -> Element? { items.popLast() }
    var top: Element? { items.last }
}
var s = Stack<String>()
var popped: [String] = []
${lines.join('\n')}
print(popped, s.top ?? "empty")
${Array.from({ length: extraPops }, () => 'print(s.pop() ?? "nil")').join('\n')}`,
        output: `${strLiteral(popped)} ${top ?? 'empty'}\n${later.map(show).join('\n')}`,
        why: `A stack is last in, first out: each \`pop()\` returns the most recent \`push\` still on it, so the pops return ${strLiteral(popped)} and the top is ${top ? `"${top}"` : 'missing (the stack is empty)'}. The last ${extraPops === 1 ? 'pop gives' : 'pops give'} ${list(later.map((v) => (v === 'nil' ? '`nil` (nothing left)' : `"${v}"`)))}.`,
      };
    },
  }),
  // A generic Box whose map changes the type parameter.
  ...tagged(
    'b',
    generatedOutputs({
      family: 'swift-generic-types',
      difficulty: 2,
      language: 'swift',
      hints: ['`map<U>` returns a `Box<U>`: the type parameter can change at each step.'],
      count: 7,
      exclude: written(genericQuestions, 'swift-generic-types'),
      params: (r) => ({
        start: r.int(2, 30),
        k: r.int(2, 5),
        firstOp: r.pick(['*', '+'] as const),
        last: r.pick(['string', 'bool', 'count'] as const),
        limit: r.int(10, 60),
      }),
      render: ({ start, k, firstOp, last, limit }) => {
        const mid = firstOp === '*' ? start * k : start + k;
        const lastCode =
          last === 'string' ? '"\\($0)!"' : last === 'bool' ? `$0 > ${limit}` : '"\\($0)".count';
        const value =
          last === 'string'
            ? `${mid}!`
            : last === 'bool'
              ? String(mid > limit)
              : String(String(mid).length);
        const type = last === 'string' ? 'String' : last === 'bool' ? 'Bool' : 'Int';
        return {
          code: sw`struct Box<T> {
    let value: T
    func map<U>(_ transform: (T) -> U) -> Box<U> {
        Box<U>(value: transform(value))
    }
}
let b = Box(value: ${start}).map { $0 ${firstOp} ${k} }.map { ${lastCode} }
print(b.value, type(of: b))`,
          output: `${value} Box<${type}>`,
          why: `\`Box(value: ${start})\` is a \`Box<Int>\`; the first \`map\` gives \`Box<Int>\` holding ${mid}. The second closure returns ${type === 'String' ? 'a `String`' : type === 'Bool' ? 'a `Bool`' : 'an `Int` (the number of digits)'}, so the result is a \`Box<${type}>\` holding ${type === 'String' ? `"${value}"` : value}.`,
        };
      },
    }),
  ),
  // Conformance and members only where the type parameter allows it.
  ...generatedOutputs({
    family: 'swift-conditional-conformance',
    difficulty: 4,
    language: 'swift',
    hints: [
      'An extension with a `where` clause can make a generic type conform to a protocol only when its type parameters do.',
    ],
    count: 7,
    exclude: written(genericQuestions, 'swift-conditional-conformance'),
    params: (r) => {
      const a = r.int(1, 9);
      const b = r.int(1, 9);
      const same = r.chance(0.5);
      return {
        a,
        b,
        c: same ? a : r.int(1, 9),
        d: same ? b : r.int(1, 9),
        x: r.int(1, 9) + 0.5,
        y: r.pick([1, 2, 0.25, 0.5]),
        word: r.pick(['x', 'swift', 'left']),
      };
    },
    render: ({ a, b, c, d, x, y, word }) => {
      const equal = a === c && b === d;
      return {
        code: sw`struct Pair<T> {
    let a: T
    let b: T
}
extension Pair: Equatable where T: Equatable {}
extension Pair where T: Numeric {
    var sum: T { a + b }
}
print(Pair(a: ${a}, b: ${b}) == Pair(a: ${c}, b: ${d}), Pair(a: ${a}, b: ${b}).sum)
print(Pair(a: ${x}, b: ${y}).sum, Pair(a: "${word}", b: "y").a)`,
        output: `${equal} ${a + b}\n${dbl(x + y)} ${word}`,
        why: `\`Int\` is \`Equatable\`, so \`Pair<Int>\` gets a synthesized \`==\` comparing both fields: (${a}, ${b}) and (${c}, ${d}) are ${equal ? 'equal' : 'different'}. \`sum\` exists only for \`Numeric\` types: ${a} + ${b} = ${a + b}, and with \`Double\` values ${x} + ${y} = ${dbl(x + y)}. \`Pair<String>\` has no \`sum\`, but \`.a\` still works.`,
      };
    },
  }),
];
