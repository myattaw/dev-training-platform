import type { QuestionSource } from '@pracstack/content-model';
import { generatedOutputs, type Rng } from '../generated';
import { djangoProgram } from './program';

/**
 * Generated versions of the Django web output questions (see ../generated.ts):
 * settings and the app registry, URL routing, views, templates and middleware.
 * Each `render` works out the answer by simulating the Django rule the
 * question is about (converter regexes, middleware order, template lookups
 * and filters, block inheritance); the build runs every program with the real
 * Django in the Python runner and fails if the simulation and Django disagree.
 */

/** Python's repr of a plain string (the values used here contain no quotes). */
const q = (s: string): string => `'${s}'`;
const pyList = (items: readonly string[]): string => `[${items.map(q).join(', ')}]`;
const pyBool = (b: boolean): string => (b ? 'True' : 'False');
const list = (items: readonly string[]): string =>
  items.length <= 1
    ? (items[0] ?? '')
    : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
const sentence = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);
/** Gives a second template of the same family ids of its own. */
const tagged = (tag: string, questions: QuestionSource[]): QuestionSource[] =>
  questions.map((x) => ({ ...x, id: x.id.replace('-gen-', `-gen-${tag}`) }));
const middlewareSetting = (names: readonly string[]): string =>
  `MIDDLEWARE=[${names.map((n) => `"__main__.${n}"`).join(', ')}]`;
/** A script that is its own URLconf, optionally with middleware. */
const urlProgram = (body: string, middleware?: readonly string[]): string =>
  djangoProgram(body, {
    urls: true,
    settings: middleware ? [middlewareSetting(middleware)] : [],
  });

const LAYER_CLASS = `class Layer:
    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        print(type(self).__name__, "in")
        response = self.get_response(request)
        print(type(self).__name__, "out")
        return response`;

const subclasses = (names: readonly string[], base: string): string =>
  names.map((n) => `class ${n}(${base}):\n    pass`).join('\n\n');

// ================================================================ fundamentals

const CONTRIB = [
  { name: 'django.contrib.contenttypes', label: 'contenttypes' },
  { name: 'django.contrib.auth', label: 'auth' },
  { name: 'django.contrib.sessions', label: 'sessions' },
  { name: 'django.contrib.messages', label: 'messages' },
  { name: 'django.contrib.staticfiles', label: 'staticfiles' },
  { name: 'django.contrib.humanize', label: 'humanize' },
] as const;

const APP_LABELS = ['shop', 'blog', 'crm', 'billing', 'library'] as const;
const MODEL_NAMES = ['OrderItem', 'BlogPost', 'Invoice', 'CustomerNote', 'BookLoan'] as const;

const WORD_CONVERTERS = [
  { py: 'value.upper()', fn: (v: string) => v.toUpperCase(), note: 'upper-cases it' },
  {
    py: 'value[::-1]',
    fn: (v: string) => [...v].reverse().join(''),
    note: 'reverses it',
  },
  { py: 'len(value)', fn: (v: string) => String(v.length), note: 'returns its length' },
  {
    py: 'value.capitalize()',
    fn: (v: string) => v.charAt(0).toUpperCase() + v.slice(1),
    note: 'capitalizes it',
  },
] as const;
const WORD_SEGMENTS = ['ada', 'grace', 'linus', 'ken', 'eve', 'x9', 'bob42', 'Alan', 'r2d2'];
const LAYER_NAMES = ['Audit', 'Timer', 'Trace', 'Locale', 'Cors'] as const;
const CUSTOM_SETTINGS = ['PAGE_SIZE', 'BATCH_SIZE', 'MAX_UPLOADS', 'RETRY_LIMIT'] as const;

export const fundamentalsGenerated: readonly QuestionSource[] = [
  // ---------------------------------------------------------------- the app registry
  ...generatedOutputs({
    family: 'dj-fund-app-config',
    difficulty: 3,
    language: 'python',
    hints: [
      'The registry keeps `INSTALLED_APPS` order.',
      '`is_installed()` takes the full dotted name, not the label.',
    ],
    count: 7,
    exclude: ["True\nFalse\n['contenttypes', 'auth']"],
    params: (r) => {
      const installed = r.sample(CONTRIB, r.int(2, 4));
      const has = (label: string) => installed.some((a) => a.label === label);
      // auth's models need contenttypes' ContentType model.
      if (has('auth') && !has('contenttypes')) return undefined;
      const missing = r.pick(CONTRIB.filter((a) => !installed.includes(a)));
      const [byName, byLabel] = r.sample(installed, 2) as [
        (typeof CONTRIB)[number],
        (typeof CONTRIB)[number],
      ];
      const checks = r.sample(
        [
          { arg: byName.name, ok: true, note: `\`"${byName.name}"\` is an installed full name` },
          {
            arg: byLabel.label,
            ok: false,
            note: `\`"${byLabel.label}"\` is only a label, so it is \`False\` even though the app is installed`,
          },
          { arg: missing.name, ok: false, note: `\`"${missing.name}"\` is not installed` },
        ],
        3,
      );
      return { installed, checks };
    },
    render: ({ installed, checks }) => ({
      code: djangoProgram(
        `from django.apps import apps

print([c.label for c in apps.get_app_configs()])
print(${checks.map((c) => `apps.is_installed("${c.arg}")`).join(', ')})`,
        { apps: installed.map((a) => a.name) },
      ),
      output: `${pyList(installed.map((a) => a.label))}\n${checks.map((c) => pyBool(c.ok)).join(' ')}`,
      why: `\`get_app_configs()\` returns the configs in \`INSTALLED_APPS\` order, and an app's label is the last part of its name. \`is_installed()\` compares full dotted names: ${checks.map((c) => c.note).join('; ')}.`,
    }),
  }),
  ...tagged(
    'm',
    generatedOutputs({
      family: 'dj-fund-app-config',
      difficulty: 3,
      language: 'python',
      hints: [
        '`apps.get_model()` finds a model by app label and model name.',
        'The default table name is `<app_label>_<model name in lowercase>`.',
      ],
      count: 7,
      exclude: ['auth.User\nauth_user'],
      params: (r) => ({
        label: r.pick(APP_LABELS),
        cls: r.pick(MODEL_NAMES),
        form: r.pick(['exact', 'lower', 'dotted'] as const),
        table: r.chance(0.4) ? r.pick(['legacy_', 'tbl_', 'old_']) : undefined,
      }),
      render: ({ label, cls, form, table }) => {
        const lower = cls.toLowerCase();
        const dbTable = table ? `${table}${lower}` : `${label}_${lower}`;
        const args =
          form === 'exact'
            ? `"${label}", "${cls}"`
            : form === 'lower'
              ? `"${label}", "${lower}"`
              : `"${label}.${lower}"`;
        return {
          code: djangoProgram(`from django.apps import apps
from django.db import models

class ${cls}(models.Model):
    name = models.CharField(max_length=30)

    class Meta:
        app_label = "${label}"${table ? `\n        db_table = "${dbTable}"` : ''}

Found = apps.get_model(${args})
print(Found._meta.label)
print(Found._meta.db_table)
print(Found._meta.model_name)`),
          output: `${label}.${cls}\n${dbTable}\n${lower}`,
          why: `${
            form === 'exact'
              ? '`apps.get_model()` finds the model by app label and model name'
              : form === 'lower'
                ? 'The model name is matched case-insensitively, so `"' +
                  lower +
                  '"` finds `' +
                  cls +
                  '`'
                : 'The single `"app_label.model_name"` form works too, and the model name is matched case-insensitively'
          }. \`_meta.label\` is \`app_label.ClassName\` and \`model_name\` is the lowercase class name. ${
            table
              ? `\`Meta.db_table\` replaces the default table name \`${label}_${lower}\` with \`${dbTable}\`.`
              : `The default table name is \`<app_label>_<model_name>\`: \`${dbTable}\`.`
          }`,
        };
      },
    }),
  ),

  // ---------------------------------------------------------------- request lifecycle
  ...generatedOutputs({
    family: 'dj-fund-request-lifecycle',
    difficulty: 4,
    language: 'python',
    hints: [
      'Middleware runs before URL resolution; converters run during it.',
      'A URL that no pattern matches still passes through the middleware.',
    ],
    count: 7,
    exclude: ['middleware\nresolve\nview ADA'],
    params: (r) => {
      const urls = r.sample(WORD_SEGMENTS, 2);
      if (!urls.some((u) => /^[a-z]+$/.test(u))) return undefined;
      const conv = r.pick(WORD_CONVERTERS);
      // A palindrome would hide what the converter does.
      if (urls.some((u) => conv.fn(u) === u)) return undefined;
      return {
        conv,
        layers: r.sample(LAYER_NAMES, r.int(1, 2)),
        urls,
      };
    },
    render: ({ conv, layers, urls }) => {
      const lines: string[] = [];
      const notes: string[] = [];
      for (const seg of urls) {
        lines.push(...layers.map((l) => `${l} in`));
        const ok = /^[a-z]+$/.test(seg);
        if (ok) lines.push(`convert ${seg}`, `view ${conv.fn(seg)}`);
        lines.push(...[...layers].reverse().map((l) => `${l} out`), ok ? '200' : '404');
        notes.push(
          ok
            ? `\`/hi/${seg}/\` matches \`[a-z]+\`, so \`to_python\` ${conv.note} and the view gets \`${conv.fn(seg)}\``
            : `\`/hi/${seg}/\` does not match \`[a-z]+\`, so neither the converter nor the view runs, but the middleware still wraps the 404`,
        );
      }
      return {
        code: urlProgram(
          `from django.http import HttpResponse
from django.test import Client
from django.urls import path, register_converter

class Word:
    regex = "[a-z]+"

    def to_python(self, value):
        print("convert", value)
        return ${conv.py}

    def to_url(self, value):
        return str(value)

register_converter(Word, "word")

${LAYER_CLASS}

${subclasses([...layers].sort(), 'Layer')}

def hello(request, name):
    print("view", name)
    return HttpResponse("ok")

urlpatterns = [path("hi/<word:name>/", hello)]

c = Client()
for url in [${urls.map((u) => `"/hi/${u}/"`).join(', ')}]:
    print(c.get(url).status_code)`,
          layers,
        ),
        output: lines.join('\n'),
        why: `For each request the middleware runs first (${layers.join(', then ')}); URL resolution, with its converter, happens only inside the chain, and the response comes back out in reverse order before the status is printed. ${sentence(notes.join('; '))}.`,
      };
    },
  }),

  // ---------------------------------------------------------------- copies of settings
  ...generatedOutputs({
    family: 'dj-fund-settings-captured',
    difficulty: 4,
    language: 'python',
    hints: [
      'A value copied from `settings` keeps the value it had when it was copied.',
      'A cached function returns what it computed on its first call.',
    ],
    count: 7,
    exclude: ['20 50', 'False\nFalse\nTrue'],
    params: (r) => {
      const prewarm = r.chance(0.5);
      return {
        name: r.pick(CUSTOM_SETTINGS),
        a: r.int(2, 30),
        b: r.int(31, 99),
        prewarm,
        clear: prewarm && r.chance(0.5),
      };
    },
    render: ({ name, a, b, prewarm, clear }) => {
      const lines: string[] = [];
      let cache: number | undefined;
      const show = (live: number) => {
        cache ??= live;
        lines.push(`${a} ${live} ${cache}`);
      };
      const printLine = `print(${name}, live(), cached())`;
      const code: string[] = [];
      if (prewarm) {
        code.push(printLine);
        show(a);
      }
      code.push(`with override_settings(${name}=${b}):`, `    ${printLine}`);
      show(b);
      if (clear) {
        code.push('    cached.cache_clear()', `    ${printLine}`);
        cache = undefined;
        show(b);
      }
      code.push(printLine);
      show(a);
      const cacheNote = prewarm
        ? `\`cached()\` first ran before the block and stored ${a}${
            clear
              ? `; after \`cache_clear()\` it runs again inside the block and stores ${b}, which it keeps returning after the block ends`
              : ', so it ignores the override'
          }`
        : `\`cached()\` first ran inside the block and stored the overridden ${b}, which it keeps returning after the block ends`;
      return {
        code: djangoProgram(
          `from functools import cache
from django.test import override_settings

${name} = settings.${name}  # read once, at import time

def live():
    return settings.${name}

@cache
def cached():
    return settings.${name}

${code.join('\n')}`,
          { settings: [`${name}=${a}`] },
        ),
        output: lines.join('\n'),
        why: `The module constant copied ${a} at import time and never changes, while \`live()\` reads the setting at call time and sees ${b} only inside the block. ${sentence(cacheNote)}.`,
      };
    },
  }),

  // ---------------------------------------------------------------- override_settings
  ...generatedOutputs({
    family: 'dj-fund-override-settings',
    difficulty: 3,
    language: 'python',
    hints: [
      '`override_settings` applies only while its block or decorated function runs.',
      'The innermost override wins.',
    ],
    count: 7,
    exclude: ['True\nFalse'],
    params: (r) => ({
      name: r.pick(CUSTOM_SETTINGS),
      a: r.int(2, 20),
      b: r.int(21, 60),
      c: r.int(61, 99),
      defined: r.chance(0.6),
      steps: r.sample(['call', 'show', 'block'] as const, 3),
    }),
    render: ({ name, a, b, c, defined, steps }) => {
      const base = defined ? String(a) : 'unset';
      const code: string[] = [];
      const lines: string[] = [];
      for (const step of steps[2] === 'show' ? steps : [...steps, 'show' as const]) {
        if (step === 'call') {
          code.push('report()');
          lines.push(`report ${b}`);
        } else if (step === 'show') {
          code.push(`print("now", getattr(settings, "${name}", "unset"))`);
          lines.push(`now ${base}`);
        } else {
          code.push(
            `with override_settings(${name}=${c}):`,
            `    print("block", settings.${name})`,
            '    report()',
          );
          lines.push(`block ${c}`, `report ${b}`);
        }
      }
      return {
        code: djangoProgram(
          `from django.test import override_settings

@override_settings(${name}=${b})
def report():
    print("report", settings.${name})

${code.join('\n')}`,
          { settings: defined ? [`${name}=${a}`] : [] },
        ),
        output: lines.join('\n'),
        why: `The decorator applies its override each time \`report()\` runs, so \`report\` always prints ${b}, even inside the \`with\` block: the decorator's override is applied last, inside the block's. The block itself sees ${c}. Outside both, the setting is ${
          defined
            ? `the configured ${a}`
            : 'not defined at all, so `getattr` returns the default `"unset"`'
        }.`,
      };
    },
  }),
];

// ================================================================ URL routing

const URL_CONVERTERS = [
  {
    conv: 'int',
    kw: 'pk',
    re: /^[0-9]+$/,
    value: (s: string) => String(Number.parseInt(s, 10)),
    rule: 'digits only, converted to an `int`',
  },
  {
    conv: 'slug',
    kw: 'slug',
    re: /^[-a-zA-Z0-9_]+$/,
    value: q,
    rule: 'letters, digits, hyphens and underscores',
  },
  { conv: 'str', kw: 'name', re: /^[^/]+$/, value: q, rule: 'anything without a slash' },
  { conv: 'path', kw: 'rest', re: /^.+$/, value: q, rule: 'anything, slashes included' },
] as const;
const URL_SEGMENTS = ['42', '007', '-3', 'hello-world', 'a_b', 'x.y', 'v2', 'docs/intro'];

const NAMESPACES = ['shop', 'blog', 'docs', 'forum'] as const;
const PREFIXES = ['store/', 'news/', 'help/', 'community/', 'api/v1/', 'v2/'] as const;
const APP_ROUTES = [
  { name: 'index', route: '', suffix: () => '' },
  { name: 'detail', route: '<int:pk>/', suffix: (pk: number) => `${pk}/` },
  { name: 'edit', route: '<int:pk>/edit/', suffix: (pk: number) => `${pk}/edit/` },
] as const;

const LISTING_PREFIXES = ['items', 'pages', 'archive', 'latest', 'browse', 'catalog'] as const;
const LISTING_TEMPLATES = ['print', 'grid', 'compact', 'table'] as const;

export const routingGenerated: readonly QuestionSource[] = [
  // ---------------------------------------------------------------- converters, first match wins
  ...generatedOutputs({
    family: 'dj-url-converters',
    difficulty: 3,
    language: 'python',
    hints: [
      'Patterns are tried in order; the first one whose converters match wins.',
      '`int` converts to an integer, the others pass a string.',
    ],
    count: 8,
    exclude: ["{'pk': 42}\nint", "{'slug': 'hello-world_2'}"],
    params: (r) => {
      const patterns = r.sample(URL_CONVERTERS, 2);
      const segs = r.sample(URL_SEGMENTS, 3);
      const outcome = (s: string) => patterns.findIndex((p) => p.re.test(s));
      if (new Set(segs.map(outcome)).size < 2) return undefined;
      return { patterns, segs };
    },
    render: ({ patterns, segs }) => {
      const results = segs.map((s) => {
        const p = patterns.find((x) => x.re.test(s));
        return { s, p, out: p ? `{'${p.kw}': ${p.value(s)}}` : 'no match' };
      });
      return {
        code: urlProgram(`from django.http import HttpResponse
from django.urls import Resolver404, path, resolve

def item(request, **kwargs):
    return HttpResponse()

urlpatterns = [
${patterns.map((p) => `    path("items/<${p.conv}:${p.kw}>/", item),`).join('\n')}
]

for url in [${segs.map((s) => `"/items/${s}/"`).join(', ')}]:
    try:
        print(resolve(url).kwargs)
    except Resolver404:
        print("no match")`),
        output: results.map((x) => x.out).join('\n'),
        why: `\`${patterns[0]!.conv}\` matches ${patterns[0]!.rule}; \`${patterns[1]!.conv}\` matches ${patterns[1]!.rule}. The first pattern that matches wins: ${list(
          results.map((x) =>
            x.p ? `\`${x.s}\` goes to \`${x.p.conv}\`: \`${x.out}\`` : `\`${x.s}\` matches neither`,
          ),
        )}.`,
      };
    },
  }),
  ...tagged(
    'c',
    generatedOutputs({
      family: 'dj-url-converters',
      difficulty: 4,
      language: 'python',
      hints: [
        'A custom converter’s `regex` decides what matches; `to_python` and `to_url` convert both ways.',
        '`reverse()` checks the `to_url` result against the regex too.',
      ],
      count: 6,
      exclude: ["{'pk': 42}\nint"],
      params: (r) => {
        const width = r.int(3, 5);
        const fits = r.int(1, 10 ** (width - 1) - 1);
        const exact = r.int(10 ** (width - 1), 10 ** width - 1);
        const short = r.int(1, 10 ** (width - 2));
        const queries = r.sample(
          [
            { kind: 'link' as const, n: fits },
            { kind: 'link' as const, n: r.int(10 ** width, 10 ** width * 5) },
            { kind: 'show' as const, n: exact },
            { kind: 'show' as const, n: short },
          ],
          3,
        );
        return {
          width,
          prefix: r.pick(['orders', 'tickets', 'invoices']),
          cls: r.pick(['Code', 'Number', 'Fixed']),
          queries,
        };
      },
      render: ({ width, prefix, cls, queries }) => {
        const pad = (n: number) => String(n).padStart(width, '0');
        const lines: string[] = [];
        const notes: string[] = [];
        for (const qy of queries) {
          if (qy.kind === 'link') {
            const text = pad(qy.n);
            const ok = text.length === width;
            lines.push(ok ? `/${prefix}/${text}/` : 'NoReverseMatch');
            notes.push(
              ok
                ? `\`link(${qy.n})\` pads to \`${text}\``
                : `\`link(${qy.n})\` gives \`${text}\`, ${text.length} digits, which the regex rejects, so \`reverse()\` raises \`NoReverseMatch\``,
            );
          } else {
            const text = String(qy.n);
            const ok = text.length === width;
            lines.push(ok ? `{'number': ${qy.n}}` : 'no match');
            notes.push(
              ok
                ? `\`/${prefix}/${text}/\` has ${width} digits and \`to_python\` returns the int ${qy.n}`
                : `\`/${prefix}/${text}/\` has only ${text.length} digit${text.length === 1 ? '' : 's'}, so no pattern matches`,
            );
          }
        }
        const calls = queries.map((qy) =>
          qy.kind === 'link' ? `link(${qy.n})` : `show("/${prefix}/${qy.n}/")`,
        );
        return {
          code: urlProgram(`from django.http import HttpResponse
from django.urls import NoReverseMatch, Resolver404, path, register_converter, resolve, reverse

class ${cls}:
    regex = "[0-9]{${width}}"

    def to_python(self, value):
        return int(value)

    def to_url(self, value):
        return f"{value:0${width}d}"

register_converter(${cls}, "fixed")

def detail(request, number):
    return HttpResponse()

urlpatterns = [path("${prefix}/<fixed:number>/", detail, name="detail")]

def show(url):
    try:
        print(resolve(url).kwargs)
    except Resolver404:
        print("no match")

def link(n):
    try:
        print(reverse("detail", args=[n]))
    except NoReverseMatch:
        print("NoReverseMatch")

${calls.join('\n')}`),
          output: lines.join('\n'),
          why: `The converter accepts exactly ${width} digits. ${sentence(notes.join('; '))}.`,
        };
      },
    }),
  ),

  // ---------------------------------------------------------------- include and namespaces
  ...generatedOutputs({
    family: 'dj-url-include',
    difficulty: 3,
    language: 'python',
    hints: [
      'An included app’s URLs start with the prefix it was included under.',
      '`view_name` is `namespace:name`; `route` is the full pattern, prefix included.',
    ],
    count: 7,
    exclude: ["blog:detail\nblog/<int:pk>/\n{'pk': 3}", '/store/\n/news/'],
    params: (r) => {
      const [ns1, ns2] = r.sample(NAMESPACES, 2) as [string, string];
      const [p1, p2] = r.sample(PREFIXES, 2) as [string, string];
      const apps = [
        { ns: ns1, prefix: p1 },
        { ns: ns2, prefix: p2 },
      ];
      const queries = [0, 1, 2].map(() => ({
        kind: r.pick(['reverse', 'view_name', 'route'] as const),
        app: r.pick(apps),
        route: r.pick(APP_ROUTES),
        pk: r.int(2, 40),
      }));
      if (new Set(queries.map((x) => x.kind)).size < 2) return undefined;
      return { apps, queries };
    },
    render: ({ apps, queries }) => {
      const lines: string[] = [];
      const code: string[] = [];
      for (const x of queries) {
        const url = `/${x.app.prefix}${x.route.suffix(x.pk)}`;
        if (x.kind === 'reverse') {
          code.push(
            x.route.name === 'index'
              ? `print(reverse("${x.app.ns}:index"))`
              : `print(reverse("${x.app.ns}:${x.route.name}", args=[${x.pk}]))`,
          );
          lines.push(url);
        } else if (x.kind === 'view_name') {
          code.push(`print(resolve("${url}").view_name)`);
          lines.push(`${x.app.ns}:${x.route.name}`);
        } else {
          code.push(`print(resolve("${url}").route)`);
          lines.push(`${x.app.prefix}${x.route.route}`);
        }
      }
      return {
        code: urlProgram(`from django.http import HttpResponse
from django.urls import include, path, resolve, reverse

def page(request, pk=None):
    return HttpResponse()

def app(namespace):
    patterns = [
        path("", page, name="index"),
        path("<int:pk>/", page, name="detail"),
        path("<int:pk>/edit/", page, name="edit"),
    ]
    return (patterns, namespace)

urlpatterns = [
${apps.map((a) => `    path("${a.prefix}", include(app("${a.ns}"))),`).join('\n')}
]

${code.join('\n')}`),
        output: lines.join('\n'),
        why: `Both apps use the same route names; the namespace picks the app and the \`include()\` prefix (${apps.map((a) => `\`${a.ns}\` under \`${a.prefix}\``).join(', ')}) starts every URL. \`reverse()\` returns prefix plus route, \`view_name\` is \`namespace:name\`, and \`route\` is the full matched pattern with the prefix.`,
      };
    },
  }),

  // ---------------------------------------------------------------- extra options
  ...generatedOutputs({
    family: 'dj-url-extra-kwargs',
    difficulty: 3,
    language: 'python',
    hints: [
      'Extra options are passed to the view as keyword arguments.',
      'On a name conflict, the extra option beats the captured value.',
    ],
    count: 7,
    exclude: ['list page 3\nprint page 3\nlist page 1', 'news index | blog #7'],
    params: (r) => {
      const kinds = r.sample(['plain', 'template', 'page', 'both'] as const, 3);
      if (!kinds.includes('page') && !kinds.includes('both')) return undefined;
      const prefixes = r.sample(LISTING_PREFIXES, 3);
      return {
        rows: kinds.map((kind, i) => ({
          kind,
          prefix: prefixes[i]!,
          template: r.pick(LISTING_TEMPLATES),
          fixed: r.int(1, 2),
          page: r.int(3, 9),
        })),
      };
    },
    render: ({ rows }) => {
      const extra = (x: (typeof rows)[number]) =>
        x.kind === 'plain'
          ? ''
          : x.kind === 'template'
            ? `, {"template": "${x.template}"}`
            : x.kind === 'page'
              ? `, {"page": ${x.fixed}}`
              : `, {"template": "${x.template}", "page": ${x.fixed}}`;
      const result = (x: (typeof rows)[number]) => {
        const template = x.kind === 'template' || x.kind === 'both' ? x.template : 'list';
        const page = x.kind === 'page' || x.kind === 'both' ? x.fixed : x.page;
        return `${template} page ${page}`;
      };
      return {
        code: urlProgram(`from django.http import HttpResponse
from django.test import Client
from django.urls import path

def listing(request, page, template="list"):
    return HttpResponse(f"{template} page {page}")

urlpatterns = [
${rows.map((x) => `    path("${x.prefix}/<int:page>/", listing${extra(x)}),`).join('\n')}
]

c = Client()
for url in [${rows.map((x) => `"/${x.prefix}/${x.page}/"`).join(', ')}]:
    print(c.get(url).content.decode())`),
        output: rows.map(result).join('\n'),
        why: `The extra options dictionary is merged with the captured arguments and wins on conflicts: ${rows
          .map((x) =>
            x.kind === 'plain'
              ? `\`/${x.prefix}/${x.page}/\` has no options, so it gets the default template and the captured page`
              : x.kind === 'template'
                ? `\`/${x.prefix}/${x.page}/\` adds \`template\` and keeps the captured page`
                : `\`/${x.prefix}/${x.page}/\` ${x.kind === 'both' ? 'adds `template` and ' : ''}overrides the captured page with ${x.fixed}`,
          )
          .join('; ')}.`,
      };
    },
  }),
];

// ================================================================ views

const QUERY_KEYS = ['tag', 'color', 'size'] as const;
const QUERY_VALUES = ['a', 'b', 'c', 'red', 'blue', 'xl', 'new'] as const;

interface ResponseKind {
  readonly code: string;
  readonly imports: readonly string[];
  readonly status: number;
  readonly note: string;
}

const RESPONSES: readonly ResponseKind[] = [
  {
    code: 'return HttpResponse(status=204)',
    imports: ['HttpResponse'],
    status: 204,
    note: '`status=204` overrides the default 200',
  },
  {
    code: 'return JsonResponse({"id": 1}, status=201)',
    imports: ['JsonResponse'],
    status: 201,
    note: '`JsonResponse(..., status=201)` is 201',
  },
  {
    code: 'return HttpResponseRedirect("/home/")',
    imports: ['HttpResponseRedirect'],
    status: 302,
    note: '`HttpResponseRedirect` is a temporary 302',
  },
  {
    code: 'return HttpResponsePermanentRedirect("/home/")',
    imports: ['HttpResponsePermanentRedirect'],
    status: 301,
    note: '`HttpResponsePermanentRedirect` is 301',
  },
  {
    code: 'return HttpResponseNotModified()',
    imports: ['HttpResponseNotModified'],
    status: 304,
    note: '`HttpResponseNotModified` is 304',
  },
  {
    code: 'return HttpResponseBadRequest("bad")',
    imports: ['HttpResponseBadRequest'],
    status: 400,
    note: '`HttpResponseBadRequest` is 400',
  },
  {
    code: 'return HttpResponseForbidden("no")',
    imports: ['HttpResponseForbidden'],
    status: 403,
    note: '`HttpResponseForbidden` is 403',
  },
  {
    code: 'return HttpResponseNotAllowed(["GET"])',
    imports: ['HttpResponseNotAllowed'],
    status: 405,
    note: '`HttpResponseNotAllowed` is 405',
  },
  {
    code: 'return HttpResponseGone("gone")',
    imports: ['HttpResponseGone'],
    status: 410,
    note: '`HttpResponseGone` is 410',
  },
  {
    code: 'raise Http404("missing")',
    imports: ['Http404'],
    status: 404,
    note: 'a raised `Http404` becomes a 404 response',
  },
  {
    code: 'raise PermissionDenied',
    imports: ['PermissionDenied'],
    status: 403,
    note: 'a raised `PermissionDenied` becomes a 403 response',
  },
  {
    code: 'raise ValueError("bug")',
    imports: [],
    status: 500,
    note: 'any other exception becomes a 500 response',
  },
];

const PEOPLE = ['Ada', 'Bo', 'Kim', 'Lin', 'Sam'] as const;
const GREETINGS = ['Hola', 'Hi', 'Bonjour', 'Ciao', 'Hallo'] as const;

const REDIRECT_TARGETS = [
  { prefix: 'teams', param: 'team', name: 'dashboard' },
  { prefix: 'boards', param: 'board', name: 'board' },
  { prefix: 'projects', param: 'slug', name: 'project' },
] as const;
const REDIRECT_VALUES = ['core', 'ops', 'web', 'data', 'mobile'] as const;

export const viewsGenerated: readonly QuestionSource[] = [
  // ---------------------------------------------------------------- QueryDict
  ...generatedOutputs({
    family: 'dj-view-request-data',
    difficulty: 3,
    language: 'python',
    hints: [
      'For a repeated key, `get()` returns the last value and `getlist()` all of them.',
      'Query string values are always strings.',
    ],
    count: 7,
    exclude: ["{'get': 'b', 'list': ['a', 'b']}"],
    params: (r) => {
      const key = r.pick(QUERY_KEYS);
      const values = r.sample(QUERY_VALUES, r.int(2, 3));
      const other = r.pick(['page', 'limit']);
      const pairs = r.sample(
        [...values.map((v) => [key, v] as const), [other, String(r.int(1, 30))] as const],
        values.length + 1,
      );
      // getlist keeps the order of the query string: keep the repeated values in their order.
      let i = 0;
      const ordered = pairs.map(([k, v]) => (k === key ? ([k, values[i++]!] as const) : [k, v]));
      return { key, other, pairs: ordered, sortKey: r.chance(0.5) };
    },
    render: ({ key, other, pairs, sortKey }) => {
      const values = pairs.filter(([k]) => k === key).map(([, v]) => v);
      const last = values[values.length - 1]!;
      const keys = [...new Set(pairs.map(([k]) => k))];
      const lastOf = (k: string) => pairs.filter(([kk]) => kk === k).at(-1)![1];
      const dict = `{${keys.map((k) => `'${k}': ${q(lastOf(k))}`).join(', ')}}`;
      const missing = sortKey ? 'sort' : 'q';
      return {
        code: urlProgram(`from django.http import JsonResponse
from django.test import Client
from django.urls import path

def filters(request):
    return JsonResponse({
        "get": request.GET.get("${key}"),
        "list": request.GET.getlist("${key}"),
        "dict": request.GET.dict(),
        "missing": request.GET.getlist("${missing}"),
    })

urlpatterns = [path("f/", filters)]

print(Client().get("/f/?${pairs.map(([k, v]) => `${k}=${v}`).join('&')}").json())`),
        output: `{'get': ${q(last)}, 'list': ${pyList(values)}, 'dict': ${dict}, 'missing': []}`,
        why: `\`${key}\` appears ${values.length} times: \`get()\` returns the last value, ${q(last)}, and \`getlist()\` all of them in query order. \`dict()\` also keeps only the last value per key, and \`${other}\` stays the string ${q(lastOf(other))}: query values are never converted. \`getlist()\` of a missing key is an empty list.`,
      };
    },
  }),

  // ---------------------------------------------------------------- status codes
  ...generatedOutputs({
    family: 'dj-view-basics',
    difficulty: 2,
    language: 'python',
    hints: [
      'Each `HttpResponse` subclass has its own status; raised exceptions map to statuses too.',
    ],
    count: 7,
    exclude: ['200 404', '200 Hello, Ada'],
    params: (r) => {
      const picks = r.sample(RESPONSES, 3);
      if (new Set(picks.map((p) => p.status)).size < 3) return undefined;
      return { picks };
    },
    render: ({ picks }) => {
      const names = ['one', 'two', 'three'];
      const http = [...new Set(picks.flatMap((p) => p.imports))]
        .filter((i) => i !== 'PermissionDenied')
        .sort();
      const imports = [
        ...(picks.some((p) => p.imports.includes('PermissionDenied'))
          ? ['from django.core.exceptions import PermissionDenied']
          : []),
        ...(http.length ? [`from django.http import ${http.join(', ')}`] : []),
        'from django.test import Client',
        'from django.urls import path',
      ];
      return {
        code: urlProgram(`${imports.join('\n')}

${picks.map((p, i) => `def ${names[i]}(request):\n    ${p.code}`).join('\n\n')}

urlpatterns = [${names.map((n) => `path("${n}/", ${n})`).join(', ')}]

c = Client(raise_request_exception=False)
print(*[c.get(f"/{name}/").status_code for name in ${pyList(names)}])`),
        output: picks.map((p) => p.status).join(' '),
        why: `${sentence(list(picks.map((p) => p.note)))}.${
          picks.some((p) => p.status === 500)
            ? ' (`raise_request_exception=False` makes the test client return the 500 response instead of re-raising the error.)'
            : ''
        }`,
      };
    },
  }),

  // ---------------------------------------------------------------- class-based views
  ...generatedOutputs({
    family: 'dj-view-class-based',
    difficulty: 3,
    language: 'python',
    hints: [
      '`as_view(attr=value)` sets a class attribute for that route only.',
      '`View` dispatches on the HTTP method; a missing handler means 405.',
    ],
    count: 8,
    exclude: ['Hello, Ada\nHola, Ada', "TypeError\n{'format': 'csv'}", '3 users'],
    params: (r) => {
      const requests = r.sample(
        [
          { method: 'get', route: 'en' },
          { method: 'get', route: 'es' },
          { method: 'post', route: 'en' },
          { method: 'post', route: 'es' },
          { method: 'head', route: 'es' },
        ] as const,
        3,
      );
      if (requests.every((x) => x.method === 'get')) return undefined;
      return {
        base: r.pick(['Hello', 'Welcome', 'Hey']),
        over: r.pick(GREETINGS),
        post: r.chance(0.5),
        requests: requests.map((x) => ({ ...x, who: r.pick(PEOPLE) })),
      };
    },
    render: ({ base, over, post, requests }) => {
      const result = (x: (typeof requests)[number]) => {
        const greeting = x.route === 'es' ? over : base;
        if (x.method === 'get') return `200 ${greeting}, ${x.who}`;
        if (x.method === 'head') return '200 (empty)';
        return post ? `201 saved ${x.who}` : '405 (empty)';
      };
      const notes = new Set<string>();
      for (const x of requests) {
        if (x.method === 'get')
          notes.add(
            x.route === 'es'
              ? `the \`es\` route was built with \`as_view(greeting="${over}")\`, so its instances use "${over}"`
              : `the \`en\` route keeps the class attribute "${base}"`,
          );
        if (x.method === 'post')
          notes.add(
            post
              ? '`POST` goes to `post()`, which returns 201'
              : 'the class has no `post()`, so `POST` gets 405 Method Not Allowed with an empty body',
          );
        if (x.method === 'head')
          notes.add(
            '`HEAD` falls back to `get()` (a `View` without `head()` uses `get` for it), and a HEAD response has no body',
          );
      }
      const call = (x: (typeof requests)[number]) => `c.${x.method}("/${x.route}/${x.who}/")`;
      return {
        code: urlProgram(`from django.http import HttpResponse
from django.test import Client
from django.urls import path
from django.views import View

class Greet(View):
    greeting = "${base}"

    def get(self, request, name):
        return HttpResponse(f"{self.greeting}, {name}")${
          post
            ? `

    def post(self, request, name):
        return HttpResponse(f"saved {name}", status=201)`
            : ''
        }

urlpatterns = [
    path("en/<str:name>/", Greet.as_view()),
    path("es/<str:name>/", Greet.as_view(greeting="${over}")),
]

c = Client()
for r in [${requests.map(call).join(', ')}]:
    print(r.status_code, r.content.decode() or "(empty)")`),
        output: requests.map(result).join('\n'),
        why: `${sentence([...notes].join('; '))}.`,
      };
    },
  }),

  // ---------------------------------------------------------------- redirect()
  ...generatedOutputs({
    family: 'dj-view-shortcuts',
    difficulty: 3,
    language: 'python',
    hints: [
      '`redirect()` reverses a route name, or uses a string with a slash as the URL.',
      'It is a 302 unless `permanent=True`; `follow=True` makes the client follow it.',
    ],
    count: 7,
    exclude: ['302 /teams/core/\n301 /new-home/', '200 404'],
    params: (r) => {
      const [v1, v2] = r.sample(REDIRECT_VALUES, 2) as [string, string];
      return {
        target: r.pick(REDIRECT_TARGETS),
        v1,
        v2,
        perm1: r.chance(0.4),
        perm2: r.chance(0.5),
        followFirst: r.chance(0.5),
      };
    },
    render: ({ target, v1, v2, perm1, perm2, followFirst }) => {
      const status = (p: boolean) => (p ? 301 : 302);
      const urlFor = (v: string) => `/${target.prefix}/${v}/`;
      const line = (path: string, v: string, perm: boolean, follow: boolean) =>
        follow
          ? {
              code: `r = c.get("${path}", follow=True)\nprint(r.status_code, r.redirect_chain, r.content.decode())`,
              out: `200 [('${urlFor(v)}', ${status(perm)})] ${target.param} ${v}`,
            }
          : {
              code: `r = c.get("${path}")\nprint(r.status_code, r["Location"])`,
              out: `${status(perm)} ${urlFor(v)}`,
            };
      const a = line('/old/', v1, perm1, followFirst);
      const b = line('/moved/', v2, perm2, !followFirst);
      const perm = (p: boolean) => (p ? ', permanent=True' : '');
      return {
        code: urlProgram(`from django.http import HttpResponse
from django.shortcuts import redirect
from django.test import Client
from django.urls import path

def ${target.name}(request, ${target.param}):
    return HttpResponse(f"${target.param} {${target.param}}")

def old(request):
    return redirect("${target.name}", ${target.param}="${v1}"${perm(perm1)})

def moved(request):
    return redirect("${urlFor(v2)}"${perm(perm2)})

urlpatterns = [
    path("${target.prefix}/<str:${target.param}>/", ${target.name}, name="${target.name}"),
    path("old/", old),
    path("moved/", moved),
]

c = Client()
${a.code}
${b.code}`),
        output: `${a.out}\n${b.out}`,
        why: `\`old\` reverses the route name \`${target.name}\` to \`${urlFor(v1)}\` and \`moved\` uses its string as the URL (it contains a slash). A redirect is a temporary 302 unless \`permanent=True\` makes it a 301: \`old\` is ${status(perm1)} and \`moved\` is ${status(perm2)}. Without \`follow\` the client returns the redirect itself, with its \`Location\` header; with \`follow=True\` it requests the target and \`redirect_chain\` lists each hop as \`(url, status)\`, while the final status is 200.`,
      };
    },
  }),
];

// ================================================================ templates

const TASKS = ['plan', 'build', 'test', 'ship', 'review', 'deploy'] as const;
const COUNTERS = {
  counter: (i: number) => i + 1,
  counter0: (i: number) => i,
  revcounter: (i: number, n: number) => n - i,
  revcounter0: (i: number, n: number) => n - i - 1,
} as const;
const COUNTER_NOTES = {
  counter: 'starts at 1',
  counter0: 'starts at 0',
  revcounter: 'counts down to 1',
  revcounter0: 'counts down to 0',
} as const;

interface Piece {
  /** Template text for this piece. */
  readonly expr: string;
  /** Context entries, `"name": literal`. */
  readonly context: string;
  /** Class definitions the piece needs. */
  readonly defs?: string;
  readonly out: string;
  readonly note: string;
  /** Exercises a trap (a falsy value, a failed lookup, a refused call). */
  readonly trap: boolean;
}

type PieceMaker = (r: Rng) => Piece;

const WORDS = ['ada', 'grace', 'linus', 'ken', 'alan', 'joan'] as const;
const CITIES = ['new york', 'san jose', 'el paso', 'rio de janeiro', 'santa fe'] as const;

const FILTER_PIECES: readonly PieceMaker[] = [
  (r) => {
    const v = r.pick([
      { py: '""', out: 'guest', falsy: true },
      { py: '0', out: 'guest', falsy: true },
      { py: 'None', out: 'guest', falsy: true },
      { py: '"Kim"', out: 'Kim', falsy: false },
    ]);
    return {
      expr: '{{ nickname|default:"guest" }}',
      context: `"nickname": ${v.py}`,
      out: v.out,
      note: v.falsy
        ? `\`default\` replaces any falsy value, and \`${v.py}\` is falsy, so \`guest\``
        : '`default` keeps the truthy `"Kim"`',
      trap: v.falsy,
    };
  },
  (r) => {
    const v = r.pick([
      { py: 'None', out: '-' },
      { py: '""', out: '' },
      { py: '"J"', out: 'J' },
    ]);
    return {
      expr: '{{ middle|default_if_none:"-" }}',
      context: `"middle": ${v.py}`,
      out: v.out,
      note:
        v.py === 'None'
          ? '`default_if_none` replaces `None` with `-`'
          : v.py === '""'
            ? '`default_if_none` replaces only `None`, so the empty string stays empty'
            : '`default_if_none` keeps `"J"`',
      trap: v.py === '""',
    };
  },
  (r) => {
    const tags = r.sample(WORDS, r.int(1, 4));
    return {
      expr: '{{ tags|length }}',
      context: `"tags": ${pyList(tags)}`,
      out: String(tags.length),
      note: `\`length\` counts the ${tags.length} item${tags.length === 1 ? '' : 's'}`,
      trap: false,
    };
  },
  (r) => {
    const n = r.int(2, 9);
    const k = r.int(1, 9);
    const asText = r.chance(0.6);
    return {
      expr: `{{ qty|add:${k} }}`,
      context: `"qty": ${asText ? `"${n}"` : n}`,
      out: String(n + k),
      note: asText
        ? `\`add\` converts the string \`"${n}"\` to an integer first, so ${n} + ${k} = ${n + k}`
        : `\`add\` gives ${n} + ${k} = ${n + k}`,
      trap: asText,
    };
  },
  (r) => {
    const n = r.int(0, 3);
    return {
      expr: '{{ n }} file{{ n|pluralize }}',
      context: `"n": ${n}`,
      out: `${n} file${n === 1 ? '' : 's'}`,
      note: `\`pluralize\` adds "s" for every count except 1${n === 0 ? ', including 0' : ''}`,
      trap: n === 0,
    };
  },
  (r) => {
    const names = r.sample(WORDS, r.int(3, 4));
    const k = r.int(1, 3);
    return {
      expr: `{{ names|slice:":${k}"|join:"+" }}`,
      context: `"names": ${pyList(names)}`,
      out: names.slice(0, k).join('+'),
      note: `\`slice:":${k}"\` keeps the first ${k} and \`join\` glues them with \`+\``,
      trap: false,
    };
  },
  (r) => {
    const steps = r.sample(TASKS, r.int(2, 4));
    const first = r.chance(0.5);
    return {
      expr: `{{ steps|${first ? 'first' : 'last'} }}`,
      context: `"steps": ${pyList(steps)}`,
      out: first ? steps[0]! : steps[steps.length - 1]!,
      note: `\`${first ? 'first' : 'last'}\` picks one item`,
      trap: false,
    };
  },
  (r) => {
    const city = r.pick(CITIES);
    const f = r.pick(['title', 'capfirst', 'upper'] as const);
    const out =
      f === 'upper'
        ? city.toUpperCase()
        : f === 'capfirst'
          ? city.charAt(0).toUpperCase() + city.slice(1)
          : city.replace(/\b[a-z]/g, (c) => c.toUpperCase());
    return {
      expr: `{{ city|${f} }}`,
      context: `"city": "${city}"`,
      out,
      note:
        f === 'capfirst'
          ? '`capfirst` capitalizes only the first character'
          : f === 'title'
            ? '`title` capitalizes every word'
            : '`upper` upper-cases everything',
      trap: f === 'capfirst',
    };
  },
  (r) => {
    const code = `${r.pick(['ab', 'xy', 'qa'])}-${r.int(10, 99)}-${r.pick(['cd', 'z', 'ok'])}`;
    return {
      expr: '{{ code|cut:"-" }}',
      context: `"code": "${code}"`,
      out: code.replace(/-/g, ''),
      note: '`cut` removes every `-`',
      trap: false,
    };
  },
  (r) => {
    const total = r.int(6, 30);
    const d = r.int(2, 5);
    return {
      expr: `{{ total|divisibleby:${d} }}`,
      context: `"total": ${total}`,
      out: pyBool(total % d === 0),
      note: `${total} is ${total % d === 0 ? '' : 'not '}divisible by ${d}`,
      trap: false,
    };
  },
  (r) => {
    const active = r.chance(0.5);
    return {
      expr: '{{ active|yesno:"on,off" }}',
      context: `"active": ${pyBool(active)}`,
      out: active ? 'on' : 'off',
      note: `\`yesno\` maps \`${pyBool(active)}\` to \`${active ? 'on' : 'off'}\``,
      trap: false,
    };
  },
];

const LOOKUP_PIECES: readonly PieceMaker[] = [
  (r) => {
    const name = r.pick(['Ada', 'Grace', 'Linus']);
    return {
      expr: '{{ user.name }}',
      context: `"user": {"name": "${name}"}`,
      out: name,
      note: '`user.name` is a dictionary key lookup',
      trap: false,
    };
  },
  (r) => {
    const name = r.pick(['Ada', 'Grace', 'Linus']);
    return {
      expr: '{{ profile.email }}',
      context: `"profile": {"name": "${name}"}`,
      out: '',
      note: '`profile` has no `email` key, so the lookup renders an empty string',
      trap: true,
    };
  },
  (r) => {
    const tags = r.sample(WORDS, r.int(2, 3));
    const i = r.int(0, 3);
    return {
      expr: `{{ tags.${i} }}`,
      context: `"tags": ${pyList(tags)}`,
      out: tags[i] ?? '',
      note:
        i < tags.length
          ? `\`tags.${i}\` is the list index ${i}`
          : `\`tags.${i}\` is past the end of the ${tags.length}-item list, so it renders an empty string`,
      trap: i >= tags.length,
    };
  },
  (r) => {
    const n = r.int(2, 99);
    return {
      expr: '{{ stats.count }}',
      defs: `class Stats:\n    count = ${n}`,
      context: '"stats": Stats()',
      out: String(n),
      note: '`stats.count` is an attribute',
      trap: false,
    };
  },
  (r) => {
    const n = r.int(10, 99);
    return {
      expr: '{{ cart.total }}',
      defs: `class Cart:\n    def total(self):\n        return ${n}`,
      context: '"cart": Cart()',
      out: String(n),
      note: '`cart.total` finds a method and calls it without arguments',
      trap: false,
    };
  },
  (r) => {
    const n = r.int(2, 9);
    return {
      expr: '{{ data.items }}',
      context: `"data": {"items": ${n}}`,
      out: String(n),
      note: '`data.items` tries the dictionary key first, so it is the value under `"items"`, not the `dict.items` method',
      trap: true,
    };
  },
  (r) => {
    const word = r.pick(WORDS);
    const m = r.pick(['upper', 'title', 'capitalize'] as const);
    return {
      expr: `{{ name.${m} }}`,
      context: `"name": "${word}"`,
      out: m === 'upper' ? word.toUpperCase() : word.charAt(0).toUpperCase() + word.slice(1),
      note: `\`name.${m}\` calls \`str.${m}()\``,
      trap: false,
    };
  },
  (r) => {
    const tags = r.sample(WORDS, 3);
    return {
      expr: '{{ labels.count }}',
      context: `"labels": ${pyList(tags)}`,
      out: '',
      note: '`labels.count` is the `list.count` method, which needs an argument, so the template cannot call it and renders an empty string',
      trap: true,
    };
  },
];

const CALL_PIECES: readonly PieceMaker[] = [
  (r) => {
    const n = r.int(50, 200);
    return {
      expr: '{{ order.discounted }}',
      defs: `class Order:\n    def discounted(self, percent):\n        return ${n} - percent`,
      context: '"order": Order()',
      out: '',
      note: '`discounted` needs an argument, so the lookup fails silently and renders an empty string',
      trap: true,
    };
  },
  (r) => {
    const verb = r.pick(['archive', 'delete', 'reset']);
    return {
      expr: `{{ account.${verb} }}`,
      defs: `class Account:\n    def ${verb}(self):\n        print("${verb}d!")\n        return "done"\n    ${verb}.alters_data = True`,
      context: '"account": Account()',
      out: '',
      note: `\`${verb}\` is marked \`alters_data\`, so the template refuses to call it: nothing is printed and it renders an empty string`,
      trap: true,
    };
  },
  (r) => {
    const n = r.int(10, 99);
    return {
      expr: '{{ invoice.total }}',
      defs: `class Invoice:\n    def total(self):\n        return ${n}`,
      context: '"invoice": Invoice()',
      out: String(n),
      note: `\`invoice.total\` takes no arguments, so the template calls it and renders ${n}`,
      trap: false,
    };
  },
  (r) => {
    const cls = 'class value';
    const inst = r.pick(['built', 'fresh', 'created', 'new']);
    return {
      expr: '{{ Factory.name }}',
      defs: `class Factory:\n    name = "${cls}"\n\n    def __init__(self):\n        self.name = "${inst}"`,
      context: '"Factory": Factory',
      out: inst,
      note: `a class is callable, so the template calls \`Factory()\` and reads \`name\` on the new instance: \`${inst}\``,
      trap: true,
    };
  },
  (r) => {
    const v = r.pick(['open', 'closed', 'draft', 'paid']);
    return {
      expr: '{{ Status.CURRENT }}',
      defs: `class Status:\n    CURRENT = "${v}"\n    do_not_call_in_templates = True`,
      context: '"Status": Status',
      out: v,
      note: '`do_not_call_in_templates = True` stops the template from calling the class, so `CURRENT` is read from the class itself',
      trap: true,
    };
  },
];

/** A template made of bracketed pieces, rendered with one context. */
function piecesProgram(pieces: readonly Piece[]): { code: string; output: string; why: string } {
  const defs = pieces.flatMap((p) => (p.defs ? [p.defs] : []));
  return {
    code: djangoProgram(`from django.template import Context, Engine
${defs.length ? `\n${defs.join('\n\n')}\n` : ''}
template = Engine().from_string('${pieces.map((p) => `[${p.expr}]`).join(' ')}')
print(template.render(Context({${pieces.map((p) => p.context).join(', ')}})))`),
    output: pieces.map((p) => `[${p.out}]`).join(' '),
    why: `${sentence(pieces.map((p) => p.note).join('; '))}.`,
  };
}

const pickPieces = (r: Rng, pool: readonly PieceMaker[], count: number): Piece[] | undefined => {
  const pieces = r.sample(pool, count).map((make) => make(r));
  return pieces.some((p) => p.trap) ? pieces : undefined;
};

const BLOCK_NAMES = ['title', 'nav', 'body', 'footer'] as const;
const BLOCK_DEFAULTS = ['Site', 'Home', 'Welcome', 'Copyright', 'Menu', 'Intro'] as const;
const BLOCK_TEXTS = ['Docs', 'Blog', 'News', 'Help', 'Shop', 'About'] as const;

type BlockAction =
  { kind: 'keep' } | { kind: 'replace'; text: string } | { kind: 'super'; text: string };

export const templatesGenerated: readonly QuestionSource[] = [
  // ---------------------------------------------------------------- for loops
  ...generatedOutputs({
    family: 'dj-tpl-loops-conditions',
    difficulty: 2,
    language: 'python',
    hints: [
      '`forloop.counter` starts at 1, `counter0` at 0; `revcounter` counts down.',
      '`reversed` changes the iteration order, not how the counters count.',
    ],
    count: 8,
    exclude: ['1.plan, 2.build, 3.ship', 'No orders|none', 'B x'],
    params: (r) => {
      const empty = r.chance(0.12);
      return {
        tasks: empty ? [] : r.sample(TASKS, r.int(3, 4)),
        counter: r.pick(Object.keys(COUNTERS) as (keyof typeof COUNTERS)[]),
        reversed: r.chance(0.4),
        star: r.chance(0.4),
        sep: r.pick([', ', ' / ', ' - ']),
      };
    },
    render: ({ tasks, counter, reversed, star, sep }) => {
      const seq = reversed ? [...tasks].reverse() : tasks;
      const n = seq.length;
      const out =
        n === 0
          ? 'No tasks'
          : seq
              .map((t, i) => `${star && i === 0 ? '*' : ''}${COUNTERS[counter](i, n)}.${t}`)
              .join(sep);
      return {
        code: djangoProgram(`from django.template import Context, Engine

template = Engine().from_string('{% for t in tasks${reversed ? ' reversed' : ''} %}${star ? '{% if forloop.first %}*{% endif %}' : ''}{{ forloop.${counter} }}.{{ t }}{% if not forloop.last %}${sep}{% endif %}{% empty %}No tasks{% endfor %}')
print(template.render(Context({"tasks": ${pyList(tasks)}})))`),
        output: out,
        why:
          n === 0
            ? 'The list is empty, so the loop renders only its `{% empty %}` part.'
            : `${reversed ? '`reversed` walks the list from the end, but the counters still describe the iteration order. ' : ''}\`forloop.${counter}\` ${COUNTER_NOTES[counter]}${star ? ', `forloop.first` marks the first item with `*`' : ''}, and \`forloop.last\` drops the separator after the final item.`,
      };
    },
  }),
  ...tagged(
    'i',
    generatedOutputs({
      family: 'dj-tpl-loops-conditions',
      difficulty: 3,
      language: 'python',
      hints: ['`{% if %}` supports comparisons, `and`, `or`, `not` and `in`, like Python.'],
      count: 7,
      exclude: ['1.plan, 2.build, 3.ship', 'No orders|none', 'B x'],
      params: (r) => {
        const high = r.int(80, 95);
        const low = r.int(55, 75);
        const useOr = r.chance(0.5);
        const students = [0, 1, 2].map(() => ({ score: r.int(40, 99), flag: r.chance(0.5) }));
        // At least one student must reach the elif with the flag deciding it.
        const decided = students.some(
          (s) => s.score < high && (useOr ? s.score < low && s.flag : s.score >= low && s.flag),
        );
        if (!decided) return undefined;
        return {
          high,
          low,
          useOr,
          students,
          tags: r.sample(['new', 'sale', 'hot', 'eco'], r.int(1, 3)),
          probe: r.pick(['new', 'sale']),
          negate: r.chance(0.4),
        };
      },
      render: ({ high, low, useOr, students, tags, probe, negate }) => {
        const flagName = useOr ? 'bonus' : 'late';
        const grade = (s: (typeof students)[number]) =>
          s.score >= high
            ? 'A'
            : (useOr ? s.score >= low || s.flag : s.score >= low && !s.flag)
              ? 'B'
              : 'C';
        const grades = students.map(grade);
        const member = tags.includes(probe) !== negate;
        const cond = useOr ? `s.score >= ${low} or s.bonus` : `s.score >= ${low} and not s.late`;
        const reason = (s: (typeof students)[number], g: string) =>
          s.score >= high
            ? `${s.score} is at least ${high}: A`
            : useOr
              ? s.score >= low
                ? `${s.score} is at least ${low}: B`
                : s.flag
                  ? `${s.score} is below ${low}, but \`bonus\` is true: B`
                  : `${s.score} is below ${low} and no bonus: C`
              : s.score < low
                ? `${s.score} is below ${low}: C`
                : s.flag
                  ? `${s.score} is at least ${low}, but \`late\` is true: ${g}`
                  : `${s.score} is at least ${low} and not late: B`;
        return {
          code: djangoProgram(`from django.template import Context, Engine

template = Engine().from_string('{% for s in students %}{% if s.score >= ${high} %}A{% elif ${cond} %}B{% else %}C{% endif %}{% endfor %} {% if "${probe}" ${negate ? 'not in' : 'in'} tags %}yes{% else %}no{% endif %}')
students = [${students.map((s) => `{"score": ${s.score}, "${flagName}": ${pyBool(s.flag)}}`).join(', ')}]
print(template.render(Context({"students": students, "tags": ${pyList(tags)}})))`),
          output: `${grades.join('')} ${member ? 'yes' : 'no'}`,
          why: `${sentence(students.map((s, i) => reason(s, grades[i]!)).join('; '))}. \`"${probe}"\` is ${tags.includes(probe) ? '' : 'not '}in ${pyList(tags)}, so the \`${negate ? 'not in' : 'in'}\` test is ${member ? 'true' : 'false'}.`,
        };
      },
    }),
  ),

  // ---------------------------------------------------------------- variables and filters
  ...generatedOutputs({
    family: 'dj-tpl-variables',
    difficulty: 3,
    language: 'python',
    hints: [
      'A failed lookup renders as an empty string.',
      'The dot tries a dictionary key, then an attribute, then a list index; callables are called.',
    ],
    count: 7,
    exclude: ['Ada has admin and 3', 'Hello Ada! []', '42 / ADA'],
    params: (r) => pickPieces(r, LOOKUP_PIECES, 3),
    render: piecesProgram,
  }),
  ...tagged(
    'f',
    generatedOutputs({
      family: 'dj-tpl-variables',
      difficulty: 3,
      language: 'python',
      hints: [
        '`default` replaces any falsy value; `default_if_none` only `None`.',
        'Filters run left to right, each on the previous result.',
      ],
      count: 8,
      exclude: ['Ada has admin and 3', 'Hello Ada! []', '42 / ADA'],
      params: (r) => pickPieces(r, FILTER_PIECES, 3),
      render: piecesProgram,
    }),
  ),

  // ---------------------------------------------------------------- calls and alters_data
  ...generatedOutputs({
    family: 'dj-tpl-calls-and-alters-data',
    difficulty: 4,
    language: 'python',
    hints: [
      'The template calls callables without arguments, unless they need arguments or alter data.',
      'Classes are callable too.',
    ],
    count: 7,
    exclude: ['[100] [] []', 'open True instance attribute'],
    params: (r) => pickPieces(r, CALL_PIECES, 3),
    render: piecesProgram,
  }),

  // ---------------------------------------------------------------- inheritance
  ...generatedOutputs({
    family: 'dj-tpl-inheritance',
    difficulty: 3,
    language: 'python',
    hints: [
      'A child template replaces only the blocks it defines; `{{ block.super }}` is the parent’s version.',
      'In an extending template, text outside blocks is ignored.',
    ],
    count: 8,
    exclude: ['[Site] Hi Ada', 'Home > Docs', '<main>Kept</main>'],
    params: (r) => {
      const names = r.sample(BLOCK_NAMES, 3);
      const defaults = r.sample(BLOCK_DEFAULTS, 3);
      const texts = r.sample(BLOCK_TEXTS, 4);
      let t = 0;
      const action = (): BlockAction => {
        const k = r.pick(['keep', 'replace', 'super'] as const);
        return k === 'keep' ? { kind: 'keep' } : { kind: k, text: texts[t++ % texts.length]! };
      };
      const child = names.map(action);
      if (child.every((a) => a.kind === 'keep')) return undefined;
      const grand = r.chance(0.5)
        ? {
            block: r.int(0, 2),
            action: r.chance(0.5)
              ? ({ kind: 'super', text: texts[3]! } as const)
              : ({ kind: 'replace', text: texts[3]! } as const),
          }
        : undefined;
      return { names, defaults, child, grand, stray: r.chance(0.4) };
    },
    render: ({ names, defaults, child, grand, stray }) => {
      const apply = (parent: string, a: BlockAction) =>
        a.kind === 'keep' ? parent : a.kind === 'replace' ? a.text : `${parent}+${a.text}`;
      const blockSrc = (name: string, a: BlockAction) =>
        a.kind === 'keep'
          ? ''
          : `{% block ${name} %}${a.kind === 'super' ? '{{ block.super }}+' : ''}${a.text}{% endblock %}`;
      const childValues = names.map((_, i) => apply(defaults[i]!, child[i]!));
      const finalValues = childValues.map((v, i) =>
        grand && grand.block === i ? apply(v, grand.action) : v,
      );
      const base = names.map((n, i) => `{% block ${n} %}${defaults[i]}{% endblock %}`).join(' | ');
      const childSrc = `{% extends "base.html" %}${stray ? 'Draft ' : ''}${names.map((n, i) => blockSrc(n, child[i]!)).join('')}`;
      const top = grand ? 'special.html' : 'page.html';
      const describe = (a: BlockAction, name: string, parentValue: string, who: string) =>
        a.kind === 'replace'
          ? `${who} replaces \`${name}\` with \`${a.text}\``
          : a.kind === 'super'
            ? `${who} extends \`${name}\`: \`block.super\` is \`${parentValue}\`, giving \`${parentValue}+${a.text}\``
            : '';
      const notes = names
        .map((n, i) => describe(child[i]!, n, defaults[i]!, '`page.html`'))
        .filter(Boolean);
      const kept = names.filter((_, i) => child[i]!.kind === 'keep');
      if (grand)
        notes.push(
          describe(grand.action, names[grand.block]!, childValues[grand.block]!, '`special.html`'),
        );
      return {
        code: djangoProgram(`from django.template import Context, Engine

templates = {
    'base.html': '${base}',
    'page.html': '${childSrc}',${
      grand
        ? `\n    'special.html': '{% extends "page.html" %}${blockSrc(names[grand.block]!, grand.action)}',`
        : ''
    }
}
engine = Engine(loaders=[("django.template.loaders.locmem.Loader", templates)])
print(engine.get_template('${top}').render(Context({})))`),
        output: finalValues.join(' | '),
        why: `${sentence(notes.join('; '))}.${kept.length ? ` ${list(kept.map((k) => `\`${k}\``))} ${kept.length === 1 ? 'keeps' : 'keep'} the base default.` : ''}${stray ? ' The text `Draft` sits outside any block in an extending template, so it is ignored.' : ''}`,
      };
    },
  }),
];

// ================================================================ middleware

const TAG_NAMES = ['A', 'B', 'C', 'D'] as const;

const EXCEPTIONS = {
  ValueError: ['ValueError', 'Exception'],
  KeyError: ['KeyError', 'LookupError', 'Exception'],
  IndexError: ['IndexError', 'LookupError', 'Exception'],
  ZeroDivisionError: ['ZeroDivisionError', 'ArithmeticError', 'Exception'],
  RuntimeError: ['RuntimeError', 'Exception'],
} as const;
type Raised = keyof typeof EXCEPTIONS;
const HANDLERS = [
  { cls: 'Values', handles: 'ValueError', status: 400 },
  { cls: 'Lookups', handles: 'LookupError', status: 404 },
  { cls: 'Keys', handles: 'KeyError', status: 409 },
  { cls: 'Math', handles: 'ArithmeticError', status: 422 },
  { cls: 'Fallback', handles: 'Exception', status: 503 },
] as const;

export const middlewareGenerated: readonly QuestionSource[] = [
  // ---------------------------------------------------------------- onion order, short-circuit
  ...generatedOutputs({
    family: 'dj-mw-onion',
    difficulty: 3,
    language: 'python',
    hints: [
      '`MIDDLEWARE` order decides the order, not the order the classes are defined in.',
      'A middleware that returns without calling `get_response` skips everything inside it.',
    ],
    count: 8,
    exclude: ['outer: request\ninner: request\nview\ninner: response\nouter: response', 'BA'],
    params: (r) => {
      const layers = r.sample(LAYER_NAMES, r.int(1, 2));
      const order = r.sample([...layers, 'Gate'], layers.length + 1);
      const urls = r.sample(['/', '/private/'], 2);
      return { order, urls };
    },
    render: ({ order, urls }) => {
      const lines: string[] = [];
      for (const url of urls) {
        const entered: string[] = [];
        let blocked = false;
        for (const m of order) {
          if (m === 'Gate' && url === '/private/') {
            lines.push('Gate blocks');
            blocked = true;
            break;
          }
          lines.push(`${m} in`);
          entered.push(m);
        }
        if (!blocked) lines.push('view');
        lines.push(...[...entered].reverse().map((m) => `${m} out`), blocked ? '403' : '200');
      }
      const gate = order.indexOf('Gate');
      const outer = order.slice(0, gate);
      const inner = order.slice(gate + 1);
      return {
        code: urlProgram(
          `from django.http import HttpResponse
from django.test import Client
from django.urls import path

${LAYER_CLASS}

class Gate(Layer):
    def __call__(self, request):
        if request.path.startswith("/private/"):
            print("Gate blocks")
            return HttpResponse(status=403)
        return super().__call__(request)

${subclasses(
  order.filter((m) => m !== 'Gate'),
  'Layer',
)}

def home(request):
    print("view")
    return HttpResponse("ok")

urlpatterns = [path("", home), path("private/", home)]

c = Client()
for url in [${urls.map((u) => `"${u}"`).join(', ')}]:
    print(c.get(url).status_code)`,
          order,
        ),
        output: lines.join('\n'),
        why: `The chain follows \`MIDDLEWARE\` (${order.join(', ')}) on the way in and the reverse on the way out. For \`/private/\`, \`Gate\` returns a 403 without calling \`get_response\`, so ${inner.length ? `${list(inner.map((m) => `\`${m}\``))} and the view never run` : 'the view never runs'}${outer.length ? `, while ${list(outer.map((m) => `\`${m}\``))}, outside it, still ${outer.length === 1 ? 'sees' : 'see'} the response on the way out` : ''}.${urls.includes('/') ? ' For `/` every layer passes the request on.' : ''}`,
      };
    },
  }),
  ...tagged(
    'h',
    generatedOutputs({
      family: 'dj-mw-onion',
      difficulty: 4,
      language: 'python',
      hints: [
        'Request code runs in `MIDDLEWARE` order; response code runs in reverse order.',
        'Assigning a header replaces any value set closer to the view.',
      ],
      count: 7,
      exclude: ['outer: request\ninner: request\nview\ninner: response\nouter: response', 'BA'],
      params: (r) => {
        const order = r.sample(TAG_NAMES, r.int(2, 4));
        return {
          order,
          sets: order.filter(() => r.chance(0.3)),
          viewHeader: r.chance(0.5),
        };
      },
      render: ({ order, sets, viewHeader }) => {
        let header = viewHeader ? 'v' : '';
        for (const m of [...order].reverse()) header = sets.includes(m) ? m : header + m;
        const defs = [...order]
          .sort()
          .map(
            (m) =>
              `class ${m}(Tag):\n    name = "${m}"${sets.includes(m) ? '\n    replace = True' : ''}`,
          )
          .join('\n\n');
        const lastSet = order.filter((m) => sets.includes(m))[0];
        return {
          code: urlProgram(
            `from django.http import HttpResponse
from django.test import Client
from django.urls import path

class Tag:
    replace = False

    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        request.trail = getattr(request, "trail", "") + self.name
        response = self.get_response(request)
        if self.replace:
            response["X-Tag"] = self.name
        else:
            response["X-Tag"] = response.get("X-Tag", "") + self.name
        return response

${defs}

def home(request):
    response = HttpResponse(request.trail)${viewHeader ? '\n    response["X-Tag"] = "v"' : ''}
    return response

urlpatterns = [path("", home)]

r = Client().get("/")
print(r.content.decode(), r["X-Tag"])`,
            order,
          ),
          output: `${order.join('')} ${header}`,
          why: `On the way in each middleware appends to \`request.trail\` in \`MIDDLEWARE\` order, so the view sees \`${order.join('')}\`. On the way out the order is reversed (${[...order].reverse().join(', ')})${viewHeader ? ', starting from the view’s `v`' : ''}${
            lastSet
              ? `; \`${lastSet}\` assigns the header instead of appending, which throws away what the inner layers wrote${order.indexOf(lastSet) > 0 ? ', and the outer layers append after it' : ''}`
              : ', each appending its name'
          }, giving \`${header}\`.`,
        };
      },
    }),
  ),

  // ---------------------------------------------------------------- process_view
  ...generatedOutputs({
    family: 'dj-mw-hooks',
    difficulty: 4,
    language: 'python',
    hints: [
      '`process_view` runs after every `__call__` has passed the request on and the URL is resolved.',
      'A `process_view` that returns a response skips the remaining hooks and the view.',
    ],
    count: 7,
    exclude: ["calling order_detail {'pk': 5}\nview", "503 {'error': 'try later'}\n500"],
    params: (r) => {
      const layers = r.sample(LAYER_NAMES, r.int(1, 2));
      const limit = r.int(10, 90);
      return {
        order: r.sample([...layers, 'Guard'], layers.length + 1),
        limit,
        pk: r.chance(0.5) ? r.int(1, limit) : r.int(limit + 1, 120),
      };
    },
    render: ({ order, limit, pk }) => {
      const lines = order.map((m) => `${m} in`);
      const blocked = pk > limit;
      const guard = order.indexOf('Guard');
      for (const m of order) {
        if (m === 'Guard') {
          lines.push(`Guard checks ${pk}`);
          if (blocked) break;
        } else lines.push(`${m} process_view`);
      }
      if (!blocked) lines.push('view');
      lines.push(...[...order].reverse().map((m) => `${m} out`), blocked ? '400' : '200');
      const skipped = order.slice(guard + 1);
      return {
        code: urlProgram(
          `from django.http import HttpResponse
from django.test import Client
from django.urls import path

${LAYER_CLASS}

    def process_view(self, request, view_func, view_args, view_kwargs):
        print(type(self).__name__, "process_view")
        return None

class Guard(Layer):
    def process_view(self, request, view_func, view_args, view_kwargs):
        print("Guard checks", view_kwargs["pk"])
        if view_kwargs["pk"] > ${limit}:
            return HttpResponse("too big", status=400)
        return None

${subclasses(
  order.filter((m) => m !== 'Guard'),
  'Layer',
)}

def order_detail(request, pk):
    print("view")
    return HttpResponse("ok")

urlpatterns = [path("orders/<int:pk>/", order_detail)]

print(Client().get("/orders/${pk}/").status_code)`,
          order,
        ),
        output: lines.join('\n'),
        why: `Every \`__call__\` runs first (${order.join(', ')}), then the URL is resolved and the \`process_view\` hooks run in the same order. ${
          blocked
            ? `${pk} is over ${limit}, so \`Guard\` returns a 400 response: ${skipped.length ? `the hooks after it (${list(skipped.map((m) => `\`${m}\``))}) and the view are skipped` : 'the view is skipped'}`
            : `${pk} is not over ${limit}, so \`Guard\` returns \`None\` and the view runs`
        }. The response then travels back out through every \`__call__\` in reverse order.`,
      };
    },
  }),

  // ---------------------------------------------------------------- process_exception
  ...tagged(
    'x',
    generatedOutputs({
      family: 'dj-mw-hooks',
      difficulty: 4,
      language: 'python',
      hints: [
        '`process_exception` hooks run in reverse `MIDDLEWARE` order, bottom first.',
        'The first hook that returns a response wins; `isinstance` also matches subclasses.',
      ],
      count: 7,
      exclude: ["calling order_detail {'pk': 5}\nview", "503 {'error': 'try later'}\n500"],
      params: (r) => {
        const handlers = r.sample(HANDLERS, r.int(2, 3));
        const raised = r.sample(Object.keys(EXCEPTIONS) as Raised[], 2);
        const rev = [...handlers].reverse();
        const hit = raised.map((e) =>
          rev.findIndex((h) => (EXCEPTIONS[e] as readonly string[]).includes(h.handles)),
        );
        const statuses = hit.map((i) => (i < 0 ? 500 : rev[i]!.status));
        // Keep versions where an exception passes at least one hook and the two answers differ.
        if (hit.every((i) => i === 0) || statuses[0] === statuses[1]) return undefined;
        return { handlers, raised };
      },
      render: ({ handlers, raised }) => {
        const lines: string[] = [];
        const notes: string[] = [];
        const reversed = [...handlers].reverse();
        for (const exc of raised) {
          let status = 500;
          const asked: string[] = [];
          for (const h of reversed) {
            lines.push(`${h.cls} saw ${exc}`);
            asked.push(h.cls);
            if ((EXCEPTIONS[exc] as readonly string[]).includes(h.handles)) {
              status = h.status;
              break;
            }
          }
          lines.push(String(status));
          const winner = reversed.find((h) =>
            (EXCEPTIONS[exc] as readonly string[]).includes(h.handles),
          );
          notes.push(
            winner
              ? `the \`${exc}\` is ${winner.handles === exc ? 'a' : `an instance of`} \`${winner.handles}\`, so \`${winner.cls}\` answers ${winner.status}${asked.length > 1 ? ` after ${list(asked.slice(0, -1).map((a) => `\`${a}\``))} passed` : ''}`
              : `no hook handles \`${exc}\`, so it becomes a 500`,
          );
        }
        const views = ['one', 'two'];
        const msg: Record<Raised, string> = {
          ValueError: 'bad',
          KeyError: 'sku',
          IndexError: 'row',
          ZeroDivisionError: 'rate',
          RuntimeError: 'bug',
        };
        return {
          code: urlProgram(
            `from django.http import HttpResponse
from django.test import Client
from django.urls import path

class Handler:
    handles = ()
    status = 500

    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        return self.get_response(request)

    def process_exception(self, request, exception):
        print(type(self).__name__, "saw", type(exception).__name__)
        if isinstance(exception, self.handles):
            return HttpResponse(status=self.status)
        return None

${[...handlers]
  .sort((a, b) => a.cls.localeCompare(b.cls))
  .map((h) => `class ${h.cls}(Handler):\n    handles = ${h.handles}\n    status = ${h.status}`)
  .join('\n\n')}

${raised.map((e, i) => `def ${views[i]}(request):\n    raise ${e}("${msg[e]}")`).join('\n\n')}

urlpatterns = [path("one/", one), path("two/", two)]

c = Client(raise_request_exception=False)
for url in ["/one/", "/two/"]:
    print(c.get(url).status_code)`,
            handlers.map((h) => h.cls),
          ),
          output: lines.join('\n'),
          why: `\`process_exception\` hooks run bottom-up: ${reversed.map((h) => `\`${h.cls}\``).join(', then ')}, stopping at the first response. ${sentence(notes.join('; '))}.`,
        };
      },
    }),
  ),
];
