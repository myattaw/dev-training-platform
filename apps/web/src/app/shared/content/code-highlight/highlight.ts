import type { CodeLanguage } from '@pracstack/content-model';

/**
 * A small, dependency-free syntax highlighter for the short snippets in
 * questions and lessons. It only splits source into colored runs: the result
 * is rendered with text interpolation (never as HTML), so highlighting can
 * never inject markup. It is a lexer, not a parser: good enough to make code
 * easier to follow, never used to judge it.
 */
export type TokenKind =
  | 'keyword'
  | 'literal'
  | 'string'
  | 'comment'
  | 'number'
  | 'function'
  | 'type'
  | 'decorator'
  | 'tag'
  | 'attr'
  | 'property';

export interface CodeToken {
  readonly text: string;
  /** Absent for plain text (identifiers, operators, whitespace). */
  readonly kind?: TokenKind;
}

const words = (s: string): ReadonlySet<string> => new Set(s.trim().split(/\s+/));

interface LexConfig {
  readonly keywords: ReadonlySet<string>;
  readonly literals: ReadonlySet<string>;
  /** Built-in type names (colored as types even when lowercase). */
  readonly types?: ReadonlySet<string>;
  readonly caseInsensitive?: boolean;
  readonly lineComments: readonly string[];
  readonly blockComment?: readonly [string, string];
  readonly quotes: string;
  /** Quote characters whose strings may span lines (template literals). */
  readonly multilineQuotes?: string;
  /** `"""` (and `'''` where quotes allow) strings. */
  readonly tripleQuotes?: boolean;
  /** Characters that may start a string when directly followed by a quote: f'', @"", $"". */
  readonly stringPrefix?: RegExp;
  /** `@Name` is a decorator, annotation or attribute. */
  readonly decorators?: boolean;
  /** Capitalized identifiers are type names. */
  readonly capitalizedTypes?: boolean;
  /** A string or identifier directly followed by `:` is a key (JSON, YAML). */
  readonly keys?: boolean;
  readonly identifier?: RegExp;
  readonly backslashEscapes?: boolean;
}

const TS: LexConfig = {
  keywords: words(`
    abstract as async await break case catch class const constructor continue debugger declare
    default delete do else enum export extends finally for from function get if implements import
    in infer instanceof interface keyof let module namespace new of override private protected
    public readonly return satisfies set static super switch throw try type typeof var void while
    with yield`),
  literals: words('true false null undefined this NaN Infinity'),
  types: words('string number boolean any unknown never object bigint symbol'),
  lineComments: ['//'],
  blockComment: ['/*', '*/'],
  quotes: `'"\``,
  multilineQuotes: '`',
  decorators: true,
  capitalizedTypes: true,
  backslashEscapes: true,
};

const JAVA: LexConfig = {
  keywords: words(`
    abstract assert break case catch class const continue default do else enum extends final
    finally for goto if implements import instanceof interface native new non-sealed package
    permits private protected public record return sealed static strictfp super switch
    synchronized throw throws transient try var volatile while yield`),
  literals: words('true false null this'),
  types: words('boolean byte char double float int long short void'),
  lineComments: ['//'],
  blockComment: ['/*', '*/'],
  quotes: `'"`,
  tripleQuotes: true,
  decorators: true,
  capitalizedTypes: true,
  backslashEscapes: true,
};

const CSHARP: LexConfig = {
  keywords: words(`
    abstract and as async await base break case catch checked class const continue default
    delegate do else enum event explicit extern file finally fixed for foreach get global goto if
    implicit in init interface internal is lock namespace new not operator or out override params
    private protected public readonly record ref required return sealed set sizeof stackalloc
    static struct switch throw try typeof unchecked unsafe using value var virtual volatile when
    where while with yield nameof`),
  literals: words('true false null this'),
  types: words(`
    bool byte char decimal double dynamic float int long nint nuint object sbyte short string uint
    ulong ushort void`),
  lineComments: ['//'],
  blockComment: ['/*', '*/'],
  quotes: `'"`,
  tripleQuotes: true,
  stringPrefix: /[@$]{1,3}(?=")/y,
  capitalizedTypes: true,
  backslashEscapes: true,
};

const PYTHON: LexConfig = {
  keywords: words(`
    and as assert async await break case class continue def del elif else except finally for from
    global if import in is lambda match nonlocal not or pass raise return try while with yield`),
  literals: words('True False None self cls'),
  types: words('int str float bool list dict set tuple bytes object type'),
  lineComments: ['#'],
  quotes: `'"`,
  tripleQuotes: true,
  stringPrefix: /[rRbBfFuU]{1,2}(?=['"])/y,
  decorators: true,
  capitalizedTypes: true,
  backslashEscapes: true,
};

const SWIFT: LexConfig = {
  keywords: words(`
    actor any as associatedtype async await break case catch class continue convenience default
    defer deinit didSet do else enum extension fallthrough fileprivate final for func get guard if
    import in init inout internal is lazy let mutating nonisolated open operator override private
    protocol public repeat required rethrows return set some static struct subscript super switch
    throw throws try typealias unowned var weak where while willSet`),
  literals: words('true false nil self Self'),
  lineComments: ['//'],
  blockComment: ['/*', '*/'],
  quotes: '"',
  tripleQuotes: true,
  decorators: true,
  capitalizedTypes: true,
  backslashEscapes: true,
};

const SQL: LexConfig = {
  keywords: words(`
    add after all alter and as asc begin before between body by cascade case check close column
    commit constraint create cross cursor declare default delete desc distinct do drop each else
    elsif end exception exec execute exists exit fetch first for foreign from full function grant
    group having if in index inner insert instead into is join key language last left like limit
    loop matched merge next not nulls of offset on only open or order others out outer over
    package partition pragma primary procedure raise references replace return returning returns
    revoke right rollback row rows savepoint select set table then to top trigger truncate type
    union unique update using values view when where while with within`),
  literals: words('null true false'),
  types: words(`
    bigint binary bit boolean char date datetime datetime2 decimal float int integer interval
    money nchar number numeric nvarchar real serial smallint text time timestamp uuid varchar
    varchar2 record rowtype`),
  caseInsensitive: true,
  lineComments: ['--'],
  blockComment: ['/*', '*/'],
  quotes: `'`,
};

const JSON_CONFIG: LexConfig = {
  keywords: words(''),
  literals: words('true false null'),
  lineComments: [],
  quotes: '"',
  keys: true,
  backslashEscapes: true,
};

const YAML: LexConfig = {
  keywords: words(''),
  literals: words('true false null yes no on off ~'),
  lineComments: ['#'],
  quotes: `'"`,
  keys: true,
  identifier: /[A-Za-z_][\w.-]*/y,
  backslashEscapes: true,
};

const CONFIGS: Partial<Record<CodeLanguage, LexConfig>> = {
  typescript: TS,
  java: JAVA,
  csharp: CSHARP,
  python: PYTHON,
  swift: SWIFT,
  sql: SQL,
  json: JSON_CONFIG,
  yaml: YAML,
};

/** Splits source into colored runs. Joining every token's text gives back the source exactly. */
export function highlight(source: string, language: CodeLanguage): CodeToken[] {
  if (language === 'html') return merge(lexHtml(source));
  if (language === 'css') return merge(lexCss(source));
  const config = CONFIGS[language];
  return config ? merge(lex(source, config)) : [{ text: source }];
}

const NUMBER = /0[xXbB][\da-fA-F_]+|\d[\d_]*(?:\.\d[\d_]*)?(?:[eE][+-]?\d+)?[a-zA-Z]*/y;
const DEFAULT_IDENTIFIER = /[A-Za-z_$][\w$]*/y;

function matchAt(re: RegExp, s: string, i: number): string | undefined {
  re.lastIndex = i;
  return re.exec(s)?.[0];
}

/** Index just past the end of a quoted string that opens at `i` (exclusive of nothing). */
function stringEnd(
  s: string,
  i: number,
  quote: string,
  multiline: boolean,
  escapes: boolean,
): number {
  let j = i + 1;
  while (j < s.length) {
    const c = s[j];
    if (escapes && c === '\\') {
      j += 2;
      continue;
    }
    if (c === quote) return j + 1;
    if (c === '\n' && !multiline) return j;
    j++;
  }
  return s.length;
}

function nextNonSpace(s: string, i: number): string | undefined {
  let j = i;
  while (j < s.length && (s[j] === ' ' || s[j] === '\t')) j++;
  return s[j];
}

function lex(s: string, c: LexConfig): CodeToken[] {
  const out: CodeToken[] = [];
  const identifier = c.identifier ?? DEFAULT_IDENTIFIER;
  let i = 0;
  const push = (end: number, kind?: TokenKind) => {
    out.push(kind ? { text: s.slice(i, end), kind } : { text: s.slice(i, end) });
    i = end;
  };
  outer: while (i < s.length) {
    for (const marker of c.lineComments) {
      if (s.startsWith(marker, i)) {
        const nl = s.indexOf('\n', i);
        push(nl < 0 ? s.length : nl, 'comment');
        continue outer;
      }
    }
    if (c.blockComment && s.startsWith(c.blockComment[0], i)) {
      const close = s.indexOf(c.blockComment[1], i + c.blockComment[0].length);
      push(close < 0 ? s.length : close + c.blockComment[1].length, 'comment');
      continue;
    }
    // A string, possibly with a prefix (f'', @"", $"") or in triple quotes.
    const prefix = c.stringPrefix ? (matchAt(c.stringPrefix, s, i) ?? '') : '';
    const q = s[i + prefix.length];
    if (q !== undefined && c.quotes.includes(q)) {
      const start = i + prefix.length;
      const triple = q + q + q;
      if (c.tripleQuotes && s.startsWith(triple, start)) {
        const close = s.indexOf(triple, start + 3);
        push(close < 0 ? s.length : close + 3, 'string');
      } else {
        const verbatim = prefix.includes('@');
        const end = stringEnd(
          s,
          start,
          q,
          c.multilineQuotes?.includes(q) ?? false,
          (c.backslashEscapes ?? false) && !verbatim,
        );
        const isKey = c.keys === true && nextNonSpace(s, end) === ':';
        push(end, isKey ? 'property' : 'string');
      }
      continue;
    }
    const ch = s[i] ?? '';
    if (c.decorators && ch === '@') {
      const name = matchAt(DEFAULT_IDENTIFIER, s, i + 1);
      if (name) {
        push(i + 1 + name.length, 'decorator');
        continue;
      }
    }
    if (ch >= '0' && ch <= '9') {
      push(i + (matchAt(NUMBER, s, i)?.length ?? 1), 'number');
      continue;
    }
    const word = matchAt(identifier, s, i);
    if (word) {
      push(i + word.length, classify(word, s, i + word.length, c));
      continue;
    }
    push(i + 1);
  }
  return out;
}

function classify(word: string, s: string, end: number, c: LexConfig): TokenKind | undefined {
  const key = c.caseInsensitive ? word.toLowerCase() : word;
  const next = nextNonSpace(s, end);
  if (c.keys && next === ':' && s[end] === ':') return 'property';
  if (c.literals.has(key)) return 'literal';
  if (c.keywords.has(key)) return 'keyword';
  if (c.types?.has(key)) return 'type';
  if (next === '(') return 'function';
  if (c.capitalizedTypes && /^[A-Z]/.test(word) && /[a-z]/.test(word)) return 'type';
  return undefined;
}

/** HTML and Angular templates: tags, attributes and bindings, values, comments, `@if` blocks. */
function lexHtml(s: string): CodeToken[] {
  const out: CodeToken[] = [];
  let i = 0;
  const push = (end: number, kind?: TokenKind) => {
    out.push(kind ? { text: s.slice(i, end), kind } : { text: s.slice(i, end) });
    i = end;
  };
  while (i < s.length) {
    if (s.startsWith('<!--', i)) {
      const close = s.indexOf('-->', i + 4);
      push(close < 0 ? s.length : close + 3, 'comment');
      continue;
    }
    const tag = /<\/?([A-Za-z][\w-]*)/y;
    tag.lastIndex = i;
    const open = tag.exec(s);
    if (open) {
      push(i + open[0].length - (open[1]?.length ?? 0));
      push(i + (open[1]?.length ?? 0), 'tag');
      // Attributes up to the closing `>`.
      while (i < s.length && s[i] !== '>') {
        const c = s[i] ?? '';
        if (c === '"' || c === "'") {
          push(stringEnd(s, i, c, true, false), 'string');
        } else if (/[\s=/]/.test(c)) {
          push(i + 1);
        } else {
          const name = matchAt(/[^\s=>/"']+/y, s, i) ?? c;
          push(i + name.length, 'attr');
        }
      }
      continue;
    }
    // Angular control flow in templates: @if, @for, @else.
    const block = s[i] === '@' ? matchAt(/@[A-Za-z]+/y, s, i) : undefined;
    if (block) {
      push(i + block.length, 'keyword');
      continue;
    }
    let j = i + 1;
    while (j < s.length && s[j] !== '<' && s[j] !== '@') j++;
    push(j);
  }
  return out;
}

/** CSS: selectors, properties, values (numbers, colors, functions), at-rules, comments. */
function lexCss(s: string): CodeToken[] {
  const out: CodeToken[] = [];
  let i = 0;
  let inValue = false;
  let afterProperty = false;
  const push = (end: number, kind?: TokenKind) => {
    out.push(kind ? { text: s.slice(i, end), kind } : { text: s.slice(i, end) });
    i = end;
  };
  while (i < s.length) {
    const c = s[i] ?? '';
    if (s.startsWith('/*', i)) {
      const close = s.indexOf('*/', i + 2);
      push(close < 0 ? s.length : close + 2, 'comment');
      continue;
    }
    if (c === '"' || c === "'") {
      push(stringEnd(s, i, c, false, true), 'string');
      continue;
    }
    if (c === '@') {
      push(i + (matchAt(/@[\w-]+/y, s, i)?.length ?? 1), 'keyword');
      continue;
    }
    if (c === '{' || c === '}' || c === ';') {
      inValue = false;
      afterProperty = false;
      push(i + 1);
      continue;
    }
    if (c === ':' && afterProperty) {
      inValue = true;
      afterProperty = false;
      push(i + 1);
      continue;
    }
    if (inValue) {
      if (s.startsWith('!important', i)) {
        push(i + 10, 'keyword');
        continue;
      }
      const hex = c === '#' ? matchAt(/#[\da-fA-F]{3,8}\b/y, s, i) : undefined;
      const num = hex ?? matchAt(/-?(?:\d+\.?\d*|\.\d+)(?:%|[a-zA-Z]+)?/y, s, i);
      if (num) {
        push(i + num.length, 'number');
        continue;
      }
      const word = matchAt(/-?[A-Za-z_][\w-]*/y, s, i);
      if (word) {
        push(i + word.length, nextNonSpace(s, i + word.length) === '(' ? 'function' : undefined);
        continue;
      }
      push(i + 1);
      continue;
    }
    const word = matchAt(/[.#]?-{0,2}[A-Za-z_][\w-]*/y, s, i);
    if (word) {
      // A property when `name:` is followed by a value, not a block (`a:hover {`).
      const rest = s.slice(i + word.length);
      const isProperty =
        !/^[.#]/.test(word) && /^\s*:/.test(rest) && (/[;{}]/.exec(rest)?.[0] ?? '}') !== '{';
      push(i + word.length, isProperty ? 'property' : 'tag');
      afterProperty = isProperty;
      continue;
    }
    push(i + 1);
  }
  return out;
}

function merge(tokens: CodeToken[]): CodeToken[] {
  const out: CodeToken[] = [];
  for (const t of tokens) {
    if (t.text === '') continue;
    const last = out[out.length - 1];
    if (last && last.kind === t.kind) out[out.length - 1] = { ...last, text: last.text + t.text };
    else out.push(t);
  }
  return out;
}
