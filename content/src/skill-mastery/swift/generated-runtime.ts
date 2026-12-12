import type { QuestionSource } from '@pracstack/content-model';
import { generatedOutputs, type Rng } from '../generated';
import { concurrencyFamilies, testingFamilies } from './concurrency-testing';
import { errorsFamilies, memoryFamilies } from './errors-memory';
import { ints, list, strLiteral, strs, sw, tagged, written } from './generated-helpers';

/**
 * Generated versions of the Swift error handling, memory, concurrency and
 * testing/debugging output questions (see ../generated.ts). `render` follows
 * the program step by step: which `catch` matches, ARC reference counts and
 * when `deinit` runs, and only deterministic concurrency (results sorted or
 * combined, actors serializing access). The build runs every program on the
 * real Swift toolchain.
 */

const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

// ---------------------------------------------------------------- ARC simulation

/** Variables holding a reference to a Token (by id), or nothing. */
type Op =
  | { kind: 'new'; target: 'a' | 'b'; id: number }
  | { kind: 'copy'; target: 'a' | 'b'; from: 'a' | 'b' }
  | { kind: 'nil'; target: 'a' | 'b' }
  | { kind: 'mark'; label: string };

function arcOps(r: Rng): Op[] {
  const ops: Op[] = [];
  let id = 2;
  const length = r.int(4, 6);
  while (ops.length < length) {
    const target = r.pick(['a', 'b'] as const);
    const k = r.pick(['new', 'copy', 'nil', 'mark'] as const);
    const last = ops[ops.length - 1];
    // No statement twice in a row: the second one would change nothing.
    if (last && last.kind === k && k !== 'new' && 'target' in last && last.target === target)
      continue;
    if (k === 'new') ops.push({ kind: 'new', target, id: id++ });
    else if (k === 'copy') ops.push({ kind: 'copy', target, from: target === 'a' ? 'b' : 'a' });
    else if (k === 'nil') ops.push({ kind: 'nil', target });
    else if (ops[ops.length - 1]?.kind !== 'mark')
      ops.push({ kind: 'mark', label: `step ${ops.length + 1}` });
  }
  return ops;
}

function runArc(ops: readonly Op[]): {
  out: string[];
  alive: number[];
  freed: number[];
  causes: string[];
} {
  const vars: Record<'a' | 'b', number | null> = { a: 1, b: null };
  const count = new Map<number, number>([[1, 1]]);
  const out: string[] = [];
  const freed: number[] = [];
  const causes: string[] = [];
  let current = '';
  const release = (id: number | null) => {
    if (id === null) return;
    const n = count.get(id)! - 1;
    count.set(id, n);
    if (n === 0) {
      out.push(`free ${id}`);
      freed.push(id);
      causes.push(`\`${current}\` drops the last reference to token ${id}`);
    }
  };
  const assign = (target: 'a' | 'b', id: number | null) => {
    if (id !== null) count.set(id, (count.get(id) ?? 0) + 1);
    const old = vars[target];
    vars[target] = id;
    release(old);
  };
  for (const op of ops) {
    current = opCode(op);
    if (op.kind === 'new') assign(op.target, op.id);
    else if (op.kind === 'copy') assign(op.target, vars[op.from]);
    else if (op.kind === 'nil') assign(op.target, null);
    else out.push(op.label);
  }
  const alive = [...count.entries()].filter(([, n]) => n > 0).map(([id]) => id);
  return { out, alive, freed, causes };
}

const opCode = (op: Op): string =>
  op.kind === 'new'
    ? `${op.target} = Token(${op.id})`
    : op.kind === 'copy'
      ? `${op.target} = ${op.from}`
      : op.kind === 'nil'
        ? `${op.target} = nil`
        : `print("${op.label}")`;

// ---------------------------------------------------------------- retain cycles

const PAIRS = [
  { first: 'Person', firstProp: 'apartment', second: 'Apartment', secondProp: 'tenant' },
  { first: 'Owner', firstProp: 'pet', second: 'Pet', secondProp: 'owner' },
  { first: 'Author', firstProp: 'book', second: 'Book', secondProp: 'author' },
  { first: 'Parent', firstProp: 'child', second: 'Child', secondProp: 'parent' },
] as const;

const TIMERS = ['Timer', 'Poller', 'Animator', 'Ticker'] as const;

// ---------------------------------------------------------------- testing

const EMAILS = ['ann@x.io', 'bo@y.com', 'bad', 'cy.at.example', 'dee@z.org', '@', 'eve'] as const;

export const errorsGenerated: readonly QuestionSource[] = [
  // A throw skips the rest of the do block.
  ...generatedOutputs({
    family: 'swift-throwing-basics',
    difficulty: 1,
    language: 'swift',
    hints: [
      'When a function throws, the rest of the `do` block is skipped and the first matching `catch` runs.',
    ],
    count: 8,
    exclude: written(errorsFamilies, 'swift-throwing-basics'),
    params: (r) => ({
      balance: r.int(5, 20) * 10,
      amounts: Array.from({ length: 3 }, () => r.int(2, 12) * 10),
    }),
    render: ({ balance, amounts }) => {
      let b = balance;
      const out: string[] = [];
      let failed = -1;
      for (const [i, a] of amounts.entries()) {
        if (a > b) {
          out.push(`short by ${a - b}`);
          failed = i;
          break;
        }
        b -= a;
        out.push(`left ${b}`);
      }
      out.push(`balance ${b}`);
      return {
        interesting: failed >= 1,
        code: sw`enum BankError: Error { case insufficientFunds(needed: Int) }
final class Account {
    var balance: Int
    init(balance: Int) { self.balance = balance }
    func withdraw(_ amount: Int) throws {
        guard amount <= balance else {
            throw BankError.insufficientFunds(needed: amount - balance)
        }
        balance -= amount
    }
}
let account = Account(balance: ${balance})
do {
${amounts.map((a) => `    try account.withdraw(${a})\n    print("left \\(account.balance)")`).join('\n')}
} catch BankError.insufficientFunds(let needed) {
    print("short by \(needed)")
}
print("balance \(account.balance)")`,
        output: out.join('\n'),
        why: `Withdrawal ${failed + 1} asks for ${amounts[failed]} with only ${b} left, so \`withdraw\` throws before changing the balance. The rest of the \`do\` block is skipped${failed < 2 ? ' (including the later withdrawals)' : ''}, the \`catch\` binds \`needed\`, and the program continues after the \`do\`-\`catch\` with the balance at ${b}.`,
      };
    },
  }),
  // An error thrown deep inside propagates through try.
  ...tagged(
    'p',
    generatedOutputs({
      family: 'swift-throwing-basics',
      difficulty: 1,
      language: 'swift',
      hints: ['`try` passes an error up to the caller; the first `catch` that matches handles it.'],
      count: 7,
      exclude: written(errorsFamilies, 'swift-throwing-basics'),
      params: (r) => {
        const lines = Array.from({ length: r.int(3, 5) }, () => String(r.int(1, 30)));
        if (r.chance(0.8))
          lines[r.int(0, lines.length - 1)] = r.pick(['six', '4.5', 'x1', '', ' 3']);
        return { lines };
      },
      render: ({ lines }) => {
        const bad = lines.findIndex((l) => !/^\d+$/.test(l));
        const sum = lines.reduce((s, l) => s + Number(l), 0);
        return {
          code: sw`struct ParseError: Error { let line: Int }
func parse(_ lines: [String]) throws -> [Int] {
    var result: [Int] = []
    for (i, l) in lines.enumerated() {
        guard let n = Int(l) else { throw ParseError(line: i + 1) }
        result.append(n)
    }
    return result
}
func load() throws -> Int {
    let values = try parse(${strLiteral(lines)})
    return values.reduce(0, +)
}
do {
    print(try load())
} catch let e as ParseError {
    print("bad line \(e.line)")
}`,
          output: bad >= 0 ? `bad line ${bad + 1}` : String(sum),
          why:
            bad >= 0
              ? `\`Int("${lines[bad]}")\` is \`nil\`, so \`parse\` throws \`ParseError(line: ${bad + 1})\` (lines count from 1, indices from 0). \`load\` does not catch it, so \`try\` passes it up, and the \`catch\` at the top prints the line.`
              : `Every line is a whole number, so nothing throws: \`load\` returns ${lines.join(' + ')} = ${sum}.`,
        };
      },
    }),
  ),
  // Catch clauses are tried in order.
  ...generatedOutputs({
    family: 'swift-catch-clauses',
    difficulty: 3,
    language: 'swift',
    hints: [
      'Catch clauses are tried in order; a clause without a pattern catches everything and binds `error`.',
    ],
    count: 7,
    exclude: written(errorsFamilies, 'swift-catch-clauses'),
    params: (r) => ({
      steps: Array.from({ length: r.int(3, 4) }, () => r.int(0, 3)),
      min: r.int(6, 12),
      code: r.pick([500, 502, 503, 504]),
    }),
    render: ({ steps, min, code }) => {
      const line = (s: number) =>
        s === 0
          ? 'form error'
          : s === 1
            ? `at least ${min}`
            : s === 2
              ? `other: ServerError(code: ${code})`
              : 'ok';
      const reason = (s: number) =>
        s === 0
          ? '`FormError.empty` is not `.tooShort`, so `catch is FormError` handles it'
          : s === 1
            ? '`.tooShort` matches the first clause'
            : s === 2
              ? '`ServerError` is not a `FormError`, so the final `catch` binds it as `error`'
              : 'nothing is thrown, so "ok" prints and no `catch` runs';
      const used = [...new Set(steps)].sort();
      return {
        interesting: used.length >= 3,
        code: sw`enum FormError: Error { case empty, tooShort(min: Int) }
struct ServerError: Error { let code: Int }
func submit(_ step: Int) throws {
    switch step {
    case 0: throw FormError.empty
    case 1: throw FormError.tooShort(min: ${min})
    case 2: throw ServerError(code: ${code})
    default: return
    }
}
for step in ${ints(steps)} {
    do {
        try submit(step)
        print("ok")
    } catch FormError.tooShort(let min) {
        print("at least \(min)")
    } catch is FormError {
        print("form error")
    } catch {
        print("other: \(error)")
    }
}`,
        output: steps.map(line).join('\n'),
        why: `Each step runs its own \`do\`-\`catch\`. ${used.map((s) => `Step ${s}: ${reason(s)}`).join('. ')}.`,
      };
    },
  }),
  // Result values, handled later.
  ...generatedOutputs({
    family: 'swift-result-type',
    difficulty: 4,
    language: 'swift',
    hints: [
      '`Result { try ... }` stores either the value or the thrown error; `get()` returns the value or throws again.',
    ],
    count: 7,
    exclude: written(errorsFamilies, 'swift-result-type'),
    params: (r) => {
      const limit = r.int(8, 15);
      const values = Array.from({ length: r.int(3, 4) }, () => r.int(1, 25));
      if (!values.some((v) => v > limit) || !values.some((v) => v <= limit)) return undefined;
      return { limit, values, k: r.int(2, 3) };
    },
    render: ({ limit, values, k }) => {
      const ok = values.filter((v) => v <= limit);
      const total = ok.reduce((s, v) => s + v * k, 0);
      const out = [
        ...values.filter((v) => v > limit).map((v) => `skipped: TooLarge(value: ${v})`),
        String(total),
      ];
      return {
        code: sw`struct TooLarge: Error { let value: Int }
func check(_ n: Int) throws -> Int {
    if n > ${limit} { throw TooLarge(value: n) }
    return n * ${k}
}
let results = ${ints(values)}.map { n in Result { try check(n) } }
var total = 0
for r in results {
    do { total += try r.get() } catch { print("skipped: \(error)") }
}
print(total)`,
        output: out.join('\n'),
        why: `\`map\` calls \`check\` for every value right away, and \`Result\` stores the outcome instead of throwing. In the loop, \`get()\` returns the stored value or rethrows the stored error: ${list(values.map((v) => (v > limit ? `${v} is over ${limit} and is skipped` : `${v} adds ${v * k}`)))}, so the total is ${total}.`,
      };
    },
  }),
];

export const memoryGenerated: readonly QuestionSource[] = [
  // Reference counting across two variables.
  ...generatedOutputs({
    family: 'swift-arc-deinit',
    difficulty: 1,
    language: 'swift',
    hints: [
      'ARC frees a class instance as soon as the last strong reference to it goes away, and then runs `deinit`.',
    ],
    count: 8,
    exclude: written(memoryFamilies, 'swift-arc-deinit'),
    params: (r) => ({ ops: arcOps(r) }),
    render: ({ ops }) => {
      const { out, alive, freed, causes } = runArc(ops);
      const lines = [...out, 'end'];
      return {
        interesting: freed.length > 0 && alive.length > 0 && ops.some((o) => o.kind === 'copy'),
        code: sw`final class Token {
    let id: Int
    init(_ id: Int) { self.id = id }
    deinit { print("free \(id)") }
}
var a: Token? = Token(1)
var b: Token? = nil
${ops.map(opCode).join('\n')}
print("end")`,
        output: lines.join('\n'),
        why: `\`a\` and \`b\` are strong references, and copying one into the other shares the same token. A token is freed, printing "free", the moment its last strong reference goes away: ${list(causes)}. ${list(alive.map((id) => `Token ${id}`))} ${alive.length === 1 ? 'is' : 'are'} still referenced by a global variable when the program ends, and \`deinit\` does not run at exit for objects still referenced.`,
      };
    },
  }),
  // Objects created in a scope, some kept in an array.
  ...tagged(
    's',
    generatedOutputs({
      family: 'swift-arc-deinit',
      difficulty: 1,
      language: 'swift',
      hints: ['An object stored in an array stays alive until the array lets go of it.'],
      count: 7,
      exclude: written(memoryFamilies, 'swift-arc-deinit'),
      params: (r) => {
        const keep = Array.from({ length: 3 }, () => r.chance(0.5));
        if (!keep.includes(true) || !keep.includes(false)) return undefined;
        return { keep, ids: r.sample([1, 2, 3, 4, 5, 6, 7, 8, 9], 3) };
      },
      render: ({ keep, ids }) => {
        const out: string[] = [];
        const kept: number[] = [];
        ids.forEach((id, i) => {
          out.push(`inside ${id}`);
          if (keep[i]) kept.push(id);
          else out.push(`free ${id}`);
          out.push(`after ${id}`);
        });
        for (const id of [...kept].reverse()) out.push(`drop ${id}`, `free ${id}`);
        out.push('end');
        return {
          code: sw`final class Token {
    let id: Int
    init(_ id: Int) { self.id = id }
    deinit { print("free \(id)") }
}
var kept: [Token] = []
${ids
  .map(
    (id, i) => `do {
    let t = Token(${id})${keep[i] ? '\n    kept.append(t)' : ''}
    print("inside \\(t.id)")
}
print("after ${id}")`,
  )
  .join('\n')}
while let t = kept.popLast() {
    print("drop \(t.id)")
}
print("end")`,
          output: out.join('\n'),
          why: `When a \`do\` block ends, its local \`t\` goes away. ${list(ids.filter((_, i) => !keep[i]).map((id) => `Token ${id}`))} had no other reference, so ${ids.filter((_, i) => !keep[i]).length === 1 ? 'it is' : 'they are'} freed before the "after" line. ${list(kept.map((id) => `Token ${id}`))} ${kept.length === 1 ? 'is' : 'are'} also stored in \`kept\`, so ${kept.length === 1 ? 'it lives' : 'they live'} on until \`popLast()\` removes ${kept.length === 1 ? 'it' : 'them, last first'}; the loop's \`t\` is then the only reference, so the token is freed right after its "drop" line.`,
        };
      },
    }),
  ),
  // A reference cycle, with or without weak.
  ...generatedOutputs({
    family: 'swift-retain-cycle',
    difficulty: 3,
    language: 'swift',
    hints: ['Two objects holding strong references to each other keep each other alive.'],
    count: 7,
    exclude: written(memoryFamilies, 'swift-retain-cycle'),
    params: (r) => ({
      pair: r.pick(PAIRS),
      weak: r.pick(['none', 'first', 'second'] as const),
      firstCleared: r.chance(0.5),
    }),
    render: ({ pair, weak, firstCleared }) => {
      const f = pair.first.toLowerCase();
      const s = pair.second.toLowerCase();
      // Strong references to each object: its variable plus the other object's property.
      const strongToSecond = weak !== 'first';
      const strongToFirst = weak !== 'second';
      const refs = { f: 1 + (strongToFirst ? 1 : 0), s: 1 + (strongToSecond ? 1 : 0) };
      const out: string[] = [];
      const release = (who: 'f' | 's') => {
        refs[who]--;
        if (refs[who] === 0) {
          out.push(`${who === 'f' ? f : s} freed`);
          // Its own stored property is released after deinit.
          if (who === 'f' && strongToSecond) release('s');
          if (who === 's' && strongToFirst) release('f');
        }
      };
      const order: ('f' | 's')[] = firstCleared ? ['f', 's'] : ['s', 'f'];
      for (const who of order) {
        release(who);
        out.push(`${who === 'f' ? 'x' : 'y'} = nil`);
      }
      out.push('end');
      const firstDecl = `${weak === 'first' ? 'weak ' : ''}var ${pair.firstProp}: ${pair.second}?`;
      const secondDecl = `${weak === 'second' ? 'weak ' : ''}var ${pair.secondProp}: ${pair.first}?`;
      return {
        code: sw`final class ${pair.first} {
    ${firstDecl}
    deinit { print("${f} freed") }
}
final class ${pair.second} {
    ${secondDecl}
    deinit { print("${s} freed") }
}
var x: ${pair.first}? = ${pair.first}()
var y: ${pair.second}? = ${pair.second}()
x!.${pair.firstProp} = y
y!.${pair.secondProp} = x
${order.map((w) => `${w === 'f' ? 'x' : 'y'} = nil\nprint("${w === 'f' ? 'x' : 'y'} = nil")`).join('\n')}
print("end")`,
        output: out.join('\n'),
        why:
          weak === 'none'
            ? `Both properties are strong, so after \`x\` and \`y\` are cleared each object is still referenced by the other: a retain cycle. Neither \`deinit\` runs, and the memory leaks.`
            : `The \`weak\` property (\`${weak === 'first' ? `${pair.first}.${pair.firstProp}` : `${pair.second}.${pair.secondProp}`}\`) does not keep its target alive, so the ${weak === 'first' ? s : f} is held only by its variable, and the ${weak === 'first' ? f : s} by its variable plus the ${weak === 'first' ? s : f}'s strong property. ${firstCleared === (weak === 'second') ? `Clearing ${weak === 'second' ? '`x`' : '`y`'} first frees that object at once; its strong property is released after its \`deinit\`, and the other object goes when its variable is cleared.` : `Clearing ${weak === 'second' ? '`y`' : '`x`'} first frees nothing, because the other object still holds it strongly. Clearing the other variable frees that object, and releasing its strong property then frees the first one too.`}`,
      };
    },
  }),
  // A closure stored by the object it captures.
  ...generatedOutputs({
    family: 'swift-closure-capture-cycle',
    difficulty: 4,
    language: 'swift',
    hints: ['A closure stored by an object that captures `self` strongly creates a cycle.'],
    count: 7,
    exclude: written(memoryFamilies, 'swift-closure-capture-cycle'),
    params: (r) => ({
      name: r.pick(TIMERS),
      mode: r.pick(['strong', 'weak', 'unowned', 'cleared'] as const),
      ticks: r.int(1, 4),
      step: r.int(1, 5),
    }),
    render: ({ name, mode, ticks, step }) => {
      const lower = name.toLowerCase();
      const closure =
        mode === 'weak'
          ? `{ [weak self] in
            guard let self else { return }
            self.count += ${step}
        }`
          : mode === 'unowned'
            ? `{ [unowned self] in self.count += ${step} }`
            : `{ self.count += ${step} }`;
      const freed = mode !== 'strong';
      return {
        code: sw`final class ${name} {
    var onTick: (() -> Void)?
    var count = 0
    func start() {
        onTick = ${closure}
    }
    deinit { print("${lower} freed") }
}
var t: ${name}? = ${name}()
t!.start()
${Array.from({ length: ticks }, () => 't!.onTick!()').join('\n')}
print(t!.count)${mode === 'cleared' ? '\nt!.onTick = nil' : ''}
t = nil
print("end")`,
        output: `${ticks * step}${freed ? `\n${lower} freed` : ''}\nend`,
        why: `${ticks} tick${ticks === 1 ? '' : 's'} of ${step} give${ticks === 1 ? 's' : ''} ${ticks * step}. ${
          mode === 'strong'
            ? `The stored closure captures \`self\` strongly and the object stores the closure: a cycle. Setting \`t = nil\` removes only the outside reference, so \`deinit\` never runs.`
            : mode === 'weak'
              ? '`[weak self]` captures the object without keeping it alive, so `t = nil` removes its last strong reference and `deinit` runs before "end".'
              : mode === 'unowned'
                ? '`[unowned self]` captures the object without a strong reference, so `t = nil` frees it and `deinit` runs before "end".'
                : 'The closure captures `self` strongly, but `t!.onTick = nil` throws the closure away first, breaking the cycle, so `t = nil` frees the object.'
        }`,
      };
    },
  }),
];

export const concurrencyGenerated: readonly QuestionSource[] = [
  // Sequential awaits.
  ...generatedOutputs({
    family: 'swift-async-await',
    difficulty: 1,
    language: 'swift',
    hints: [
      '`await` marks a point where the function may suspend; the next line runs only after the awaited call returns.',
    ],
    count: 7,
    exclude: written(concurrencyFamilies, 'swift-async-await'),
    params: (r) => ({
      ids: r.sample([3, 7, 12, 25, 40, 108, 999], 2),
      k: r.int(2, 10),
      prefix: r.pick(['user', 'id', 'member']),
    }),
    render: ({ ids, k, prefix }) => {
      const lines = ids.map((id) => {
        const user = `${prefix}${id}`;
        return `${user} ${user.length * k}`;
      });
      return {
        code: sw`func fetchUser(id: Int) async -> String { "${prefix}\(id)" }
func fetchScore(for user: String) async -> Int { user.count * ${k} }
for id in ${ints(ids)} {
    let user = await fetchUser(id: id)
    let score = await fetchScore(for: user)
    print(user, score)
}`,
        output: lines.join('\n'),
        why: `Each \`await\` finishes before the next line runs, so the loop is fully sequential: ${list(ids.map((id) => `"${prefix}${id}" has ${`${prefix}${id}`.length} characters, scoring ${`${prefix}${id}`.length} × ${k} = ${`${prefix}${id}`.length * k}`))}.`,
      };
    },
  }),
  // A throwing async function stops the do block.
  ...tagged(
    't',
    generatedOutputs({
      family: 'swift-async-await',
      difficulty: 1,
      language: 'swift',
      hints: ['`try await` can throw: the rest of the `do` block is skipped.'],
      count: 7,
      exclude: written(concurrencyFamilies, 'swift-async-await'),
      params: (r) => {
        const oks = Array.from({ length: r.int(3, 4) }, () => r.chance(0.7));
        if (!oks.includes(false)) return undefined;
        return { oks, error: r.pick(['timeout', 'offline', 'denied', 'notFound']) };
      },
      render: ({ oks, error }) => {
        const fail = oks.indexOf(false);
        const out = [
          ...oks.slice(0, fail).map((_, i) => `page ${i + 1}`),
          `error: ${error}`,
          `loaded ${fail}`,
        ];
        return {
          code: sw`enum NetError: Error { case ${error} }
func load(_ page: Int, ok: Bool) async throws -> String {
    if !ok { throw NetError.${error} }
    return "page \(page)"
}
var loaded = 0
do {
${oks.map((ok, i) => `    print(try await load(${i + 1}, ok: ${ok}))\n    loaded += 1`).join('\n')}
} catch {
    print("error: \(error)")
}
print("loaded \(loaded)")`,
          output: out.join('\n'),
          why: `The awaits run in order. Page ${fail + 1} throws \`NetError.${error}\`, so the rest of the \`do\` block${fail + 1 < oks.length ? ', including later pages,' : ''} is skipped; the \`catch\` prints the case name, ${fail === 0 ? 'and `loaded` stays 0.' : `and \`loaded\` counts only the ${fail} page${fail === 1 ? '' : 's'} before it.`}`,
        };
      },
    }),
  ),
  // async let: start several child tasks, await their sum.
  ...generatedOutputs({
    family: 'swift-async-let',
    difficulty: 3,
    language: 'swift',
    hints: ['`async let` starts a child task immediately; you `await` the value when you need it.'],
    count: 7,
    exclude: written(concurrencyFamilies, 'swift-async-let'),
    params: (r) => ({
      items: r.sample(['tea', 'coffee', 'cake', 'juice', 'bagel', 'water', 'muffin'], r.int(2, 3)),
      unit: r.pick([10, 25, 100]),
    }),
    render: ({ items, unit }) => {
      const prices = items.map((i) => i.length * unit);
      const total = prices.reduce((a, b) => a + b, 0);
      return {
        code: sw`func price(_ item: String) async -> Int { item.count * ${unit} }
func basketTotal() async -> Int {
${items.map((i) => `    async let ${i} = price("${i}")`).join('\n')}
    return await ${items.join(' + ')}
}
print(await basketTotal())`,
        output: String(total),
        why: `Each \`async let\` starts \`price\` as a child task at once; \`await ${items.join(' + ')}\` waits for all of them. The order they finish in does not matter for a sum: ${list(items.map((i, k) => `${i} is ${i.length} × ${unit} = ${prices[k]}`))}, ${total} in total.`,
      };
    },
  }),
  // A task group, results made deterministic by sorting.
  ...generatedOutputs({
    family: 'swift-task-groups',
    difficulty: 3,
    language: 'swift',
    hints: ['A task group yields results in completion order, so sort them when order matters.'],
    count: 7,
    exclude: written(concurrencyFamilies, 'swift-task-groups'),
    params: (r) => ({
      values: r.sample([1, 2, 3, 4, 5, 6, 7, 8, 9, 10], r.int(3, 4)),
      k: r.int(2, 4),
      op: r.pick(['square', 'linear'] as const),
      descending: r.chance(0.4),
    }),
    render: ({ values, k, op, descending }) => {
      const f = (n: number) => (op === 'square' ? n * n : n * k + 1);
      const results = values.map(f).sort((a, b) => (descending ? b - a : a - b));
      return {
        code: sw`func work(_ n: Int) async -> Int { ${op === 'square' ? 'n * n' : `n * ${k} + 1`} }
func runAll(_ ns: [Int]) async -> [Int] {
    await withTaskGroup(of: Int.self) { group in
        for n in ns {
            group.addTask { await work(n) }
        }
        var results: [Int] = []
        for await r in group { results.append(r) }
        return results.sorted(by: ${descending ? '>' : '<'})
    }
}
print(await runAll(${ints(values)}))`,
        output: ints(results),
        why: `Each child task computes ${op === 'square' ? '`n * n`' : `\`n * ${k} + 1\``} for one input. They may finish in any order, but the results are sorted ${descending ? 'largest first' : 'smallest first'} before returning, so the output is always ${ints(results)}.`,
      };
    },
  }),
  // An actor serializes concurrent updates.
  ...generatedOutputs({
    family: 'swift-actor-serialization',
    difficulty: 4,
    language: 'swift',
    hints: [
      'An actor runs one piece of its isolated code at a time, so updates from many tasks do not race.',
    ],
    count: 7,
    exclude: written(concurrencyFamilies, 'swift-actor-serialization'),
    params: (r) => ({ n: r.int(6, 15), m: r.int(2, 4) }),
    render: ({ n, m }) => {
      const sums = Array.from({ length: m }, () => 0);
      for (let i = 1; i <= n; i++) sums[i % m] = sums[i % m]! + i;
      const report = sums.map((s, i) => `r${i}=${s}`);
      return {
        code: sw`actor Ledger {
    private var balances: [String: Int] = [:]
    func credit(_ name: String, _ amount: Int) { balances[name, default: 0] += amount }
    func report() -> [String] {
        balances.keys.sorted().map { "\($0)=\(balances[$0]!)" }
    }
}
let ledger = Ledger()
await withTaskGroup(of: Void.self) { group in
    for i in 1...${n} {
        group.addTask { await ledger.credit("r\(i % ${m})", i) }
    }
}
print(await ledger.report())`,
        output: strs(report),
        why: `${n} tasks credit the actor concurrently, but the actor runs one \`credit\` at a time, so no update is lost. The group waits for all of them before the report. Each number from 1 to ${n} goes to the key for its remainder modulo ${m}: ${list(report)}; \`sorted()\` fixes the key order.`,
      };
    },
  }),
];

export const testingGenerated: readonly QuestionSource[] = [
  // print's separator and terminator, and debugPrint.
  ...generatedOutputs({
    family: 'swift-print-debugging',
    difficulty: 1,
    language: 'swift',
    hints: [
      '`print` separates items with a space and ends with a newline unless you pass `separator:` or `terminator:`.',
    ],
    count: 8,
    exclude: written(testingFamilies, 'swift-print-debugging'),
    params: (r) => ({
      name: r.pick(['Ann', 'Bo', 'Cyd', 'Dana']),
      items: r.sample(['a', 'b', 'c', 'd'], r.int(1, 3)),
      sep: r.pick([' | ', ', ', '-', '', '=']),
      term: r.pick(['...', '', ' -> ', '!']),
    }),
    render: ({ name, items, sep, term }) => ({
      code: sw`let name = "${name}"
let items = ${strLiteral(items)}
print("name:", name, "count:", items.count, separator: "${sep}")
print("loading", terminator: "${term}")
print("done")
debugPrint(name)
print(name, items)`,
      output: [
        ['name:', name, 'count:', String(items.length)].join(sep),
        `loading${term}done`,
        `"${name}"`,
        `${name} ${strs(items)}`,
      ].join('\n'),
      why: `\`separator: "${sep}"\` replaces the space between all four items, including after the labels. \`terminator: "${term}"\` replaces the newline, so "done" continues the same line${term === '' ? ' with nothing in between' : ''}. \`debugPrint\` shows the string with quotes, and an array of strings always prints its elements quoted.`,
    }),
  }),
  // A buggy CustomStringConvertible description.
  ...tagged(
    'd',
    generatedOutputs({
      family: 'swift-print-debugging',
      difficulty: 1,
      language: 'swift',
      hints: [
        '`print` and string interpolation both use `description` from `CustomStringConvertible`.',
      ],
      count: 7,
      exclude: written(testingFamilies, 'swift-print-debugging'),
      params: (r) => {
        const a = r.int(1, 30) * 100 + r.int(1, 9);
        const b = r.int(1, 30) * 100 + r.pick([0, r.int(10, 99), r.int(1, 9)]);
        return { a, b, currency: r.pick(['USD', 'EUR', 'GBP']) };
      },
      render: ({ a, b, currency }) => {
        const show = (c: number) => `${Math.trunc(c / 100)}.${c % 100} ${currency}`;
        const proper = (c: number) => `${Math.trunc(c / 100)}.${String(c % 100).padStart(2, '0')}`;
        return {
          code: sw`struct Money: CustomStringConvertible {
    let cents: Int
    var description: String { "\(cents / 100).\(cents % 100) ${currency}" }
}
let price = Money(cents: ${a})
let shipping = Money(cents: ${b})
print(price)
print("Shipping: \(shipping)")`,
          output: `${show(a)}\nShipping: ${show(b)}`,
          why: `\`print\` and interpolation both use \`description\`. It interpolates \`cents % 100\` as a plain number with no zero padding, so ${a} cents prints as ${show(a)} instead of ${proper(a)}${b % 100 < 10 ? `, and ${b} prints as ${show(b)} instead of ${proper(b)}` : ''}: a bug a unit test with such a value would catch.`,
        };
      },
    }),
  ),
  // A fixed clock injected for testing.
  ...generatedOutputs({
    family: 'swift-dependency-injection',
    difficulty: 3,
    language: 'swift',
    hints: [
      'Depend on a protocol, and pass in a real implementation in production and a fake one in tests.',
    ],
    count: 7,
    exclude: written(testingFamilies, 'swift-dependency-injection'),
    params: (r) => {
      const now = r.int(5, 50) * 100;
      const ttl = r.pick([30, 60, 120, 300]);
      const others = [
        now - ttl - r.int(1, 50),
        now - r.int(1, ttl - 1),
        now - ttl + 1,
        now - 2 * ttl,
      ];
      // The boundary (exactly ttl old) is always there: `>` makes it not expired.
      const starts = r.sample([now - ttl, ...r.sample(others, r.int(2, 3))], 4);
      return { now, ttl, starts };
    },
    render: ({ now, ttl, starts }) => {
      const results = starts.map((s) => now - s > ttl);
      return {
        code: sw`protocol Clock { func now() -> Int }
struct FixedClock: Clock {
    let time: Int
    func now() -> Int { time }
}
struct SessionValidator {
    let clock: any Clock
    let ttl: Int
    func isExpired(startedAt: Int) -> Bool {
        clock.now() - startedAt > ttl
    }
}
let validator = SessionValidator(clock: FixedClock(time: ${now}), ttl: ${ttl})
print(${starts.map((s) => `validator.isExpired(startedAt: ${s})`).join(', ')})`,
        output: results.map(String).join(' '),
        why: `The fake clock always returns ${now}, so the results are repeatable. A session is expired only when its age is greater than ${ttl}: ${starts.map((s, i) => `${now} - ${s} = ${now - s}${results[i] ? `, \`true\`` : now - s === ttl ? `, exactly ${ttl}, so \`false\` (\`>\`, not \`>=\`)` : `, \`false\``}`).join('; ')}.`,
      };
    },
  }),
  // A spy records calls.
  ...tagged(
    's',
    generatedOutputs({
      family: 'swift-dependency-injection',
      difficulty: 3,
      language: 'swift',
      hints: ['A spy implements the protocol and records how it was called.'],
      count: 7,
      exclude: written(testingFamilies, 'swift-dependency-injection'),
      params: (r) => {
        const emails = r.sample(EMAILS, r.int(3, 4));
        const valid = emails.filter((e) => e.includes('@'));
        if (valid.length === 0 || valid.length === emails.length) return undefined;
        return { emails };
      },
      render: ({ emails }) => {
        const ok = emails.map((e) => e.includes('@'));
        const sent = emails.filter((e) => e.includes('@'));
        return {
          code: sw`protocol Mailer { func send(to address: String, body: String) }
final class SpyMailer: Mailer {
    var sent: [String] = []
    func send(to address: String, body: String) { sent.append(address) }
}
struct Signup {
    let mailer: any Mailer
    func register(_ email: String) -> Bool {
        guard email.contains("@") else { return false }
        mailer.send(to: email, body: "Welcome")
        return true
    }
}
let spy = SpyMailer()
let signup = Signup(mailer: spy)
let results = ${strLiteral(emails)}.map { signup.register($0) }
print(results, spy.sent)`,
          output: `${ok.length ? `[${ok.join(', ')}]` : '[]'} ${strs(sent)}`,
          why: `\`register\` sends mail only when the address contains "@". The spy records each address it was asked to send to, so a test can check exactly which emails went out: ${strs(sent)}. ${cap(list(emails.filter((e) => !e.includes('@')).map((e) => `"${e}"`)))} ${emails.filter((e) => !e.includes('@')).length === 1 ? 'is' : 'are'} rejected before the mailer is called.`,
        };
      },
    }),
  ),
];
