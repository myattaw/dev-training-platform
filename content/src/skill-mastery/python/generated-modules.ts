import type { QuestionSource } from '@pracstack/content-model';
import { generatedOutputs } from '../generated';

/**
 * Generated versions of the Python modules, testing and asyncio output
 * questions (see ../generated.ts). Each `render` works out the answer with a
 * small model of the Python rules involved (module caching and name binding,
 * unittest outcomes, mock attribute rules, the asyncio ready queue); the
 * build runs every program with the real CPython and fails on any
 * difference.
 */

/** Setup lines that create a temporary import root, as in modules-types.ts. */
const SETUP = `import pathlib, sys, tempfile
root = pathlib.Path(tempfile.mkdtemp())
sys.path.insert(0, str(root))
# ---- setup above: create the module files ----`;

/** The same, for programs that rewrite and reload a module (no stale bytecode). */
const SETUP_RELOAD = `import pathlib, sys, tempfile
sys.dont_write_bytecode = True
root = pathlib.Path(tempfile.mkdtemp())
sys.path.insert(0, str(root))
# ---- setup above: create the module files ----`;

/** Python `repr` of a plain string (the strings used here contain no quotes or backslashes). */
const pyStr = (s: string): string => `'${s}'`;
/** Python `repr` of a list whose items are already rendered. */
const pyList = (items: readonly string[]): string => `[${items.join(', ')}]`;
const list = (items: readonly string[]): string =>
  items.length <= 1
    ? (items[0] ?? '')
    : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
const code = (s: string): string => `\`${s}\``;
const plural = (n: number, word: string): string => `${n} ${word}${n === 1 ? '' : 's'}`;
const withSuffix = (suffix: string) => (q: QuestionSource) => ({
  ...q,
  id: q.id.replace('-gen-', `-gen-${suffix}`),
});

// ================================================================ Modules and packages

// ---------------------------------------------------------------- module caching

const CACHE_MODULES = ['settings', 'cart', 'inventory', 'session', 'limits', 'catalog'] as const;
const CACHE_VARS = ['items', 'values', 'names', 'codes'] as const;
type CacheOp = 'append' | 'iadd' | 'rebind';

// ---------------------------------------------------------------- plugin registry

const PLUGINS = [
  { module: 'csv_plugin', fns: ['export_csv', 'import_csv'] },
  { module: 'pdf_plugin', fns: ['export_pdf', 'print_pdf'] },
  { module: 'json_plugin', fns: ['export_json', 'load_json'] },
  { module: 'xml_plugin', fns: ['export_xml', 'parse_xml'] },
] as const;

// ---------------------------------------------------------------- from-import binding

const STATE_MODULES = [
  { module: 'config', int: 'LEVEL', fn: 'raise_level', list: 'TAGS', add: 'add_tag' },
  { module: 'game', int: 'SCORE', fn: 'add_points', list: 'PLAYERS', add: 'join' },
  { module: 'stats', int: 'HITS', fn: 'record_hit', list: 'PAGES', add: 'visit' },
] as const;
const TAG_WORDS = ['beta', 'debug', 'fast', 'eu', 'admin', 'trial'] as const;

const PATCH_THEMES = [
  {
    source: 'clock',
    fn: 'today',
    consumer: 'report',
    method: 'header',
    prefix: 'Report ',
    values: ['2026-11-25', '2026-12-01', '1999-01-01', '2000-01-01', '2030-06-15'],
  },
  {
    source: 'greetings',
    fn: 'greeting',
    consumer: 'mailer',
    method: 'subject',
    prefix: 'Subject: ',
    values: ['Hello', 'Welcome', 'Hi there', 'Good morning', 'Dear user'],
  },
  {
    source: 'money',
    fn: 'currency',
    consumer: 'invoice',
    method: 'label',
    prefix: 'Total in ',
    values: ['EUR', 'USD', 'GBP', 'JPY', 'CHF'],
  },
] as const;

// ---------------------------------------------------------------- __name__

const NAME_PAIRS = [
  ['helpers', 'utils'],
  ['models', 'database'],
  ['cli', 'config'],
  ['app', 'routes'],
  ['report', 'formatting'],
] as const;

// ---------------------------------------------------------------- packages

const PACKAGES = ['shop', 'tools', 'reporting', 'billing'] as const;
const SUBMODULES = ['text', 'pricing', 'dates', 'storage', 'export', 'parsing'] as const;
type InitImport = 'none' | 'module' | 'name';

// ---------------------------------------------------------------- import *

const STAR_MODULES = ['helpers', 'toolkit', 'common', 'shared'] as const;

export const modulesGenerated: readonly QuestionSource[] = [
  ...generatedOutputs({
    family: 'py-module-caching',
    difficulty: 2,
    language: 'python',
    hints: [
      'A module runs once; later imports reuse the object cached in `sys.modules`.',
      '`from m import x` binds a second name to the same object, until one of the names is rebound.',
    ],
    count: 6,
    exclude: ['loading settings\nTrue True', "['export_csv']"],
    params: (r) => ({
      module: r.pick(CACHE_MODULES),
      name: r.pick(CACHE_VARS),
      start: Array.from({ length: r.int(1, 3) }, () => r.int(1, 9)),
      repeat: r.chance(0.5),
      op: r.pick(['append', 'iadd', 'rebind'] as const satisfies readonly CacheOp[]),
      x: r.int(10, 40),
    }),
    render: ({ module, name, start, repeat, op, x }) => {
      const shared = op !== 'rebind';
      const moduleList = shared ? [...start, x] : start;
      const local = [...start, x];
      const line =
        op === 'append'
          ? `${name}.append(${x})`
          : op === 'iadd'
            ? `${name} += [${x}]`
            : `${name} = ${name} + [${x}]`;
      const opWhy =
        op === 'append'
          ? `\`append\` changes that one list in place, so \`${module}.${name}\` sees ${x} too`
          : op === 'iadd'
            ? `\`+=\` on a list extends it in place (and rebinds \`${name}\` to the same object), so \`${module}.${name}\` sees ${x} too`
            : `\`${name} + [${x}]\` builds a new list and rebinds only this module’s \`${name}\`; \`${module}.${name}\` still holds the old list`;
      return {
        code: `${SETUP}
(root / "${module}.py").write_text('''
print("loading ${module}")
${name} = [${start.join(', ')}]
''')

import ${module}${repeat ? `\nimport ${module}` : ''}
from ${module} import ${name}
${line}
print(len(${module}.${name}), ${module}.${name}[-1], len(${name}))`,
        output: `loading ${module}\n${moduleList.length} ${moduleList[moduleList.length - 1]} ${local.length}`,
        why: `Only the first import runs \`${module}.py\`, so \`loading ${module}\` prints once; ${repeat ? 'the second `import` and the `from` import reuse' : 'the `from` import reuses'} the cached module, and \`${name}\` starts as the same list as \`${module}.${name}\`. ${opWhy.charAt(0).toUpperCase()}${opWhy.slice(1)}: the module’s list has ${plural(moduleList.length, 'item')} ending in ${moduleList[moduleList.length - 1]}, and the local \`${name}\` has ${local.length}.`,
      };
    },
  }),
  ...generatedOutputs({
    family: 'py-module-caching',
    difficulty: 3,
    language: 'python',
    hints: [
      'Importing a module runs its top-level code once; later imports of it do nothing.',
      'Every module that imports `registry` shares the same module object.',
    ],
    count: 6,
    exclude: ['loading settings\nTrue True', "['export_csv']"],
    params: (r) => {
      const [a, b] = r.sample(PLUGINS, 2) as [(typeof PLUGINS)[number], (typeof PLUGINS)[number]];
      const fnsA = a.fns.slice(0, r.int(1, 2));
      const fnsB = b.fns.slice(0, r.int(1, 2));
      const aImportsB = r.chance(0.6);
      const order = r.pick([
        ['a', 'b'],
        ['b', 'a'],
        ['a', 'b', 'a'],
        ['b', 'a', 'b'],
        ['a', 'a'],
      ] as const);
      // The trap needs a nested or repeated import.
      if (!aImportsB && order.length === 2 && order[0] !== order[1]) return undefined;
      if (!aImportsB && order.every((m) => m === 'a')) return undefined;
      return { a, b, fnsA, fnsB, aImportsB, order };
    },
    render: ({ a, b, fnsA, fnsB, aImportsB, order }) => {
      const handlers: string[] = [];
      const loaded = new Set<string>();
      const steps: string[] = [];
      const load = (m: 'a' | 'b', nested: boolean) => {
        const mod = m === 'a' ? a.module : b.module;
        if (loaded.has(m)) {
          steps.push(
            `${nested ? `the \`import ${mod}\` at the top of \`${a.module}\`` : `\`import ${mod}\``} finds it cached and registers nothing`,
          );
          return;
        }
        loaded.add(m);
        if (m === 'a' && aImportsB) load('b', true);
        const fns = m === 'a' ? fnsA : fnsB;
        handlers.push(...fns);
        steps.push(
          `\`${mod}\`${nested ? ` (imported at the top of \`${a.module}\`)` : ''} registers ${list(fns.map(code))}`,
        );
      };
      for (const m of order) load(m, false);
      const plugin = (p: typeof a, fns: readonly string[], imports: string) =>
        `(root / "${p.module}.py").write_text('''
import registry${imports}
${fns
  .map(
    (f) => `
@registry.register
def ${f}():
    pass`,
  )
  .join('\n')}
''')`;
      return {
        code: `${SETUP}
(root / "registry.py").write_text('''
handlers = []

def register(fn):
    handlers.append(fn.__name__)
    return fn
''')
${plugin(a, fnsA, aImportsB ? `\nimport ${b.module}` : '')}
${plugin(b, fnsB, '')}

import registry
${order.map((m) => `import ${m === 'a' ? a.module : b.module}`).join('\n')}
print(registry.handlers)`,
        output: pyList(handlers.map(pyStr)),
        why: `Each plugin runs its top-level code once, registering its functions in the one shared \`registry\` module: ${steps.join('; ')}.`,
      };
    },
  }).map(withSuffix('r')),
  ...generatedOutputs({
    family: 'py-from-import-binding',
    difficulty: 3,
    language: 'python',
    hints: [
      '`from m import x` copies the binding at import time into your own namespace.',
      'Rebinding a module global is not the same as changing the object it refers to.',
    ],
    count: 7,
    exclude: ['False True', 'Report 2026-11-25\nReport 2000-01-01'],
    params: (r) => ({
      theme: r.pick(STATE_MODULES),
      kind: r.pick(['int', 'list'] as const),
      start: r.int(0, 5),
      step: r.int(1, 5),
      calls: r.int(1, 3),
      tags: r.sample(TAG_WORDS, 3),
      initial: r.int(0, 2),
    }),
    render: ({ theme, kind, start, step, calls, tags, initial }) => {
      if (kind === 'int') {
        const end = start + calls * step;
        return {
          code: `${SETUP}
(root / "${theme.module}.py").write_text('''
${theme.int} = ${start}

def ${theme.fn}():
    global ${theme.int}
    ${theme.int} += ${step}
''')

import ${theme.module}
from ${theme.module} import ${theme.int}, ${theme.fn}
${Array.from({ length: calls }, () => `${theme.fn}()`).join('\n')}
print(${theme.int}, ${theme.module}.${theme.int})`,
          output: `${start} ${end}`,
          why: `\`from ${theme.module} import ${theme.int}\` bound a local name to the int ${start}. Each call of \`${theme.fn}\` rebinds the module’s global (${calls} × ${step}), so \`${theme.module}.${theme.int}\` is ${end}, but the local copy still refers to ${start}: ints are immutable, so the change is a new object.`,
        };
      }
      const start2 = tags.slice(0, initial);
      const added = tags.slice(initial, initial + calls);
      const end = [...start2, ...added];
      return {
        code: `${SETUP}
(root / "${theme.module}.py").write_text('''
${theme.list} = [${start2.map((t) => `"${t}"`).join(', ')}]

def ${theme.add}(value):
    ${theme.list}.append(value)
''')

import ${theme.module}
from ${theme.module} import ${theme.list}, ${theme.add}
${added.map((t) => `${theme.add}("${t}")`).join('\n')}
print(len(${theme.list}), len(${theme.module}.${theme.list}), ${theme.list} is ${theme.module}.${theme.list})`,
        output: `${end.length} ${end.length} True`,
        why: `\`from ${theme.module} import ${theme.list}\` binds a local name to the same list object. \`${theme.add}\` only appends to that list (it never rebinds the global), so both names see all ${end.length} items and \`is\` is \`True\`.`,
      };
    },
  }),
  ...generatedOutputs({
    family: 'py-from-import-binding',
    difficulty: 4,
    language: 'python',
    hints: [
      'A function looks up global names in the module where it is defined, at call time.',
      'Patch the name where it is looked up, not where it was defined.',
    ],
    count: 7,
    exclude: ['False True', 'Report 2026-11-25\nReport 2000-01-01'],
    params: (r) => {
      const theme = r.pick(PATCH_THEMES);
      const [original, replacement] = r.sample(theme.values, 2) as [string, string];
      return {
        theme,
        original,
        replacement,
        style: r.pick(['from', 'module'] as const),
        target: r.pick(['source', 'consumer'] as const),
      };
    },
    render: ({ theme, original, replacement, style, target }) => {
      const patched = (style === 'from') === (target === 'consumer');
      const result = `${theme.prefix}${patched ? replacement : original}`;
      const targetName = target === 'source' ? theme.source : theme.consumer;
      const lookup =
        style === 'from'
          ? `\`from ${theme.source} import ${theme.fn}\` copied the function into \`${theme.consumer}\`, and \`${theme.method}\` looks up \`${theme.fn}\` in \`${theme.consumer}\``
          : `\`${theme.method}\` calls \`${theme.source}.${theme.fn}()\`, looking the function up on the \`${theme.source}\` module at call time`;
      const effect = patched
        ? `so replacing \`${targetName}.${theme.fn}\` changes the result`
        : target === 'source'
          ? `so replacing \`${theme.source}.${theme.fn}\` does not affect it`
          : `so setting \`${theme.consumer}.${theme.fn}\` only adds an unused attribute`;
      return {
        code: `${SETUP}
(root / "${theme.source}.py").write_text('''
def ${theme.fn}():
    return "${original}"
''')
(root / "${theme.consumer}.py").write_text('''
${style === 'from' ? `from ${theme.source} import ${theme.fn}` : `import ${theme.source}`}

def ${theme.method}():
    return "${theme.prefix}" + ${style === 'from' ? theme.fn : `${theme.source}.${theme.fn}`}()
''')

import ${theme.source}
import ${theme.consumer}
${targetName}.${theme.fn} = lambda: "${replacement}"
print(${theme.consumer}.${theme.method}())`,
        output: result,
        why: `${lookup}, ${effect}: it prints \`${result}\`.`,
      };
    },
  }).map(withSuffix('p')),
  ...generatedOutputs({
    family: 'py-name-main',
    difficulty: 2,
    language: 'python',
    hints: [
      'An imported module runs its top-level code with `__name__` set to its module name.',
      'A module is executed only on its first import.',
    ],
    count: 6,
    exclude: ['module name: greetings\nhello ana\n__main__', 'defining things\ntool started'],
    params: (r) => {
      const [a, b] = r.pick(NAME_PAIRS);
      return {
        a,
        b,
        importBefore: r.chance(0.5),
        mainImportsBFirst: r.chance(0.5),
      };
    },
    render: ({ a, b, importBefore, mainImportsBFirst }) => {
      const out: string[] = [];
      const steps: string[] = [];
      let bLoaded = false;
      const loadB = (via: string) => {
        if (bLoaded) {
          steps.push(`${via} finds \`${b}\` cached, so nothing runs`);
          return;
        }
        bLoaded = true;
        out.push(`${b}: ${b}`);
        steps.push(`${via} runs \`${b}\`, printing \`${b}: ${b}\``);
      };
      if (mainImportsBFirst) loadB(`the script’s \`import ${b}\``);
      if (importBefore) loadB(`the \`import ${b}\` at the top of \`${a}\``);
      out.push(`${a}: ${a}`);
      steps.push(`\`${a}\` prints \`${a}: ${a}\``);
      if (!importBefore) loadB(`then its \`import ${b}\``);
      out.push('main: __main__');
      const guard = (m: string) => `
if __name__ == "__main__":
    print("${m} demo")`;
      return {
        code: `${SETUP}
(root / "${b}.py").write_text('''
print("${b}:", __name__)
${guard(b)}
''')
(root / "${a}.py").write_text('''
${importBefore ? `import ${b}\n` : ''}print("${a}:", __name__)
${importBefore ? '' : `import ${b}\n`}${guard(a)}
''')

${mainImportsBFirst ? `import ${b}\n` : ''}import ${a}
print("main:", __name__)`,
        output: out.join('\n'),
        why: `Imported modules see their own name in \`__name__\`, so neither demo block runs. In order: ${steps.join('; ')}. Only the script itself has \`__name__ == "__main__"\`.`,
      };
    },
  }),
  ...generatedOutputs({
    family: 'py-module-reload',
    difficulty: 4,
    language: 'python',
    hints: [
      '`importlib.reload` re-executes the module code in the same module object.',
      'Names copied with `from m import x` are not updated by a reload.',
    ],
    count: 6,
    exclude: ['loading limits\nloading limits\n1 20', 'False False 2'],
    params: (r) => ({
      module: r.pick(['limits', 'flags', 'rates', 'quotas'] as const),
      name: r.pick(['MAX', 'RATE', 'SIZE', 'TIMEOUT'] as const),
      values: r.sample([1, 2, 3, 5, 8, 10, 20, 30, 60, 100], 3) as [number, number, number],
      twice: r.chance(0.6),
      keep: r.chance(0.6),
    }),
    render: ({ module, name, values, twice, keep }) => {
      // A snapshot between the two reloads only says something when there are two.
      const snapshot = twice && keep;
      const [v1, v2, v3] = values;
      const last = twice ? v3 : v2;
      const file = (v: number) => `(root / "${module}.py").write_text('''
print("loading ${module}")
${name} = ${v}
''')`;
      const loads = twice ? 3 : 2;
      const printed = snapshot ? [v1, last, v2] : [v1, last];
      return {
        code: `${SETUP_RELOAD}
import importlib
${file(v1)}

import ${module}
from ${module} import ${name}
${file(v2)}
importlib.reload(${module})${snapshot ? `\nafter_first = ${module}.${name}` : ''}${twice ? `\n${file(v3)}\nimportlib.reload(${module})` : ''}
print(${name}, ${module}.${name}${snapshot ? ', after_first' : ''})`,
        output: `${Array.from({ length: loads }, () => `loading ${module}`).join('\n')}\n${printed.join(' ')}`,
        why: `The import and ${twice ? 'each of the two reloads' : 'the reload'} run the module code, so \`loading ${module}\` prints ${loads} times. Each reload rebinds \`${module}.${name}\` in the same module object (finally ${last}), but the \`${name}\` copied by \`from ${module} import ${name}\` still holds ${v1}${snapshot ? `, and \`after_first\` keeps the value read after the first reload, ${v2}` : ''}.`,
      };
    },
  }),
  ...generatedOutputs({
    family: 'py-packages',
    difficulty: 3,
    language: 'python',
    hints: [
      'Importing a package runs its `__init__.py`; submodules load only when something imports them.',
      'Loading a submodule, in any form, sets it as an attribute of its package.',
    ],
    count: 7,
    exclude: ['18.0\n1.2', 'not loaded yet\nHI!'],
    params: (r) => {
      const subs = r.sample(SUBMODULES, 3);
      const kinds = subs.map(() => r.pick(['none', 'module', 'name'] as const)) as InitImport[];
      if (!kinds.includes('none') || !kinds.includes('name')) return undefined;
      return { pkg: r.pick(PACKAGES), subs, kinds };
    },
    render: ({ pkg, subs, kinds }) => {
      const loadedFirst = subs.filter((_, i) => kinds[i] !== 'none');
      const later = subs[kinds.indexOf('none')]!;
      const loadedAfter = subs.filter((s, i) => kinds[i] !== 'none' || s === later);
      const init = subs
        .map((s, i) =>
          kinds[i] === 'module'
            ? `from . import ${s}`
            : kinds[i] === 'name'
              ? `from .${s} import ${s}_version`
              : '',
        )
        .filter(Boolean)
        .join('\n');
      const reasons = subs.map((s, i) =>
        kinds[i] === 'module'
          ? `\`from . import ${s}\` loads \`${s}\``
          : kinds[i] === 'name'
            ? `\`from .${s} import ${s}_version\` has to load \`${s}\` first, which binds \`${pkg}.${s}\` too`
            : `nothing imports \`${s}\``,
      );
      return {
        code: `${SETUP}
pkg = root / "${pkg}"
pkg.mkdir()
${subs
  .map(
    (s) => `(pkg / "${s}.py").write_text('''
def ${s}_version():
    return 1
''')`,
  )
  .join('\n')}
(pkg / "__init__.py").write_text('''
${init}
''')

import ${pkg}
names = (${subs.map((s) => `"${s}"`).join(', ')})
print([n for n in names if hasattr(${pkg}, n)])
import ${pkg}.${later}
print([n for n in names if hasattr(${pkg}, n)])`,
        output: `${pyList(loadedFirst.map(pyStr))}\n${pyList(loadedAfter.map(pyStr))}`,
        why: `Importing \`${pkg}\` runs \`__init__.py\`: ${reasons.join('; ')}. A submodule becomes an attribute of the package when it is loaded, so first only ${list(loadedFirst.map(code))} ${loadedFirst.length === 1 ? 'is' : 'are'} there; \`import ${pkg}.${later}\` then loads \`${later}\` as well.`,
      };
    },
  }),
  ...generatedOutputs({
    family: 'py-import-forms',
    difficulty: 3,
    language: 'python',
    hints: [
      'Without `__all__`, `from m import *` takes every global name that does not start with `_`, including imported modules.',
      'With `__all__`, it takes exactly the names listed there.',
    ],
    count: 6,
    exclude: ['4.0 2 report.csv', 'module json\n{"ok": true}'],
    params: (r) => {
      const names = [
        r.pick(['json', 're', 'math']),
        r.pick(['VERSION', 'DEFAULT_LIMIT', 'NAME']),
        r.pick(['_cache', '_registry', '_seen']),
        r.pick(['helper', 'parse', 'render']),
        r.pick(['_internal', '_validate', '_load']),
      ] as const;
      const withAll = r.chance(0.6);
      const all = withAll ? names.filter(() => r.chance(0.5)) : undefined;
      if (all && all.length === 0) return undefined;
      // With __all__, keep it only when it differs from the default rule.
      if (all) {
        const defaults = names.filter((n) => !n.startsWith('_'));
        if (all.length === defaults.length && all.every((n) => defaults.includes(n)))
          return undefined;
      }
      return { module: r.pick(STAR_MODULES), names, all };
    },
    render: ({ module, names, all }) => {
      const [mod, constant, privateVar, fn, privateFn] = names;
      const imported = all
        ? names.filter((n) => all.includes(n))
        : names.filter((n) => !n.startsWith('_'));
      const constValue = constant === 'VERSION' ? '"1.0"' : constant === 'NAME' ? '"tool"' : '10';
      return {
        code: `${SETUP}
(root / "${module}.py").write_text('''
import ${mod}

${constant} = ${constValue}
${privateVar} = {}

def ${fn}():
    return ${constant}

def ${privateFn}():
    return ${privateVar}
${all ? `\n__all__ = [${all.map((n) => `"${n}"`).join(', ')}]\n` : ''}''')

from ${module} import *
print([n for n in ("${names.join('", "')}") if n in globals()])`,
        output: pyList(imported.map(pyStr)),
        why: all
          ? `\`__all__\` decides exactly what \`import *\` takes: ${list(all.map(code))}${all.some((n) => n.startsWith('_')) ? ', even a name with a leading underscore' : ''}${names.some((n) => !n.startsWith('_') && !all.includes(n)) ? `; public names left out of \`__all__\` (${list(names.filter((n) => !n.startsWith('_') && !all.includes(n)).map(code))}) are not imported` : ''}.`
          : `Without \`__all__\`, \`import *\` takes every global that does not start with an underscore: ${list(imported.map(code))}. That includes the module \`${mod}\` that \`${module}\` imported, while \`${privateVar}\` and \`${privateFn}\` stay hidden.`,
      };
    },
  }),
];

// ================================================================ Testing and debugging

const RUN_HELPER = `import io
import unittest

def run(*cases):
    loader = unittest.defaultTestLoader
    suite = unittest.TestSuite(loader.loadTestsFromTestCase(c) for c in cases)
    result = unittest.TextTestRunner(stream=io.StringIO()).run(suite)
    print("run", result.testsRun, "failures", len(result.failures), "errors", len(result.errors))
    return result`;

type TestKind = 'pass' | 'fail' | 'assert' | 'error' | 'raises' | 'skip' | 'hidden';

interface UnitFunction {
  readonly def: string;
  readonly body: Record<TestKind, string>;
  readonly error: string;
}

const AREA: UnitFunction = {
  def: `def area(width, height):
    return width * height`,
  body: {
    pass: 'self.assertEqual(area(3, 4), 12)',
    fail: 'self.assertEqual(area(2, 5), 7)',
    assert: 'assert area(2, 3) == 5',
    error: 'area(None, 2)',
    raises: `with self.assertRaises(TypeError):
            area("3", None)`,
    skip: 'self.assertEqual(area(1, 1), 2)',
    hidden: 'self.assertEqual(area(4, 4), 8)',
  },
  error: '`area(None, 2)` raises `TypeError`',
};

const INITIALS: UnitFunction = {
  def: `def initials(name):
    return "".join(part[0] for part in name.split()).upper()`,
  body: {
    pass: 'self.assertEqual(initials("ada lovelace"), "AL")',
    fail: 'self.assertEqual(initials("grace hopper"), "gh")',
    assert: 'assert initials("alan turing") == "A.T."',
    error: 'initials(None)',
    raises: `with self.assertRaises(AttributeError):
            initials(42)`,
    skip: 'self.assertEqual(initials("ken"), "KT")',
    hidden: 'self.assertEqual(initials("linus"), "x")',
  },
  error: '`initials(None)` raises `AttributeError`',
};

const KIND_NAMES: Record<TestKind, readonly string[]> = {
  pass: ['test_basic', 'test_simple'],
  fail: ['test_expected', 'test_value'],
  assert: ['test_plain_assert', 'test_assert'],
  error: ['test_none', 'test_bad_input'],
  raises: ['test_raises', 'test_rejects'],
  skip: ['test_later', 'test_pending'],
  hidden: ['check_square', 'Test_upper'],
};

// ---------------------------------------------------------------- setUp isolation

const ITEMS = ['pen', 'ink', 'pad', 'clip', 'tape', 'card'] as const;
const TEST_WORDS = ['add', 'bulk', 'clear', 'extra', 'one', 'pair', 'refill', 'zip'] as const;
type SetupMode = 'setUp' | 'setUpClass' | 'class';

// ---------------------------------------------------------------- mock assertion names

interface MockName {
  readonly name: string;
  readonly kind: 'once' | 'with' | 'any' | 'denied' | 'typo' | 'silent';
}
const MOCK_NAMES: readonly MockName[] = [
  { name: 'assert_called_once_with', kind: 'once' },
  { name: 'assert_called_with', kind: 'with' },
  { name: 'assert_any_call', kind: 'any' },
  { name: 'called_once_with', kind: 'denied' },
  { name: 'called_with', kind: 'denied' },
  { name: 'assert_called_once_wiht', kind: 'typo' },
  { name: 'assret_called_with', kind: 'typo' },
  { name: 'asert_any_call', kind: 'typo' },
  { name: 'was_called_with', kind: 'silent' },
  { name: 'has_been_called_with', kind: 'silent' },
];

// ---------------------------------------------------------------- autospec signatures

interface SpecCall {
  readonly args: string;
  readonly ok: boolean;
  readonly why: string;
}

const SIGNATURES: readonly {
  readonly def: string;
  readonly name: string;
  readonly calls: readonly SpecCall[];
}[] = [
  {
    def: 'def charge(customer_id, amount, currency="EUR")',
    name: 'charge',
    calls: [
      { args: '7, 10', ok: true, why: 'both required arguments' },
      { args: '7', ok: false, why: '`amount` is missing' },
      { args: '7, 10, "USD"', ok: true, why: '`currency` given by position' },
      { args: '7, 10, "USD", 1', ok: false, why: 'one positional argument too many' },
      { args: 'amount=3, customer_id=1', ok: true, why: 'keywords in any order' },
      { args: '7, 10, curency="USD"', ok: false, why: '`curency` is not a parameter' },
      { args: '7, customer_id=8', ok: false, why: '`customer_id` is given twice' },
    ],
  },
  {
    def: 'def send(to, subject, *, urgent=False)',
    name: 'send',
    calls: [
      { args: '"a@x.io", "Hi"', ok: true, why: 'both required arguments' },
      { args: '"a@x.io", "Hi", True', ok: false, why: '`urgent` is keyword-only' },
      { args: '"a@x.io", "Hi", urgent=True', ok: true, why: '`urgent` passed by keyword' },
      { args: '"a@x.io"', ok: false, why: '`subject` is missing' },
      { args: 'subject="Hi", to="a@x.io"', ok: true, why: 'keywords in any order' },
      { args: '"a@x.io", "Hi", priority=1', ok: false, why: '`priority` is not a parameter' },
    ],
  },
  {
    def: 'def resize(width, height=None, /)',
    name: 'resize',
    calls: [
      { args: '800', ok: true, why: '`height` has a default' },
      { args: '800, 600', ok: true, why: 'both by position' },
      { args: 'width=800', ok: false, why: '`width` is positional-only' },
      { args: '800, height=600', ok: false, why: '`height` is positional-only' },
      { args: '', ok: false, why: '`width` is missing' },
      { args: '800, 600, 2', ok: false, why: 'one positional argument too many' },
    ],
  },
] as const;

// ---------------------------------------------------------------- decorator order

const OS_FUNCTIONS = [
  { fn: 'getpid', values: ['42', '7', '1234'] },
  { fn: 'getcwd', values: ['"/work"', '"/srv"', '"/tmp/app"'] },
  { fn: 'cpu_count', values: ['8', '2', '16'] },
  { fn: 'getppid', values: ['1', '99', '500'] },
] as const;
const shown = (v: string) => v.replace(/"/g, '');

const PATH_FUNCTIONS = ['basename', 'dirname'] as const;
const PATHS = ['/data/a.csv', '/srv/logs/app.log', '/home/ana/notes.txt', '/tmp/x/y.json'];
const pathResult = (fn: 'basename' | 'dirname', p: string) =>
  fn === 'basename' ? p.slice(p.lastIndexOf('/') + 1) : p.slice(0, p.lastIndexOf('/'));

const EMAILS = ['ana@x.io', 'bo@x.io', 'cy@x.io', 'dee@x.io', 'eli@x.io'] as const;

export const testingGenerated: readonly QuestionSource[] = [
  ...generatedOutputs({
    family: 'py-unittest-results',
    difficulty: 3,
    language: 'python',
    hints: [
      'A failed assertion (`assertEqual` or a plain `assert`) is a failure; any other exception is an error.',
      'Only methods whose names start with `test` are collected; skipped tests still count as run.',
    ],
    count: 7,
    exclude: ['run 4 failures 1 errors 1', 'run 2 failures 0 errors 0'],
    params: (r) => {
      const n = r.int(3, 5);
      const kinds: TestKind[] = Array.from({ length: n }, () =>
        r.pick(['pass', 'fail', 'assert', 'error', 'raises', 'skip', 'hidden'] as const),
      );
      if (new Set(kinds).size !== kinds.length) return undefined;
      // Keep a trap in every version: a plain assert, a skip, a hidden method or an expected raise.
      if (!kinds.some((k) => ['assert', 'skip', 'hidden', 'raises'].includes(k))) return undefined;
      return {
        fn: r.pick([AREA, INITIALS]),
        kinds,
        names: kinds.map((k) => r.pick(KIND_NAMES[k])),
      };
    },
    render: ({ fn, kinds, names }) => {
      const run = kinds.filter((k) => k !== 'hidden').length;
      const failures = kinds.filter((k) => k === 'fail' || k === 'assert').length;
      const errors = kinds.filter((k) => k === 'error').length;
      const methods = kinds.map((k, i) => {
        const body = fn.body[k];
        return `${k === 'skip' ? '    @unittest.skip("not ready")\n' : ''}    def ${names[i]}(self):
        ${body}`;
      });
      const notes = kinds.map((k, i) => {
        const n = code(names[i]!);
        switch (k) {
          case 'pass':
            return `${n} passes`;
          case 'fail':
            return `${n} fails its \`assertEqual\``;
          case 'assert':
            return `${n} fails too: a plain \`assert\` raises \`AssertionError\`, which counts as a failure`;
          case 'error':
            return `${n} is an error: ${fn.error} in the code under test`;
          case 'raises':
            return `${n} passes, because the exception it expects is raised`;
          case 'skip':
            return `${n} is skipped: counted as run, but neither a failure nor an error`;
          case 'hidden':
            return `${n} is never collected (no lowercase \`test\` prefix)`;
        }
      });
      return {
        code: `${RUN_HELPER}

${fn.def}

class Tests(unittest.TestCase):
${methods.join('\n\n')}

run(Tests)`,
        output: `run ${run} failures ${failures} errors ${errors}`,
        why: `${notes.map((s) => s.charAt(0).toUpperCase() + s.slice(1)).join('. ')}.`,
      };
    },
  }),
  ...generatedOutputs({
    family: 'py-setup-isolation',
    difficulty: 4,
    language: 'python',
    hints: [
      '`setUp` runs before every test; `setUpClass` and class attributes are shared by all tests of the class.',
      'unittest runs the test methods of a class in alphabetical order.',
    ],
    count: 7,
    exclude: ['setUp\nsetUp\nrun 2 failures 0 errors 0', 'run 2 failures 1 errors 0'],
    params: (r) => {
      const n = r.int(2, 3);
      const words = r.sample(TEST_WORDS, n);
      const sorted = [...words].sort();
      // The interesting versions define the tests in a different order from the run order.
      if (words.every((w, i) => w === sorted[i])) return undefined;
      return {
        mode: r.pick(['setUp', 'setUpClass', 'class'] as const satisfies readonly SetupMode[]),
        tests: words.map((w) => ({
          name: `test_${w}`,
          items: r.sample(ITEMS, r.int(1, 3)),
          atLeast: r.chance(0.3),
        })),
      };
    },
    render: ({ mode, tests }) => {
      const shared = mode !== 'setUp';
      const order = [...tests].sort((a, b) => (a.name < b.name ? -1 : 1));
      const out: string[] = [];
      if (mode === 'setUpClass') out.push('setUpClass');
      let size = 0;
      let failures = 0;
      const steps: string[] = [];
      for (const t of order) {
        if (mode === 'setUp') out.push('setUp');
        size = shared ? size + t.items.length : t.items.length;
        out.push(`${t.name} ${size}`);
        const ok = t.atLeast ? size >= t.items.length : size === t.items.length;
        if (!ok) failures++;
        steps.push(`\`${t.name}\` sees ${size} (${ok ? 'passes' : 'fails'})`);
      }
      out.push(`run ${tests.length} failures ${failures} errors 0`);
      const setup =
        mode === 'setUp'
          ? `    def setUp(self):
        print("setUp")
        self.items = []`
          : mode === 'setUpClass'
            ? `    @classmethod
    def setUpClass(cls):
        print("setUpClass")
        cls.items = []`
            : '    items = []';
      const methods = tests.map(
        (t) => `    def ${t.name}(self):
        self.items.extend([${t.items.map((i) => `"${i}"`).join(', ')}])
        print("${t.name}", len(self.items))
        self.assert${t.atLeast ? 'GreaterEqual' : 'Equal'}(len(self.items), ${t.items.length})`,
      );
      return {
        code: `${RUN_HELPER}

class BasketTests(unittest.TestCase):
${setup}

${methods.join('\n\n')}

run(BasketTests)`,
        output: out.join('\n'),
        why: `${
          mode === 'setUp'
            ? '`setUp` runs before each test and creates a new list, so every test starts empty.'
            : mode === 'setUpClass'
              ? '`setUpClass` runs once for the class, so all tests share one list.'
              : 'The list is a class attribute, so all tests share it.'
        } Tests run in alphabetical order, not in the order they are written: ${steps.join(', ')}.`,
      };
    },
  }),
  ...generatedOutputs({
    family: 'py-mock-basics',
    difficulty: 3,
    language: 'python',
    hints: [
      'An iterable `side_effect` gives one result per call; exception instances in it are raised.',
      'An `except` clause only catches the exception types it names.',
    ],
    count: 7,
    exclude: ['queued\n1 a@x.io', "{'id': 1} 2"],
    params: (r) => {
      const errors = Array.from({ length: r.int(1, 3) }, () =>
        r.pick(['timeout', 'connection'] as const),
      );
      return {
        errors,
        id: r.int(2, 99),
        attempts: r.int(1, 4),
        catchBoth: r.chance(0.5),
      };
    },
    render: ({ errors, id, attempts, catchBoth }) => {
      let calls = 0;
      let result = `{'id': ${id}}`;
      let line: string | undefined;
      let reason: string;
      for (;;) {
        if (calls === attempts) {
          result = 'gave up';
          reason = `all ${plural(attempts, 'attempt')} raised a caught error, so it returns \`gave up\``;
          break;
        }
        const effect = errors[calls];
        calls++;
        if (effect === undefined) {
          reason = `call ${calls} returns the dict`;
          break;
        }
        if (effect === 'connection' && !catchBoth) {
          line = 'error: down';
          reason = `call ${calls} raises \`ConnectionError\`, which the \`except TimeoutError\` clause does not catch, so it propagates out of the function`;
          break;
        }
      }
      const effects = [
        ...errors.map((e) =>
          e === 'timeout' ? 'TimeoutError("slow")' : 'ConnectionError("down")',
        ),
        `{"id": ${id}}`,
      ];
      const caught = errors.slice(0, calls).filter((e) => catchBoth || e === 'timeout').length;
      const interesting = caught > 0 || line !== undefined;
      return {
        interesting,
        code: `from unittest.mock import Mock

api = Mock()
api.fetch.side_effect = [${effects.join(', ')}]

def fetch_with_retry(client, attempts):
    for _ in range(attempts):
        try:
            return client.fetch()
        except ${catchBoth ? '(TimeoutError, ConnectionError)' : 'TimeoutError'}:
            pass
    return "gave up"

try:
    print(fetch_with_retry(api, ${attempts}))
except ConnectionError as e:
    print("error:", e)
print(api.fetch.call_count)`,
        output: `${line ?? result}\n${calls}`,
        why: `Each call takes the next item of \`side_effect\`, raising the exceptions in it. With ${plural(attempts, 'attempt')}: ${
          caught > 0 && !(line === undefined && result === 'gave up')
            ? `${plural(caught, 'caught error')} first, then `
            : ''
        }${reason}. The mock recorded ${plural(calls, 'call')}.`,
      };
    },
  }),
  ...generatedOutputs({
    family: 'py-mock-basics',
    difficulty: 2,
    language: 'python',
    hints: [
      'A mock records every call: `call_count`, `called` and `call_args` (the last call).',
      '`call_args` is `None` when the mock was never called.',
    ],
    count: 6,
    exclude: ['queued\n1 a@x.io', "{'id': 1} 2"],
    params: (r) => {
      const users = r
        .sample(EMAILS, r.int(2, 4))
        .map((email) => ({ email, active: r.chance(0.5) }));
      if (users.every((u) => u.active)) return undefined;
      return { users, message: r.pick(['Hi', 'Welcome', 'Reminder', 'News']) };
    },
    render: ({ users, message }) => {
      const sent = users.filter((u) => u.active);
      const last = sent[sent.length - 1];
      return {
        code: `from unittest.mock import Mock

def notify_active(sender, users):
    for user in users:
        if user["active"]:
            sender.send(user["email"], "${message}")

sender = Mock()
notify_active(sender, [
${users.map((u) => `    {"email": "${u.email}", "active": ${u.active ? 'True' : 'False'}},`).join('\n')}
])
print(sender.send.call_count, sender.send.called)
print(sender.send.call_args)`,
        output: `${sent.length} ${sent.length > 0 ? 'True' : 'False'}\n${last ? `call('${last.email}', '${message}')` : 'None'}`,
        why: last
          ? `\`sender.send\` was called once per active user (${list(sent.map((u) => code(u.email)))}), so \`call_count\` is ${sent.length}. \`call_args\` holds only the last call, shown as \`call('${last.email}', '${message}')\`.`
          : 'No user is active, so `sender.send` was never called: `call_count` is 0, `called` is `False`, and `call_args` is `None`.',
      };
    },
  }).map(withSuffix('c')),
  ...generatedOutputs({
    family: 'py-patch-where-used',
    difficulty: 4,
    language: 'python',
    hints: [
      '`patch` replaces one name in one namespace for the duration of the block.',
      '`from m import f` creates a separate name in your module.',
    ],
    count: 6,
    exclude: ["11.0\n('USD',)\nrestored", 'file: a.csv\nfile: PATCHED'],
    params: (r) => ({
      fn: r.pick(PATH_FUNCTIONS),
      path: r.pick(PATHS),
      target: r.pick(['module', 'main'] as const),
      value: r.pick(['PATCHED', 'FAKE', 'MOCKED']),
    }),
    render: ({ fn, path, target, value }) => {
      const real = pathResult(fn, path);
      const a = target === 'main' ? value : real;
      const b = target === 'module' ? value : real;
      const targetText = target === 'main' ? `__main__.${fn}` : `os.path.${fn}`;
      return {
        code: `from unittest.mock import patch
import os.path
from os.path import ${fn}

def label_a(path):
    return "a: " + ${fn}(path)

def label_b(path):
    return "b: " + os.path.${fn}(path)

with patch("${targetText}", return_value="${value}"):
    print(label_a("${path}"), label_b("${path}"))
print(label_a("${path}"), label_b("${path}"))`,
        output: `a: ${a} b: ${b}\na: ${real} b: ${real}`,
        why: `\`label_a\` looks up \`${fn}\` in this module (copied there by \`from os.path import ${fn}\`), while \`label_b\` looks it up on \`os.path\`. Patching \`${targetText}\` replaces only that name, so only \`label_${target === 'main' ? 'a' : 'b'}\` sees \`${value}\`; the other still returns \`${real}\`. After the block, the original is restored.`,
      };
    },
  }),
  ...generatedOutputs({
    family: 'py-patch-advanced',
    difficulty: 4,
    language: 'python',
    hints: [
      'Stacked `@patch` decorators apply bottom-up: the bottom one supplies the first mock argument.',
    ],
    count: 7,
    exclude: ['42 /work\n42 /work', "[11.0, 9.0]\n('GBP',)", 'frozen frozen 2\nreal time'],
    params: (r) => {
      const fns = r.sample(OS_FUNCTIONS, r.int(2, 3));
      return { fns, values: fns.map((f) => r.pick(f.values)) };
    },
    render: ({ fns, values }) => {
      // Parameters named after the decorators read top-down: the classic mistake.
      const params = fns.map((f) => `mock_${f.fn}`);
      const bottomUp = [...values].reverse();
      const shownParams = params.map((p, i) => ({ p, v: shown(bottomUp[i]!) }));
      return {
        code: `from unittest.mock import patch
import os

${fns.map((f, i) => `@patch("os.${f.fn}", return_value=${values[i]})`).join('\n')}
def check(${params.join(', ')}):
    print(${params.map((p) => `${p}.return_value`).join(', ')})
    print(${fns.map((f) => `os.${f.fn}()`).join(', ')})

check()`,
        output: `${shownParams.map((s) => s.v).join(' ')}\n${values.map(shown).join(' ')}`,
        why: `Decorators apply from the bottom up, so the first parameter receives the mock for \`os.${fns[fns.length - 1]!.fn}\`: ${shownParams.map((s) => `\`${s.p}\` is really the mock returning \`${s.v}\``).join(', ')}. The names do not matter to \`patch\`. Calling the patched functions directly shows the true mapping: \`${values.map(shown).join(' ')}\`.`,
      };
    },
  }),
  ...generatedOutputs({
    family: 'py-mock-pitfalls',
    difficulty: 4,
    language: 'python',
    hints: [
      'A `Mock` refuses attribute names that start with `assert` (and common misspellings) or that are an assertion name without its `assert_` prefix.',
      'Any other unknown attribute is silently created as a new mock, so calling it checks nothing.',
    ],
    count: 7,
    exclude: ['done False\ncaught typo', 'ok\nwrong call caught', 'AttributeError\nverified'],
    params: (r) => {
      const names = r.sample(MOCK_NAMES, 4);
      const count = (...kinds: MockName['kind'][]) =>
        names.filter((n) => kinds.includes(n.kind)).length;
      // One silent no-op, at least one refused name and at least one real assertion.
      if (
        count('silent') !== 1 ||
        count('denied', 'typo') === 0 ||
        count('once', 'with', 'any') === 0
      )
        return undefined;
      const calls = Array.from({ length: r.int(1, 2) }, () => r.int(1, 3));
      return { names, calls, check: r.pick(calls.length > 1 ? [1, 2, 3] : [calls[0]!, 4]) };
    },
    render: ({ names, calls, check }) => {
      const last = calls[calls.length - 1];
      const outcome = (n: MockName): { text: string; why: string } => {
        switch (n.kind) {
          case 'once': {
            const ok = calls.length === 1 && calls[0] === check;
            return {
              text: ok ? 'passed' : 'AssertionError',
              why: ok
                ? 'one call with exactly that argument'
                : calls.length !== 1
                  ? `\`save\` was called ${calls.length} times`
                  : `the call had \`{"id": ${calls[0]}}\``,
            };
          }
          case 'with':
            return last === check
              ? { text: 'passed', why: 'the last call matches' }
              : { text: 'AssertionError', why: `the last call had \`{"id": ${last}}\`` };
          case 'any':
            return calls.includes(check)
              ? { text: 'passed', why: 'one of the calls matches' }
              : { text: 'AssertionError', why: 'no call had that argument' };
          case 'denied':
            return {
              text: 'AttributeError',
              why: 'an assertion name without `assert_` is refused',
            };
          case 'typo':
            return { text: 'AttributeError', why: 'a misspelled assertion is refused' };
          case 'silent':
            return {
              text: 'passed',
              why: 'an unknown name becomes a child mock, and calling it checks nothing',
            };
        }
      };
      const results = names.map((n) => ({ n, ...outcome(n) }));
      return {
        code: `from unittest.mock import Mock

m = Mock()
${calls.map((c) => `m.save({"id": ${c}})`).join('\n')}
for name in [${names.map((n) => `"${n.name}"`).join(', ')}]:
    try:
        getattr(m.save, name)({"id": ${check}})
        print(name, "passed")
    except AttributeError:
        print(name, "AttributeError")
    except AssertionError:
        print(name, "AssertionError")`,
        output: results.map((x) => `${x.n.name} ${x.text}`).join('\n'),
        why: `${results.map((x) => `\`${x.n.name}\`: ${x.text} (${x.why})`).join('. ')}.`,
      };
    },
  }),
  ...generatedOutputs({
    family: 'py-mock-pitfalls',
    difficulty: 3,
    language: 'python',
    hints: ['`create_autospec` checks every call against the real function’s signature.'],
    count: 7,
    exclude: ['done False\ncaught typo', 'ok\nwrong call caught', 'AttributeError\nverified'],
    params: (r) => {
      const sig = r.pick(SIGNATURES);
      const calls = r.sample(sig.calls, r.int(3, 4));
      if (calls.every((c) => c.ok) || calls.every((c) => !c.ok)) return undefined;
      return { sig, calls };
    },
    render: ({ sig, calls }) => ({
      code: `from unittest.mock import create_autospec

${sig.def}:
    raise NotImplementedError

fake = create_autospec(${sig.name}, return_value="ok")

def attempt(call):
    try:
        return call()
    except TypeError:
        return "TypeError"

print(${calls.map((c) => `attempt(lambda: fake(${c.args}))`).join(',\n      ')})`,
      output: calls.map((c) => (c.ok ? 'ok' : 'TypeError')).join(' '),
      why: `The autospecced mock accepts exactly the calls the real \`${sig.name}\` would accept: ${calls
        .map((c) => `\`fake(${c.args})\` ${c.ok ? 'is fine' : 'raises `TypeError`'} (${c.why})`)
        .join('; ')}.`,
    }),
  }).map(withSuffix('s')),
];

// ================================================================ asyncio

/**
 * A model of the asyncio ready queue for programs that only use
 * `asyncio.sleep(0)`, `create_task`, `await task` and `gather`: the loop runs
 * ready callbacks first in, first out; `sleep(0)` puts the task back at the
 * end; a task that finishes schedules its waiters' wake-ups; `gather` wakes
 * its caller one callback later (its own done-callback runs first).
 */
type Op =
  | { readonly k: 'print'; readonly text: string }
  | { readonly k: 'sleep' }
  | { readonly k: 'spawn'; readonly task: number }
  | { readonly k: 'await'; readonly task: number }
  | { readonly k: 'gather'; readonly tasks: readonly number[] };

function simulate(
  programs: readonly (readonly Op[])[],
  /** Called when an `await` finds its task already done. */
  awaitedDone: (task: number) => void = () => undefined,
): string[] {
  const out: string[] = [];
  const pc = programs.map(() => 0);
  const done = programs.map(() => false);
  const waiters: (() => void)[][] = programs.map(() => []);
  const queue: (() => void)[] = [];
  const step = (t: number): void => {
    for (;;) {
      const op = programs[t]![pc[t]!];
      if (!op) {
        done[t] = true;
        for (const w of waiters[t]!) queue.push(w);
        return;
      }
      pc[t]!++;
      switch (op.k) {
        case 'print':
          out.push(op.text);
          break;
        case 'sleep':
          queue.push(() => step(t));
          return;
        case 'spawn':
          queue.push(() => step(op.task));
          break;
        case 'await':
          if (done[op.task]) {
            awaitedDone(op.task);
            break;
          }
          waiters[op.task]!.push(() => step(t));
          return;
        case 'gather':
          for (const c of op.tasks) queue.push(() => step(c));
          for (const c of op.tasks)
            waiters[c]!.push(() => {
              if (op.tasks.every((x) => done[x])) queue.push(() => step(t));
            });
          return;
      }
    }
  };
  queue.push(() => step(0));
  while (queue.length) queue.shift()!();
  return out;
}

const pr = (text: string): Op => ({ k: 'print', text });
const SLEEP: Op = { k: 'sleep' };
const sleeps = (n: number): Op[] => Array.from({ length: n }, () => SLEEP);

const WORKER_NAMES = ['fetch', 'parse', 'save', 'load', 'send', 'scan'] as const;

export const asyncGenerated: readonly QuestionSource[] = [
  ...generatedOutputs({
    family: 'py-task-interleaving',
    difficulty: 3,
    language: 'python',
    hints: [
      '`await asyncio.sleep(0)` hands control to the next ready task.',
      'The event loop runs ready tasks first in, first out.',
    ],
    count: 7,
    exclude: ['task created\nw step 1\nmain resumed\nw step 2', 'a 0\nb 0\na 1\nb 1\nb 2'],
    params: (r) => {
      const names = r.sample(['a', 'b', 'c', 'x', 'y'], r.int(2, 3));
      const counts = names.map(() => r.int(1, 4));
      if (new Set(counts).size === 1) return undefined;
      return { names, counts };
    },
    render: ({ names, counts }) => {
      const workers = names.map((n, i) =>
        Array.from({ length: counts[i]! }, (_, j) => [pr(`${n} ${j}`), SLEEP]).flat(),
      );
      const out = simulate([[{ k: 'gather', tasks: names.map((_, i) => i + 1) }], ...workers]);
      const max = Math.max(...counts);
      const longest = names.filter((_, i) => counts[i] === max);
      return {
        code: `import asyncio

async def count(name, n):
    for i in range(n):
        print(name, i)
        await asyncio.sleep(0)

async def main():
    await asyncio.gather(${names.map((n, i) => `count("${n}", ${counts[i]})`).join(', ')})

asyncio.run(main())`,
        output: out.join('\n'),
        why: `\`gather\` starts the coroutines as tasks in argument order. Each \`sleep(0)\` puts a task at the back of the queue, so they take turns printing one number each. A task drops out after its last number while the others keep alternating, so the output ends with ${longest.length === 1 ? `\`${longest[0]}\`, which has the most numbers` : `${list(longest.map(code))}, which have the most numbers`} (${max}).`,
      };
    },
  }),
  ...generatedOutputs({
    family: 'py-task-interleaving',
    difficulty: 4,
    language: 'python',
    hints: [
      '`create_task` schedules a task; it runs only when the current task reaches an `await` that yields.',
      'Awaiting an unfinished task suspends the caller until it is done; awaiting a finished one does not.',
    ],
    count: 7,
    exclude: ['task created\nw step 1\nmain resumed\nw step 2', 'a 0\nb 0\na 1\nb 1\nb 2'],
    params: (r) => {
      const names = r.sample(['w', 'x', 'y', 'z'], r.int(1, 2));
      return { names, steps: names.map(() => r.int(1, 3)), ticks: r.int(0, 2) };
    },
    render: ({ names, steps, ticks }) => {
      const mainOps: Op[] = [
        ...names.map((_, i): Op => ({ k: 'spawn', task: i + 1 })),
        pr('tasks created'),
        ...Array.from({ length: ticks }, () => [SLEEP, pr('main resumed')]).flat(),
        ...names.map((_, i): Op => ({ k: 'await', task: i + 1 })),
        pr('main done'),
      ];
      const workers = names.map((n, i) =>
        Array.from({ length: steps[i]! }, (_, j) => [pr(`${n} step ${j + 1}`), SLEEP]).flat(),
      );
      const already: number[] = [];
      const out = simulate([mainOps, ...workers], (t) => already.push(t));
      const vars = names.map((n) => `task_${n}`);
      return {
        code: `import asyncio

async def worker(name, steps):
    for i in range(steps):
        print(name, "step", i + 1)
        await asyncio.sleep(0)

async def main():
${names.map((n, i) => `    ${vars[i]} = asyncio.create_task(worker("${n}", ${steps[i]}))`).join('\n')}
    print("tasks created")
${Array.from({ length: ticks }, () => '    await asyncio.sleep(0)\n    print("main resumed")').join('\n')}${ticks ? '\n' : ''}${vars.map((v) => `    await ${v}`).join('\n')}
    print("main done")

asyncio.run(main())`,
        output: out.join('\n'),
        why: `\`create_task\` only schedules ${names.length === 1 ? 'the worker' : 'the workers'}, so \`tasks created\` prints first. ${
          ticks
            ? `Each \`await asyncio.sleep(0)\` in \`main\` puts it at the back of the ready queue, so every unfinished worker runs one step before \`main resumed\` prints. `
            : ''
        }${vars
          .map((v, i) =>
            already.includes(i + 1)
              ? `\`${v}\` has already finished, so \`await ${v}\` returns at once`
              : `\`await ${v}\` suspends \`main\` until \`${names[i]}\` has finished`,
          )
          .join(
            '; ',
          )}${names.length > 1 ? ' (the workers take turns, one step per `sleep(0)`)' : ''}. \`main done\` prints last.`,
      };
    },
  }).map(withSuffix('t')),
  ...generatedOutputs({
    family: 'py-gather',
    difficulty: 3,
    language: 'python',
    hints: [
      'Coroutines passed to `gather` run concurrently.',
      'The results list follows the argument order, not the completion order.',
    ],
    count: 7,
    exclude: [
      "finished fast\nfinished slow\n['SLOW', 'FAST']",
      '[10, "ValueError(\'bad 2\')", 30]',
    ],
    params: (r) => {
      const names = r.sample(WORKER_NAMES, r.int(2, 3));
      const steps = names.map(() => r.int(0, 4));
      const order = names.map((_, i) => i).sort((a, b) => steps[a]! - steps[b]! || a - b);
      if (order.every((v, i) => v === i)) return undefined;
      return { names, steps, upper: r.chance(0.5) };
    },
    render: ({ names, steps, upper }) => {
      const workers = names.map((n, i) => [...sleeps(steps[i]!), pr(`finished ${n}`)]);
      const out = simulate([[{ k: 'gather', tasks: names.map((_, i) => i + 1) }], ...workers]);
      const results = names.map((n) => (upper ? pyStr(n.toUpperCase()) : String(n.length)));
      return {
        code: `import asyncio

async def work(name, steps):
    for _ in range(steps):
        await asyncio.sleep(0)
    print("finished", name)
    return ${upper ? 'name.upper()' : 'len(name)'}

async def main():
    results = await asyncio.gather(${names.map((n, i) => `work("${n}", ${steps[i]})`).join(', ')})
    print(results)

asyncio.run(main())`,
        output: `${out.join('\n')}\n${pyList(results)}`,
        why: `The tasks run concurrently and each \`sleep(0)\` is one turn, so they finish in order of their step counts (${names.map((n, i) => `${n}: ${steps[i]}`).join(', ')}${new Set(steps).size < steps.length ? '; ties keep argument order' : ''}). The results list still follows the argument order: \`${pyList(results)}\`.`,
      };
    },
  }),
  ...generatedOutputs({
    family: 'py-gather',
    difficulty: 4,
    language: 'python',
    hints: [
      'By default, `gather` raises the first exception from its awaitables.',
      'With `return_exceptions=True`, exceptions are returned in the results list instead.',
    ],
    count: 7,
    exclude: [
      "finished fast\nfinished slow\n['SLOW', 'FAST']",
      '[10, "ValueError(\'bad 2\')", 30]',
    ],
    params: (r) => {
      const ns = r.sample([1, 2, 3, 4, 5, 6, 7, 8, 9], r.int(3, 4));
      const k = r.int(2, 4);
      if (!ns.some((n) => n % k === 0) || ns.every((n) => n % k === 0)) return undefined;
      return { ns, k, m: r.pick([10, 100, 3]), collect: r.chance(0.55) };
    },
    render: ({ ns, k, m, collect }) => {
      const bad = ns.filter((n) => n % k === 0);
      const results = ns.map((n) => (n % k === 0 ? pyStr(`error: bad ${n}`) : String(n * m)));
      return {
        code: `import asyncio

async def load(n):
    await asyncio.sleep(0)
    if n % ${k} == 0:
        raise ValueError(f"bad {n}")
    return n * ${m}

async def main():
    try:
        results = await asyncio.gather(*(load(n) for n in [${ns.join(', ')}])${collect ? ', return_exceptions=True' : ''})
        print([r if not isinstance(r, Exception) else f"error: {r}" for r in results])
    except ValueError as e:
        print("failed:", e)

asyncio.run(main())`,
        output: collect ? pyList(results) : `failed: bad ${bad[0]}`,
        why: collect
          ? `With \`return_exceptions=True\`, each failing call (${list(bad.map(String))}, divisible by ${k}) puts its \`ValueError\` in the results list at its own position, and the other results are still returned.`
          : `Without \`return_exceptions\`, \`gather\` raises the first exception: the loads run in argument order, and ${bad[0]} is the first that is divisible by ${k}. No results list is printed${bad.length > 1 ? `; the later ${bad.length > 2 ? 'errors' : 'error'} for ${list(bad.slice(1).map(String))} ${bad.length > 2 ? 'are' : 'is'} not reported` : ''}.`,
      };
    },
  }).map(withSuffix('e')),
  ...generatedOutputs({
    family: 'py-async-basics',
    difficulty: 2,
    language: 'python',
    hints: [
      'Awaiting coroutines one after another runs them one after another.',
      '`gather` runs them concurrently, switching at every `await` that yields.',
    ],
    count: 7,
    exclude: ['price 9.5', 'start a\nend a\nstart b\nend b'],
    params: (r) => {
      const names = r.sample(['a', 'b', 'c', 'x', 'y'], r.int(2, 3));
      return {
        names,
        pauses: names.map(() => r.int(0, 2)),
        concurrent: r.chance(0.6),
      };
    },
    render: ({ names, pauses, concurrent }) => {
      const body = (i: number): Op[] => [
        pr(`start ${names[i]}`),
        ...sleeps(pauses[i]!),
        pr(`end ${names[i]}`),
      ];
      const programs: Op[][] = concurrent
        ? [
            [{ k: 'gather', tasks: names.map((_, i) => i + 1) }, pr('all done')],
            ...names.map((_, i) => body(i)),
          ]
        : [[...names.flatMap((_, i) => body(i)), pr('all done')]];
      const out = simulate(programs);
      const interleaved =
        out.join('\n') !==
        names
          .flatMap((n) => [`start ${n}`, `end ${n}`])
          .concat('all done')
          .join('\n');
      return {
        interesting: !concurrent || interleaved,
        code: `import asyncio

async def step(name, pauses):
    print("start", name)
    for _ in range(pauses):
        await asyncio.sleep(0)
    print("end", name)

async def main():
${
  concurrent
    ? `    await asyncio.gather(${names.map((n, i) => `step("${n}", ${pauses[i]})`).join(', ')})`
    : names.map((n, i) => `    await step("${n}", ${pauses[i]})`).join('\n')
}
    print("all done")

asyncio.run(main())`,
        output: out.join('\n'),
        why: concurrent
          ? `\`gather\` runs the steps as concurrent tasks: all of them start in argument order, and each \`sleep(0)\` lets the next task run, so a step with fewer pauses ends sooner (${names.map((n, i) => `${n}: ${pauses[i]}`).join(', ')}). \`all done\` prints after every step has ended.`
          : `Each \`await step(...)\` runs that coroutine to completion before the next line starts, so the steps never overlap, whatever their pauses. \`sleep(0)\` yields to the event loop, but no other task is ready.`,
      };
    },
  }),
  ...generatedOutputs({
    family: 'py-taskgroup',
    difficulty: 5,
    language: 'python',
    hints: [
      'When a task in a `TaskGroup` fails, the group cancels the tasks still running.',
      'Then the group raises an `ExceptionGroup`, which `except*` can handle.',
    ],
    count: 6,
    exclude: ['8', "['slow canceled', 'caught bad data']"],
    params: (r) => {
      const brokenSteps = r.int(2, 4);
      const names = r.sample(['a', 'b', 'c', 'd'], r.int(2, 3));
      return {
        brokenSteps,
        quick: names.map((n) => ({ name: n, steps: r.int(0, brokenSteps - 1) })),
        message: r.pick(['bad data', 'disk full', 'no access', 'timeout']),
        // Where broken() and slow() go among the created tasks.
        brokenAt: r.int(0, names.length),
        slowFirst: r.chance(0.5),
      };
    },
    render: ({ brokenSteps, quick, message, brokenAt, slowFirst }) => {
      const finished = quick
        .map((q, i) => ({ ...q, i }))
        .sort((a, b) => a.steps - b.steps || a.i - b.i);
      const log = [
        ...finished.map((q) => pyStr(`${q.name} done`)),
        pyStr('slow canceled'),
        pyStr(`caught ${message}`),
      ];
      const creates = quick.map((q) => `tg.create_task(quick("${q.name}", ${q.steps}, log))`);
      creates.splice(brokenAt, 0, `tg.create_task(broken(${brokenSteps}))`);
      if (slowFirst) creates.unshift('tg.create_task(slow(log))');
      else creates.push('tg.create_task(slow(log))');
      return {
        // The log order should differ from the creation order.
        interesting: finished.some((q, i) => q.i !== i),
        code: `import asyncio

async def quick(name, steps, log):
    for _ in range(steps):
        await asyncio.sleep(0)
    log.append(f"{name} done")

async def slow(log):
    try:
        await asyncio.sleep(10)
        log.append("slow finished")
    except asyncio.CancelledError:
        log.append("slow canceled")
        raise

async def broken(steps):
    for _ in range(steps):
        await asyncio.sleep(0)
    raise ValueError("${message}")

async def main():
    log = []
    try:
        async with asyncio.TaskGroup() as tg:
${creates.map((c) => `            ${c}`).join('\n')}
    except* ValueError as group:
        log.append(f"caught {group.exceptions[0]}")
    print(log)

asyncio.run(main())`,
        output: pyList(log),
        why: `Every \`quick\` task needs fewer turns (${finished.map((q) => `${q.name}: ${q.steps}`).join(', ')}) than \`broken\` (${brokenSteps}), so they all finish first, the fewest turns first${new Set(quick.map((q) => q.steps)).size < quick.length ? ' (ties in creation order)' : ', not in creation order'}. When \`broken\` raises, the group cancels \`slow\`, which logs and re-raises the cancellation; then the group raises an \`ExceptionGroup\` holding the \`ValueError\`, caught by \`except*\`. Nothing waits 10 seconds.`,
      };
    },
  }),
];
