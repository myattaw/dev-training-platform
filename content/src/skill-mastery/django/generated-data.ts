import type { QuestionSource } from '@pracstack/content-model';
import { generatedOutputs, type Rng } from '../generated';
import { dbProgram, djangoProgram } from './program';

/**
 * Generated versions of the Django data output questions (see ../generated.ts):
 * models, the ORM, migrations, database performance and operations. Every
 * `render` builds its own data, works out what Django and SQLite return (row
 * order, `None` for aggregates over no rows, query counts, float averages),
 * and explains the answer from the same computation. The build runs every
 * program in the real Python runner (Django 5.2, in-memory SQLite) and fails
 * on any difference.
 */

// ---------------------------------------------------------------- helpers

/** A Python string literal as `repr` prints it (the values here never contain quotes). */
const q = (s: string): string => `'${s}'`;
const pyList = (items: readonly string[]): string => `[${items.join(', ')}]`;
const pyNames = (items: readonly string[]): string => pyList(items.map(q));
/** Python's `repr` of a float that came from an integer computation (no exponents here). */
const pyFloat = (x: number): string => (Number.isInteger(x) ? `${x}.0` : String(x));
const sortStr = (items: readonly string[]): string[] => [...items].sort();
const and = (items: readonly string[]): string =>
  items.length === 0
    ? 'none'
    : items.length === 1
      ? items[0]!
      : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
/** Ids of a second template in the same family must not collide with the first one's. */
const tagged =
  (tag: string) =>
  (questions: QuestionSource[]): QuestionSource[] =>
    questions.map((x) => ({ ...x, id: x.id.replace('-gen-', `-gen-${tag}`) }));
const createTables = (...models: string[]): string =>
  `with connection.schema_editor() as editor:\n${models.map((m) => `    editor.create_model(${m})`).join('\n')}`;

// ---------------------------------------------------------------- the ORM catalog

const CATEGORY_PAIRS = [
  ['Books', 'Games'],
  ['Music', 'Tools'],
  ['Garden', 'Kitchen'],
  ['Sports', 'Toys'],
  ['Office', 'Travel'],
] as const;
const EXTRA_CATEGORIES = ['Archive', 'Outlet', 'Zines', 'Clearance'] as const;

const PRODUCT_NAMES = [
  'Atlas',
  'Bible',
  'Chess',
  'Dice',
  'Easel',
  'Flute',
  'Globe',
  'Harp',
  'Ink',
  'Jigsaw',
  'Kite',
  'Lamp',
  'Novel',
  'Oboe',
  'Puzzle',
  'Quill',
  'Radio',
  'Skates',
  'Tent',
  'Violin',
] as const;

interface Product {
  readonly name: string;
  readonly price: number;
  readonly stock: number;
  /** 0 or 1: which of the two categories. */
  readonly cat: number;
}

interface Catalog {
  readonly cats: readonly [string, string];
  readonly products: readonly Product[];
}

/** Two categories, 4 or 5 products (in name order, so ids follow names), both categories used. */
function makeCatalog(r: Rng, size = r.int(4, 5)): Catalog {
  const pair = r.pick(CATEGORY_PAIRS);
  const names = sortStr(r.sample(PRODUCT_NAMES, size));
  let cats = names.map(() => r.int(0, 1));
  if (cats.every((c) => c === cats[0])) cats = cats.map((c, i) => (i === 0 ? 1 - c : c));
  return {
    cats: [pair[0], pair[1]],
    products: names.map((name, i) => ({
      name,
      price: 5 * r.int(1, 8),
      stock: r.int(0, 12),
      cat: cats[i]!,
    })),
  };
}

const catVar = (name: string): string => name.toLowerCase();

/** The catalog program: imports, models, data, then the question's code. */
function catalogProgram(c: Catalog, code: string, imports = '', extra = ''): string {
  const [a, b] = c.cats;
  return dbProgram(`${imports ? `${imports}\n` : ''}from django.db import connection, models

class Category(models.Model):
    name = models.CharField(max_length=30)

    class Meta:
        app_label = "shop"

class Product(models.Model):
    name = models.CharField(max_length=30)
    price = models.IntegerField()
    stock = models.IntegerField()
    category = models.ForeignKey(Category, on_delete=models.CASCADE, related_name="products")

    class Meta:
        app_label = "shop"

${createTables('Category', 'Product')}

${catVar(a)} = Category.objects.create(name="${a}")
${catVar(b)} = Category.objects.create(name="${b}")${extra}
Product.objects.bulk_create([
${c.products
  .map(
    (p) =>
      `    Product(name="${p.name}", price=${p.price}, stock=${p.stock}, category=${catVar(c.cats[p.cat]!)}),`,
  )
  .join('\n')}
])

${code.trim()}`);
}

const LETTERS = ['a', 'e', 'i', 'o', 'u', 'l', 'r', 's', 't', 'n'] as const;

/** `(name, value)` tuples as Python prints them. */
const tuples = (rows: readonly (readonly [string, number | string])[]): string =>
  pyList(rows.map(([n, v]) => `(${q(n)}, ${typeof v === 'number' ? v : v})`));

export const ormGenerated: readonly QuestionSource[] = [
  // ---------------------------------------------------------------- lookups
  ...generatedOutputs({
    family: 'dj-orm-lookups',
    difficulty: 2,
    language: 'python',
    hints: [
      '`icontains` and `iexact` ignore case; a plain `name="..."` is an exact, case-sensitive match.',
    ],
    count: 6,
    exclude: ['3\n1\n0', "['Chess', 'Dice']\n['Bible', 'Chess']"],
    params: (r) => {
      const c = makeCatalog(r);
      const letter = r.pick(LETTERS);
      const hits = c.products.filter((p) => p.name.toLowerCase().includes(letter));
      if (hits.length < 2 || hits.length === c.products.length) return undefined;
      return { c, letter, target: r.pick(c.products).name };
    },
    render: ({ c, letter, target }) => {
      const hits = c.products
        .filter((p) => p.name.toLowerCase().includes(letter))
        .map((p) => p.name);
      return {
        code: catalogProgram(
          c,
          `print(sorted(Product.objects.filter(name__icontains="${letter.toUpperCase()}").values_list("name", flat=True)))
print(Product.objects.filter(name__iexact="${target.toUpperCase()}").count())
print(Product.objects.filter(name="${target.toLowerCase()}").count())`,
        ),
        output: `${pyNames(hits)}\n1\n0`,
        why: `\`icontains\` ignores case, so the uppercase "${letter.toUpperCase()}" matches every name containing an \`${letter}\`: ${and(hits)}. \`iexact\` finds ${target} whatever the case. A plain \`name="${target.toLowerCase()}"\` is \`name__exact\`, compared with \`=\`, which is case-sensitive on SQLite and PostgreSQL, so it finds nothing.`,
      };
    },
  }),
  ...tagged('r')(
    generatedOutputs({
      family: 'dj-orm-lookups',
      difficulty: 2,
      language: 'python',
      hints: ['`in` matches any listed value; `range` includes both ends.'],
      count: 6,
      exclude: ['3\n1\n0', "['Chess', 'Dice']\n['Bible', 'Chess']"],
      params: (r) => {
        const c = makeCatalog(r);
        const prices = [...new Set(c.products.map((p) => p.price))];
        if (prices.length < 3) return undefined;
        const picked = r.sample(prices, 2);
        const missing = r.pick([45, 50, 60, 99].filter((x) => !prices.includes(x)));
        const wanted = [...picked, missing].sort((x, y) => x - y);
        const lo = r.int(0, 6);
        const hi = lo + r.int(1, 5);
        const inRange = c.products.filter((p) => p.stock >= lo && p.stock <= hi);
        // Keep the inclusive-end trap: some product sits exactly on a boundary.
        if (!inRange.some((p) => p.stock === lo || p.stock === hi)) return undefined;
        return { c, wanted, missing, lo, hi };
      },
      render: ({ c, wanted, missing, lo, hi }) => {
        const inList = c.products.filter((p) => wanted.includes(p.price));
        const inRange = c.products.filter((p) => p.stock >= lo && p.stock <= hi);
        const edges = inRange.filter((p) => p.stock === lo || p.stock === hi);
        return {
          code: catalogProgram(
            c,
            `print(sorted(Product.objects.filter(price__in=[${wanted.join(', ')}]).values_list("name", flat=True)))
print(sorted(Product.objects.filter(stock__range=(${lo}, ${hi})).values_list("name", flat=True)))`,
          ),
          output: `${pyNames(inList.map((p) => p.name))}\n${pyNames(inRange.map((p) => p.name))}`,
          why: `\`price__in\` matches any listed price: ${and(inList.map((p) => `${p.name} (${p.price})`))}; ${missing} matches nothing, which is not an error. \`stock__range=(${lo}, ${hi})\` is \`BETWEEN ${lo} AND ${hi}\`, inclusive at both ends, so ${and(edges.map((p) => `${p.name} (${p.stock})`))} on the boundary ${edges.length === 1 ? 'counts' : 'count'} too.`,
        };
      },
    }),
  ),
  ...tagged('j')(
    generatedOutputs({
      family: 'dj-orm-lookups',
      difficulty: 3,
      language: 'python',
      hints: [
        'Filtering through a reverse relation joins the related table: one row per matching related object.',
      ],
      count: 6,
      exclude: ['3\n1\n0', "['Books']\n['Books', 'Books', 'Games', 'Games']"],
      params: (r) => {
        const c = makeCatalog(r);
        const limit = 5 * r.int(2, 8);
        const matches = c.products.filter((p) => p.price < limit);
        const perCat = [0, 1].map((i) => matches.filter((p) => p.cat === i).length);
        if (!perCat.some((n) => n >= 2)) return undefined;
        return { c, limit };
      },
      render: ({ c, limit }) => {
        const matches = c.products.filter((p) => p.price < limit);
        const order = [0, 1].sort((x, y) => (c.cats[x]! < c.cats[y]! ? -1 : 1));
        const joined = order.flatMap((i) =>
          matches.filter((p) => p.cat === i).map(() => c.cats[i]!),
        );
        const distinct = order
          .filter((i) => matches.some((p) => p.cat === i))
          .map((i) => c.cats[i]!);
        const counts = order
          .map((i) => [c.cats[i]!, matches.filter((p) => p.cat === i).length] as const)
          .filter(([, n]) => n > 0)
          .map(([name, n]) => `${name} ${n} ${n === 1 ? 'time' : 'times'}`);
        return {
          code: catalogProgram(
            c,
            `qs = Category.objects.filter(products__price__lt=${limit}).order_by("name")
print(list(qs.values_list("name", flat=True)))
print(list(qs.distinct().values_list("name", flat=True)))`,
          ),
          output: `${pyNames(joined)}\n${pyNames(distinct)}`,
          why: `\`products__price__lt=${limit}\` joins the product table, so a category appears once per product under ${limit}: ${and(counts)}. \`distinct()\` adds \`SELECT DISTINCT\` and keeps one row per category.`,
        };
      },
    }),
  ),

  // ---------------------------------------------------------------- F expressions
  ...generatedOutputs({
    family: 'dj-orm-f-expressions',
    difficulty: 3,
    language: 'python',
    hints: ['`F("field")` refers to a column’s value inside the database query.'],
    count: 6,
    exclude: ["[('Atlas', 0), ('Bible', 4), ('Chess', 7), ('Dice', 15)]"],
    params: (r) => {
      const c = makeCatalog(r);
      return { c, cat: r.int(0, 1), op: r.pick(['+', '*'] as const), k: r.int(2, 5) };
    },
    render: ({ c, cat, op, k }) => {
      const after = c.products.map(
        (p) =>
          [p.name, p.cat === cat ? (op === '+' ? p.stock + k : p.stock * k) : p.stock] as const,
      );
      const changed = c.products
        .filter((p) => p.cat === cat)
        .map((p) => `${p.name} ${p.stock} → ${op === '+' ? p.stock + k : p.stock * k}`);
      return {
        code: catalogProgram(
          c,
          `from django.db.models import F

Product.objects.filter(category=${catVar(c.cats[cat]!)}).update(stock=F("stock") ${op} ${k})
print(sorted(Product.objects.values_list("name", "stock")))`,
        ),
        output: tuples(after),
        why: `The update runs one \`UPDATE ... SET stock = stock ${op} ${k}\` on the ${c.cats[cat]} products only, without loading them into Python: ${and(changed)}. The other products keep their stock.`,
      };
    },
  }),
  ...tagged('s')(
    generatedOutputs({
      family: 'dj-orm-f-expressions',
      difficulty: 4,
      language: 'python',
      hints: [
        'After saving an `F()` assignment, the attribute still holds the expression, not a number.',
        'Every `save()` runs the expression again in SQL.',
      ],
      count: 6,
      exclude: ['F(stock) - Value(1)\n9'],
      params: (r) => {
        const c = makeCatalog(r);
        return {
          c,
          p: r.pick(c.products),
          op: r.pick(['+', '-'] as const),
          k: r.int(1, 4),
          twice: r.chance(0.5),
        };
      },
      render: ({ c, p, op, k, twice }) => {
        const v = p.name.toLowerCase();
        const times = twice ? 2 : 1;
        const final = op === '+' ? p.stock + k * times : p.stock - k * times;
        const expr = `F(stock) ${op} Value(${k})`;
        return {
          code: catalogProgram(
            c,
            `from django.db.models import F

${v} = Product.objects.get(name="${p.name}")
${v}.stock = F("stock") ${op} ${k}
${v}.save()${twice ? `\n${v}.save()` : ''}
print(${v}.stock)
${v}.refresh_from_db()
print(${v}.stock)`,
          ),
          output: `${expr}\n${final}`,
          why: `Assigning an \`F\` expression makes \`save()\` write \`stock = stock ${op} ${k}\` in SQL, but the attribute still holds the expression, which prints as \`${expr}\`. ${
            twice
              ? `Saving a second time runs the expression again, so the stock goes from ${p.stock} to ${final}, not ${op === '+' ? p.stock + k : p.stock - k}: a classic bug.`
              : `\`refresh_from_db()\` loads the real value: ${p.stock} ${op} ${k} = ${final}.`
          }`,
        };
      },
    }),
  ),

  // ---------------------------------------------------------------- values
  ...generatedOutputs({
    family: 'dj-orm-values',
    difficulty: 2,
    language: 'python',
    hints: [
      '`values()` returns dictionaries, `values_list()` tuples, and `flat=True` single values.',
    ],
    count: 6,
    exclude: [
      "[{'name': 'Dice', 'category__name': 'Games'}]\n[30, 15, 25, 5]",
      "['Books', 'Books', 'Games', 'Games']\n['Books', 'Games']",
    ],
    params: (r) => {
      const c = makeCatalog(r);
      const field = r.pick(['price', 'stock'] as const);
      const key = r.pick(['name', '-name', 'price', '-price', 'stock', '-stock'] as const);
      const col = key.replace('-', '') as 'name' | 'price' | 'stock';
      if (col !== 'name' && new Set(c.products.map((p) => p[col])).size < c.products.length)
        return undefined; // ties would make the order database-dependent
      return { c, p: r.pick(c.products), field, key };
    },
    render: ({ c, p, field, key }) => {
      const col = key.replace('-', '') as 'name' | 'price' | 'stock';
      const desc = key.startsWith('-');
      const ordered = [...c.products].sort((x, y) => {
        const a = x[col];
        const b = y[col];
        const cmp = a < b ? -1 : a > b ? 1 : 0;
        return desc ? -cmp : cmp;
      });
      const values = ordered.map((x) => x[field]);
      return {
        code: catalogProgram(
          c,
          `print(list(Product.objects.filter(name="${p.name}").values("name", "category__name")))
print(list(Product.objects.order_by("${key}").values_list("${field}", flat=True)))`,
        ),
        output: `[{'name': ${q(p.name)}, 'category__name': ${q(c.cats[p.cat]!)}}]\n${pyList(values.map(String))}`,
        why: `\`values()\` returns one dictionary per row, keyed by the requested names, and \`category__name\` follows the foreign key to ${c.cats[p.cat]}. \`values_list("${field}", flat=True)\` returns plain ${field} values in the query's order, ${col} ${desc ? 'descending' : 'ascending'}: ${ordered.map((x) => `${x.name} ${x[field]}`).join(', ')}.`,
      };
    },
  }),

  // ---------------------------------------------------------------- aggregate
  ...generatedOutputs({
    family: 'dj-orm-aggregate',
    difficulty: 3,
    language: 'python',
    hints: [
      '`aggregate()` returns one dictionary for the whole QuerySet.',
      'Default keys are `<field>__<function>`; `Avg` returns a float.',
    ],
    count: 6,
    exclude: ["{'stock__sum': 16, 'price__max': 30}\n{'avg': 22.5}"],
    params: (r) => {
      const c = makeCatalog(r);
      const [f1, f2] = r.sample(['Sum', 'Max', 'Min'] as const, 2) as [
        'Sum' | 'Max' | 'Min',
        'Sum' | 'Max' | 'Min',
      ];
      return {
        c,
        a1: { fn: f1, field: r.pick(['price', 'stock'] as const) },
        a2: { fn: f2, field: r.pick(['price', 'stock'] as const) },
        cat: r.int(0, 1),
        avgField: r.pick(['price', 'stock'] as const),
        key: r.pick(['avg', 'mean', 'average'] as const),
      };
    },
    render: ({ c, a1, a2, cat, avgField, key }) => {
      const calc = (fn: string, xs: number[]) =>
        fn === 'Sum'
          ? xs.reduce((s, x) => s + x, 0)
          : fn === 'Max'
            ? Math.max(...xs)
            : Math.min(...xs);
      const v1 = calc(
        a1.fn,
        c.products.map((p) => p[a1.field]),
      );
      const v2 = calc(
        a2.fn,
        c.products.map((p) => p[a2.field]),
      );
      const k1 = `${a1.field}__${a1.fn.toLowerCase()}`;
      const k2 = `${a2.field}__${a2.fn.toLowerCase()}`;
      const inCat = c.products.filter((p) => p.cat === cat).map((p) => p[avgField]);
      const avg = inCat.reduce((s, x) => s + x, 0) / inCat.length;
      const imports = [...new Set(['Avg', a1.fn, a2.fn])].sort().join(', ');
      return {
        interesting: k1 !== k2 && inCat.length >= 2,
        code: catalogProgram(
          c,
          `print(Product.objects.aggregate(${a1.fn}("${a1.field}"), ${a2.fn}("${a2.field}")))
print(Product.objects.filter(category=${catVar(c.cats[cat]!)}).aggregate(${key}=Avg("${avgField}")))`,
          `from django.db.models import ${imports}`,
        ),
        output: `{'${k1}': ${v1}, '${k2}': ${v2}}\n{'${key}': ${pyFloat(avg)}}`,
        why: `Unnamed aggregates are keyed \`<field>__<function>\`: \`${k1}\` is ${v1} and \`${k2}\` is ${v2}. \`${key}=Avg(...)\` names the key yourself; the ${c.cats[cat]} ${avgField} values ${and(inCat.map(String))} average ${pyFloat(avg)}, and \`Avg\` always returns a float.`,
      };
    },
  }),
  ...tagged('e')(
    generatedOutputs({
      family: 'dj-orm-aggregate',
      difficulty: 3,
      language: 'python',
      hints: [
        'SQL `SUM`, `MAX` and `MIN` over no rows are NULL; `Count` is 0.',
        '`default=` replaces a NULL result.',
      ],
      count: 6,
      exclude: ["{'total': None}\n{'total': 0}\n{'n': 0}"],
      params: (r) => {
        const c = makeCatalog(r);
        const maxPrice = Math.max(...c.products.map((p) => p.price));
        return {
          c,
          // Mostly above every price (no rows), sometimes not.
          limit: r.chance(0.7) ? maxPrice + 5 * r.int(0, 4) : 5 * r.int(2, 6),
          fn: r.pick(['Sum', 'Max', 'Min'] as const),
          field: r.pick(['price', 'stock'] as const),
          key: r.pick(['total', 'result', 'value'] as const),
          fallback: r.pick([0, -1, 1, 100]),
        };
      },
      render: ({ c, limit, fn, field, key, fallback }) => {
        const rows = c.products.filter((p) => p.price > limit);
        const xs = rows.map((p) => p[field]);
        const value =
          xs.length === 0
            ? undefined
            : fn === 'Sum'
              ? xs.reduce((s, x) => s + x, 0)
              : fn === 'Max'
                ? Math.max(...xs)
                : Math.min(...xs);
        const show = (v: number | undefined) => (v === undefined ? 'None' : String(v));
        return {
          code: catalogProgram(
            c,
            `rows = Product.objects.filter(price__gt=${limit})
print(rows.aggregate(${key}=${fn}("${field}")))
print(rows.aggregate(${key}=${fn}("${field}", default=${fallback})))
print(rows.aggregate(n=Count("id")))`,
            `from django.db.models import Count, ${fn}`,
          ),
          output: `{'${key}': ${show(value)}}\n{'${key}': ${show(value ?? fallback)}}\n{'n': ${rows.length}}`,
          why:
            value === undefined
              ? `No product costs more than ${limit}, so SQL \`${fn.toUpperCase()}\` over no rows is NULL and the result is \`None\`. \`default=${fallback}\` wraps the aggregate in \`COALESCE\`, giving ${fallback}. \`Count\` already returns 0 for no rows.`
              : `${rows.length} ${rows.length === 1 ? 'product costs' : 'products cost'} more than ${limit} (${and(rows.map((p) => p.name))}), so \`${fn}\` has rows to work on: ${value}. \`default=${fallback}\` only replaces a NULL result, so it changes nothing here, and \`Count\` gives ${rows.length}.`,
        };
      },
    }),
  ),

  // ---------------------------------------------------------------- annotate
  ...generatedOutputs({
    family: 'dj-orm-annotate',
    difficulty: 4,
    language: 'python',
    hints: [
      '`annotate()` adds a computed value to every row of the QuerySet.',
      'A `Sum` over no related rows is `None`, while `Count` is 0.',
    ],
    count: 6,
    exclude: ['Books 2 4\nGames 2 12'],
    params: (r) => {
      const c = makeCatalog(r);
      return { c, empty: r.chance(0.5) ? r.pick(EXTRA_CATEGORIES) : undefined };
    },
    render: ({ c, empty }) => {
      const rows = [
        ...[0, 1].map((i) => {
          const ps = c.products.filter((p) => p.cat === i);
          return { name: c.cats[i]!, n: ps.length, stock: ps.reduce((s, p) => s + p.stock, 0), ps };
        }),
        ...(empty ? [{ name: empty, n: 0, stock: undefined, ps: [] as Product[] }] : []),
      ].sort((x, y) => (x.name < y.name ? -1 : 1));
      const parts = rows
        .filter((x) => x.n > 0)
        .map((x) =>
          x.ps.length === 1
            ? `${x.name} has one product with ${x.stock}`
            : `${x.name} ${x.ps.map((p) => p.stock).join(' + ')} = ${x.stock}`,
        );
      return {
        code: catalogProgram(
          c,
          `qs = Category.objects.annotate(n=Count("products"), stock=Sum("products__stock")).order_by("name")
for c in qs:
    print(c.name, c.n, c.stock)`,
          'from django.db.models import Count, Sum',
          empty ? `\nCategory.objects.create(name="${empty}")` : '',
        ),
        output: rows.map((x) => `${x.name} ${x.n} ${x.stock ?? 'None'}`).join('\n'),
        why: `\`annotate()\` groups by category and adds \`n\` and \`stock\` to each instance. Stock: ${parts.join('; ')}.${
          empty
            ? ` ${empty} has no products: \`Count\` gives 0, but \`Sum\` over no rows is NULL, so \`None\` (use \`Sum(..., default=0)\` for 0).`
            : ''
        }`,
      };
    },
  }),
  ...tagged('q')(
    generatedOutputs({
      family: 'dj-orm-annotate',
      difficulty: 4,
      language: 'python',
      hints: [
        'The `filter` argument of an aggregate counts only matching rows, without restricting the others.',
      ],
      count: 6,
      exclude: [
        "[('Books', 2, 1), ('Games', 2, 2)]",
        "[('Books', 1), ('Games', 2)]\n[('Books', 2), ('Games', 2)]",
      ],
      params: (r) => {
        const c = makeCatalog(r);
        const cond = r.pick([
          { code: 'stock__gt=0', test: (p: Product) => p.stock > 0, text: 'in stock' },
          {
            code: 'stock__gte=5',
            test: (p: Product) => p.stock >= 5,
            text: 'with at least 5 in stock',
          },
          { code: 'price__lt=20', test: (p: Product) => p.price < 20, text: 'under 20' },
          { code: 'price__gte=25', test: (p: Product) => p.price >= 25, text: 'priced 25 or more' },
        ]);
        const all = c.products.filter(cond.test).length;
        if (all === 0 || all === c.products.length) return undefined;
        return { c, cond, key: r.pick(['available', 'matching', 'picked'] as const) };
      },
      render: ({ c, cond, key }) => {
        const rows = [0, 1]
          .map((i) => {
            const ps = c.products.filter((p) => p.cat === i);
            return { name: c.cats[i]!, total: ps.length, hit: ps.filter(cond.test) };
          })
          .sort((x, y) => (x.name < y.name ? -1 : 1));
        return {
          code: catalogProgram(
            c,
            `qs = Category.objects.annotate(
    total=Count("products"),
    ${key}=Count("products", filter=Q(products__${cond.code})),
).order_by("name")
print([(c.name, c.total, c.${key}) for c in qs])`,
            'from django.db.models import Count, Q',
          ),
          output: pyList(rows.map((x) => `(${q(x.name)}, ${x.total}, ${x.hit.length})`)),
          why: `\`total\` counts every product of the category; \`${key}\` counts only products ${cond.text}: ${rows
            .map(
              (x) =>
                `${x.name} has ${x.total}, ${x.hit.length ? and(x.hit.map((p) => p.name)) : 'none'} ${x.hit.length === 1 ? 'matches' : x.hit.length ? 'match' : 'matching'}`,
            )
            .join(
              '; ',
            )}. Both counts come from one grouped query, and the filter on one aggregate does not restrict the other.`,
        };
      },
    }),
  ),

  // ---------------------------------------------------------------- subqueries
  ...generatedOutputs({
    family: 'dj-orm-subqueries',
    difficulty: 5,
    language: 'python',
    hints: [
      '`OuterRef("pk")` refers to the row of the outer query.',
      'A subquery with no rows gives `None`.',
    ],
    count: 6,
    exclude: ['Ada Letters\nAlan Computing'],
    params: (r) => {
      const authors = sortStr(
        r.sample(['Ada', 'Alan', 'Grace', 'Edsger', 'Barbara', 'Ken'], r.int(2, 3)),
      );
      const titles = r.sample(
        [
          'Notes',
          'Letters',
          'Engines',
          'Logic',
          'Proofs',
          'Compilers',
          'Essays',
          'Lectures',
          'Papers',
        ],
        6,
      );
      const books: { author: number; title: string; year: number }[] = [];
      let t = 0;
      authors.forEach((_, i) => {
        const n = r.int(i === 0 ? 1 : 0, 2);
        const years = r.sample([1940, 1945, 1950, 1955, 1960, 1965, 1970, 1975], n);
        for (const year of years) books.push({ author: i, title: titles[t++]!, year });
      });
      if (books.length < 2) return undefined;
      return { authors, books, latest: r.chance(0.5), field: r.pick(['title', 'year'] as const) };
    },
    render: ({ authors, books, latest, field }) => {
      const picks = authors.map((name, i) => {
        const own = books
          .filter((x) => x.author === i)
          .sort((x, y) => (latest ? y.year - x.year : x.year - y.year));
        return { name, book: own[0] };
      });
      const show = (b: (typeof books)[number] | undefined) => (b ? String(b[field]) : 'None');
      const vars = authors.map((a) => a.toLowerCase());
      return {
        code: dbProgram(`from django.db import connection, models
from django.db.models import OuterRef, Subquery

class Author(models.Model):
    name = models.CharField(max_length=30)

    class Meta:
        app_label = "library"

class Book(models.Model):
    author = models.ForeignKey(Author, on_delete=models.CASCADE, related_name="books")
    title = models.CharField(max_length=30)
    year = models.IntegerField()

    class Meta:
        app_label = "library"

${createTables('Author', 'Book')}

${vars.join(', ')} = ${authors.map((a) => `Author.objects.create(name="${a}")`).join(', ')}
${books.map((x) => `Book.objects.create(author=${vars[x.author]}, title="${x.title}", year=${x.year})`).join('\n')}

pick = Book.objects.filter(author=OuterRef("pk")).order_by("${latest ? '-year' : 'year'}").values("${field}")[:1]
for a in Author.objects.annotate(pick=Subquery(pick)).order_by("name"):
    print(a.name, a.pick)`),
        output: picks.map((p) => `${p.name} ${show(p.book)}`).join('\n'),
        why: `For each author the correlated subquery takes that author's books (\`OuterRef("pk")\`), orders them by ${latest ? 'year, newest first' : 'year, oldest first'}, and keeps the ${field} of the first one: ${picks
          .map((p) =>
            p.book
              ? `${p.name} → ${p.book.title} (${p.book.year})`
              : `${p.name} has no books, so the subquery returns no row and the value is \`None\``,
          )
          .join('; ')}. It all runs as one SQL query.`,
      };
    },
  }),
  ...tagged('x')(
    generatedOutputs({
      family: 'dj-orm-subqueries',
      difficulty: 5,
      language: 'python',
      hints: ['`Exists()` is True when the subquery finds at least one row; `~` negates it.'],
      count: 6,
      exclude: ["[('Ada', True), ('Bob', False), ('Cy', False)]\n['Cy']"],
      params: (r) => {
        const names = sortStr(r.sample(['Ada', 'Bob', 'Cy', 'Dee', 'Eve', 'Finn'], r.int(3, 4)));
        const orders = names.flatMap((_, i) =>
          Array.from({ length: r.int(0, 2) }, () => ({ c: i, paid: r.chance(0.5) })),
        );
        const owes = names.some((_, i) => orders.some((o) => o.c === i && !o.paid));
        const paidOnly = names.some(
          (_, i) => orders.some((o) => o.c === i) && orders.every((o) => o.c !== i || o.paid),
        );
        const none = names.some((_, i) => !orders.some((o) => o.c === i));
        if (!owes || !paidOnly || !none) return undefined;
        return { names, orders };
      },
      render: ({ names, orders }) => {
        const vars = names.map((n) => n.toLowerCase());
        const owes = names.map((_, i) => orders.some((o) => o.c === i && !o.paid));
        const none = names.filter((_, i) => !orders.some((o) => o.c === i));
        const describe = names.map((n, i) => {
          const own = orders.filter((o) => o.c === i);
          return own.length === 0
            ? `${n} has no orders`
            : `${n} has ${own.length === 1 ? 'one order' : 'two orders'} (${own.map((o) => (o.paid ? 'paid' : 'unpaid')).join(', ')})`;
        });
        return {
          code: dbProgram(`from django.db import connection, models
from django.db.models import Exists, OuterRef

class Customer(models.Model):
    name = models.CharField(max_length=30)

    class Meta:
        app_label = "shop"

class Order(models.Model):
    customer = models.ForeignKey(Customer, on_delete=models.CASCADE)
    paid = models.BooleanField()

    class Meta:
        app_label = "shop"

${createTables('Customer', 'Order')}

${vars.join(', ')} = (Customer.objects.create(name=n) for n in ${pyNames(names).replace(/'/g, '"')})
${orders.map((o) => `Order.objects.create(customer=${vars[o.c]}, paid=${o.paid ? 'True' : 'False'})`).join('\n')}

unpaid = Order.objects.filter(customer=OuterRef("pk"), paid=False)
qs = Customer.objects.annotate(owes=Exists(unpaid)).order_by("name")
print([(c.name, c.owes) for c in qs])
print(list(Customer.objects.filter(~Exists(Order.objects.filter(customer=OuterRef("pk")))).order_by("name").values_list("name", flat=True)))`),
          output: `${pyList(names.map((n, i) => `(${q(n)}, ${owes[i] ? 'True' : 'False'})`))}\n${pyNames(none)}`,
          why: `${describe.join('; ')}. \`owes\` is True only where an unpaid order exists. \`~Exists(...)\` keeps the customers without any order: ${and(none)}. \`EXISTS\` stops at the first matching row and never duplicates customers the way a JOIN can.`,
        };
      },
    }),
  ),
];

// ---------------------------------------------------------------- models

/** Django's `slugify` for the titles used here (`allow_unicode=False`). */
const slugify = (title: string): string =>
  title
    .normalize('NFKD')
    .replace(/[\u0080-\uffff]/g, '')
    .toLowerCase()
    .replace(/[^\w\s-]/g, '')
    .replace(/[-\s]+/g, '-')
    .replace(/^[-_]+|[-_]+$/g, '');

const SLUG_TITLES = [
  'Hello World, Again!',
  "What's New?",
  'C++ & Rust',
  'Q&A: 2026 Edition',
  'Café Menu',
  'Rock -- Roll',
  'Top_10 Tips',
  '  Spaced   Out  ',
  'Ready, Set... Go!',
  'Self-Hosting 101',
] as const;

/** A Decimal literal with `scale` decimal places, as Python prints it. */
const decimalText = (units: number, scale: number): string => {
  if (scale === 0) return String(units);
  const digits = String(units).padStart(scale + 1, '0');
  return `${digits.slice(0, -scale)}.${digits.slice(-scale)}`;
};

const NOTE_TEXTS = ['milk', 'eggs', 'tea', 'bread', 'jam', 'rice', 'soap', 'oats'] as const;

interface ValidateModel {
  readonly model: string;
  readonly verbose: string;
  readonly key: string;
  readonly keyLabel: string;
  readonly amount: string;
  readonly existing: string;
  readonly fresh: string;
  readonly long: string;
}

const VALIDATE_MODELS: readonly ValidateModel[] = [
  {
    model: 'Product',
    verbose: 'Product',
    key: 'sku',
    keyLabel: 'Sku',
    amount: 'price',
    existing: 'PEN',
    fresh: 'INK',
    long: 'FOUNTAIN-PEN',
  },
  {
    model: 'Ticket',
    verbose: 'Ticket',
    key: 'code',
    keyLabel: 'Code',
    amount: 'seats',
    existing: 'GALA',
    fresh: 'EXPO',
    long: 'GALA-NIGHT-VIP',
  },
  {
    model: 'GiftCard',
    verbose: 'Gift card',
    key: 'serial_number',
    keyLabel: 'Serial number',
    amount: 'balance',
    existing: 'G-100',
    fresh: 'G-200',
    long: 'G-100-SPECIAL',
  },
];

export const modelsGenerated: readonly QuestionSource[] = [
  // ---------------------------------------------------------------- ids are never reused
  ...generatedOutputs({
    family: 'dj-model-basics',
    difficulty: 1,
    language: 'python',
    hints: [
      'A model without an explicit primary key gets an auto-incrementing `id`.',
      'On SQLite, Django’s `AutoField` uses `AUTOINCREMENT`: ids of deleted rows are not reused.',
    ],
    count: 6,
    exclude: ['1 True Pen\n2 False Ink', 'FR False\ncode', 'Tag object (1)'],
    params: (r) => {
      const n = r.int(2, 4);
      const texts = r.sample(NOTE_TEXTS, n + 1);
      return {
        texts,
        pinned: texts.map(() => r.chance(0.3)),
        removed: r.int(0, n - 1),
        withStr: r.chance(0.5),
      };
    },
    render: ({ texts, pinned, removed, withStr }) => {
      const n = texts.length - 1;
      const vars = texts.slice(0, n).map((_, i) => String.fromCharCode(97 + i));
      const created = texts
        .slice(0, n)
        .map(
          (t, i) =>
            `${vars[i]} = Note.objects.create(text="${t}"${pinned[i] ? ', pinned=True' : ''})`,
        );
      const last = texts[n]!;
      const newId = n + 1;
      const remaining = [...Array(n).keys()].map((i) => i + 1).filter((id) => id !== removed + 1);
      const shown = withStr ? last : `Note object (${newId})`;
      return {
        code: dbProgram(`from django.db import connection, models

class Note(models.Model):
    text = models.CharField(max_length=50)
    pinned = models.BooleanField(default=False)
${withStr ? '\n    def __str__(self):\n        return self.text\n' : ''}
    class Meta:
        app_label = "notes"

${createTables('Note')}

${created.join('\n')}
${vars[removed]}.delete()
new = Note.objects.create(text="${last}")
print(new.id, new.pinned, str(new))
print(${vars[removed]}.pk, [n.pk for n in Note.objects.order_by("pk")])`),
        output: `${newId} False ${shown}\nNone ${pyList([...remaining, newId].map(String))}`,
        why: `The ${n} notes get ids ${n === 2 ? '1 and 2' : `1 to ${n}`}. Deleting \`${vars[removed]}\` removes row ${removed + 1} and sets the instance's \`pk\` to \`None\`. The new note gets id ${newId}: on SQLite Django creates the \`id\` column with \`AUTOINCREMENT\`, so ids are never reused${removed === n - 1 ? ', not even the id of the last row' : ''} (PostgreSQL sequences behave the same). \`pinned\` takes its default, \`False\`, and ${withStr ? '`__str__` returns the text' : `without a \`__str__\`, Django shows \`Note object (${newId})\``}.`,
      };
    },
  }),

  // ---------------------------------------------------------------- relationships
  ...generatedOutputs({
    family: 'dj-model-relationships',
    difficulty: 2,
    language: 'python',
    hints: [
      'A `ForeignKey` creates a reverse manager on the other model, named by `related_name` or `<model>_set`.',
    ],
    count: 6,
    exclude: ["2\n['Engines', 'Notes']\n1", "2 1\n['web']", 'Mathematician'],
    params: (r) => {
      const authors = r.sample(['Ada', 'Alan', 'Grace', 'Linus', 'Edsger'], 2);
      const titles = r.sample(
        ['Notes', 'Engines', 'Logic', 'Proofs', 'Compilers', 'Essays', 'Lectures'],
        r.int(3, 5),
      );
      const owner = titles.map(() => r.int(0, 1));
      if (!owner.includes(0) || !owner.includes(1)) return undefined;
      return {
        authors,
        titles,
        owner,
        related: r.pick(['books', 'works', undefined]),
        probe: r.int(0, titles.length - 1),
        who: r.int(0, 1),
      };
    },
    render: ({ authors, titles, owner, related, probe, who }) => {
      const vars = authors.map((a) => a.toLowerCase());
      const accessor = related ?? 'book_set';
      const mine = titles.filter((_, i) => owner[i] === who);
      return {
        code: dbProgram(`from django.db import connection, models

class Author(models.Model):
    name = models.CharField(max_length=50)

    class Meta:
        app_label = "library"

class Book(models.Model):
    title = models.CharField(max_length=50)
    author = models.ForeignKey(Author, on_delete=models.CASCADE${related ? `, related_name="${related}"` : ''})

    class Meta:
        app_label = "library"

${createTables('Author', 'Book')}

${vars[0]} = Author.objects.create(name="${authors[0]}")
${vars[1]} = Author.objects.create(name="${authors[1]}")
${titles.map((t, i) => `Book.objects.create(title="${t}", author=${vars[owner[i]!]})`).join('\n')}
print(${vars[who]}.${accessor}.count())
print(sorted(b.title for b in ${vars[who]}.${accessor}.all()))
print(Book.objects.get(title="${titles[probe]}").author_id)`),
        output: `${mine.length}\n${pyNames(sortStr(mine))}\n${owner[probe]! + 1}`,
        why: `${related ? `\`related_name="${related}"\` names the reverse manager` : 'Without `related_name`, the reverse manager is named `book_set`'}: \`${vars[who]}.${accessor}\` holds ${authors[who]}'s ${mine.length === 1 ? 'only book' : `${mine.length} books`}. The relation's column is \`author_id\`, readable without loading the author: ${titles[probe]} belongs to ${authors[owner[probe]!]}, created ${owner[probe] === 0 ? 'first (id 1)' : 'second (id 2)'}.`,
      };
    },
  }),
  ...tagged('m')(
    generatedOutputs({
      family: 'dj-model-relationships',
      difficulty: 2,
      language: 'python',
      hints: [
        '`add()` on a many-to-many relation ignores links that already exist; `remove()` deletes links, not objects.',
      ],
      count: 6,
      exclude: ["2 1\n['web']"],
      params: (r) => {
        const tags = r.sample(['web', 'api', 'db', 'ops', 'ui', 'ml'], 3);
        const steps: { op: 'add' | 'remove'; tags: string[] }[] = [];
        const n = r.int(3, 4);
        for (let i = 0; i < n; i++) {
          const op = i === 0 || r.chance(0.6) ? 'add' : 'remove';
          steps.push({ op, tags: r.sample(tags, r.int(1, 2)) });
        }
        // Keep the trap: some add repeats a link that already exists.
        const linked = new Set<string>();
        let repeat = false;
        for (const s of steps) {
          for (const t of s.tags) {
            if (s.op === 'add') {
              if (linked.has(t)) repeat = true;
              linked.add(t);
            } else linked.delete(t);
          }
        }
        if (!repeat) return undefined;
        return { tags, steps, probe: r.pick(tags) };
      },
      render: ({ tags, steps, probe }) => {
        const linked = new Set<string>();
        const notes: string[] = [];
        for (const s of steps) {
          for (const t of s.tags) {
            if (s.op === 'add') {
              if (linked.has(t)) notes.push(`adding \`${t}\` again is ignored`);
              linked.add(t);
            } else linked.delete(t);
          }
        }
        const final = tags.filter((t) => linked.has(t)).sort();
        return {
          code: dbProgram(`from django.db import connection, models

class Tag(models.Model):
    name = models.CharField(max_length=20)

    class Meta:
        app_label = "blog"

class Post(models.Model):
    title = models.CharField(max_length=50)
    tags = models.ManyToManyField(Tag, related_name="posts")

    class Meta:
        app_label = "blog"

${createTables('Tag', 'Post')}

${tags.join(', ')} = (Tag.objects.create(name=n) for n in ${pyNames(tags).replace(/'/g, '"')})
p = Post.objects.create(title="REST")
${steps.map((s) => `p.tags.${s.op}(${s.tags.join(', ')})`).join('\n')}
print(p.tags.count(), ${probe}.posts.count())
print(list(p.tags.order_by("name").values_list("name", flat=True)))`),
          output: `${final.length} ${linked.has(probe) ? 1 : 0}\n${pyNames(final)}`,
          why: `The join table holds at most one link per post and tag: ${and(notes)}${steps.some((s) => s.op === 'remove') ? ', and `remove()` deletes only the link (removing a tag that is not linked does nothing)' : ''}. That leaves ${final.length ? and(final) : 'no tags'}. The reverse side \`${probe}.posts\` reads the same join table, so it sees ${linked.has(probe) ? 'the post' : 'no post'}.`,
        };
      },
    }),
  ),

  // ---------------------------------------------------------------- conditional unique
  ...generatedOutputs({
    family: 'dj-model-conditional-unique',
    difficulty: 5,
    language: 'python',
    hints: [
      'A `UniqueConstraint` with a `condition` is a partial unique index: only rows matching the condition are compared.',
    ],
    count: 6,
    exclude: ['rejected\n3', 'duplicate serial\n3'],
    params: (r) => {
      const users = r.sample(['ada', 'bob', 'cy'], 2);
      const rows = Array.from({ length: r.int(4, 5) }, () => ({
        user: r.pick(users),
        active: r.chance(0.6),
      }));
      return { rows };
    },
    render: ({ rows }) => {
      const active = new Set<string>();
      const rejected: { user: string; active: boolean }[] = [];
      for (const row of rows) {
        if (row.active && active.has(row.user)) rejected.push(row);
        else if (row.active) active.add(row.user);
      }
      const kept = rows.length - rejected.length;
      const activeCount = active.size;
      return {
        interesting: rejected.length > 0 && rows.some((x) => !x.active),
        code: dbProgram(`from django.db import IntegrityError, connection, models
from django.db.models import Q

class Subscription(models.Model):
    user = models.CharField(max_length=50)
    active = models.BooleanField()

    class Meta:
        app_label = "billing"
        constraints = [
            models.UniqueConstraint(
                fields=["user"], condition=Q(active=True), name="one_active_subscription"
            ),
        ]

${createTables('Subscription')}

for user, active in [${rows.map((x) => `("${x.user}", ${x.active ? 'True' : 'False'})`).join(', ')}]:
    try:
        Subscription.objects.create(user=user, active=active)
    except IntegrityError:
        print("rejected", user)
print(Subscription.objects.count(), Subscription.objects.filter(active=True).count())`),
        output: [...rejected.map((x) => `rejected ${x.user}`), `${kept} ${activeCount}`].join('\n'),
        why: `Only active rows take part in the partial unique index, so inactive subscriptions never collide. A second active row for the same user is rejected: ${and(rejected.map((x) => `\`${x.user}\``))} already ${rejected.length === 1 ? 'has' : 'have'} an active subscription at that point. ${kept} of the ${rows.length} rows are stored, ${activeCount} of them active.`,
      };
    },
  }),
  ...tagged('n')(
    generatedOutputs({
      family: 'dj-model-conditional-unique',
      difficulty: 5,
      language: 'python',
      hints: [
        'In SQL, NULL is not equal to NULL, so a unique column accepts many NULLs; an empty string is a value.',
      ],
      count: 6,
      exclude: ['rejected\n3', 'duplicate serial\n3'],
      params: (r) => {
        const pool = [null, null, null, '', '', 'A1', 'A1', 'B2', 'B2', 'C3'];
        const serials = r.sample(pool, r.int(4, 6));
        return { serials };
      },
      render: ({ serials }) => {
        const seen = new Set<string>();
        const dupes: string[] = [];
        for (const s of serials) {
          if (s === null) continue;
          if (seen.has(s)) dupes.push(s);
          seen.add(s);
        }
        const nulls = serials.filter((s) => s === null).length;
        const lit = (s: string | null) => (s === null ? 'None' : `"${s}"`);
        return {
          interesting: dupes.length > 0 && nulls >= 2,
          code: dbProgram(`from django.db import IntegrityError, connection, models

class Device(models.Model):
    serial = models.CharField(max_length=20, unique=True, null=True)

    class Meta:
        app_label = "fleet"

${createTables('Device')}

for serial in [${serials.map(lit).join(', ')}]:
    try:
        Device.objects.create(serial=serial)
    except IntegrityError:
        print("duplicate", repr(serial))
print(Device.objects.count(), Device.objects.filter(serial__isnull=True).count())`),
          output: [
            ...dupes.map((s) => `duplicate '${s}'`),
            `${serials.length - dupes.length} ${nulls}`,
          ].join('\n'),
          why: `NULL is not equal to NULL in SQL, so ${nulls === 2 ? 'both' : `all ${nulls}`} devices without a serial are accepted. ${dupes.map((s) => (s === '' ? "The second empty string `''` is a real value, so it collides." : `The second \`'${s}'\` collides.`)).join(' ')} That leaves ${serials.length - dupes.length} devices, ${nulls} with a NULL serial.`,
        };
      },
    }),
  ),

  // ---------------------------------------------------------------- methods
  ...generatedOutputs({
    family: 'dj-model-methods',
    difficulty: 3,
    language: 'python',
    hints: [
      '`create()` calls `save()`, so an overridden `save()` runs before the INSERT.',
      '`slugify()` lowercases, drops punctuation and joins words with hyphens.',
    ],
    count: 6,
    exclude: ["['hello-world-again', 'about-us']", '7.50\n7.50'],
    params: (r) => {
      const titles = r.sample(SLUG_TITLES, 3);
      return { titles, explicit: r.int(0, 2), slug: r.pick(['home', 'about-us', 'start-here']) };
    },
    render: ({ titles, explicit, slug }) => {
      const slugs = titles.map((t, i) => (i === explicit ? slug : slugify(t)));
      const auto = titles
        .map((t, i) => ({ t, i }))
        .filter(({ i }) => i !== explicit)
        .map(({ t }) => `"${t}" → \`${slugify(t)}\``);
      return {
        code: dbProgram(`from django.db import connection, models
from django.utils.text import slugify

class Page(models.Model):
    title = models.CharField(max_length=100)
    slug = models.SlugField(max_length=100, blank=True)

    def save(self, *args, **kwargs):
        if not self.slug:
            self.slug = slugify(self.title)
        super().save(*args, **kwargs)

    class Meta:
        app_label = "cms"

${createTables('Page')}

${titles.map((t, i) => `Page.objects.create(title="${t}"${i === explicit ? `, slug="${slug}"` : ''})`).join('\n')}
print(list(Page.objects.order_by("pk").values_list("slug", flat=True)))`),
        output: pyNames(slugs),
        why: `\`create()\` calls \`save()\`, so the override fills empty slugs before the INSERT. \`slugify()\` ${auto.some((a) => /[\u0080-\uffff]/.test(a)) ? 'turns accented letters into plain ASCII, ' : ''}lowercases, drops punctuation${auto.some((a) => a.includes('_')) ? ' (underscores count as word characters and stay)' : ''}, trims and joins words with single hyphens: ${and(auto)}. The page created with \`slug="${slug}"\` keeps it.`,
      };
    },
  }),
  ...tagged('d')(
    generatedOutputs({
      family: 'dj-model-methods',
      difficulty: 3,
      language: 'python',
      hints: [
        'A property is computed from the instance’s current attribute values.',
        'A `DecimalField` read from the database has exactly `decimal_places` digits.',
      ],
      count: 6,
      exclude: ['7.50\n7.50'],
      params: (r) => {
        // Two decimals in the literal would print the same both times: keep the surprise.
        const scale = r.pick([0, 1, 1]);
        const units = scale === 0 ? r.int(2, 9) : scale === 1 ? r.int(11, 99) : r.int(101, 999);
        if (scale > 0 && units % 10 === 0) return undefined;
        return { scale, units, qty: r.int(2, 6) };
      },
      render: ({ scale, units, qty }) => {
        const price = decimalText(units, scale);
        const memory = decimalText(units * qty, scale);
        const stored = decimalText(units * 10 ** (2 - scale), 2);
        const db = decimalText(units * 10 ** (2 - scale) * qty, 2);
        return {
          code: dbProgram(`from decimal import Decimal
from django.db import connection, models

class Line(models.Model):
    unit_price = models.DecimalField(max_digits=8, decimal_places=2)
    quantity = models.PositiveIntegerField()

    @property
    def total(self):
        return self.unit_price * self.quantity

    class Meta:
        app_label = "orders"

${createTables('Line')}

line = Line.objects.create(unit_price=Decimal("${price}"), quantity=${qty})
print(line.total)
print(Line.objects.get(pk=line.pk).total)`),
          output: `${memory}\n${db}`,
          why: `The property multiplies whatever \`unit_price\` holds. In memory that is still \`Decimal("${price}")\`, and multiplying by ${qty} keeps its exponent (${scale === 0 ? 'no decimal places' : 'one decimal place'}): \`${memory}\`. Loaded from the database, a \`DecimalField\` with \`decimal_places=2\` comes back as \`${stored}\`, so the total is \`${db}\`.`,
        };
      },
    }),
  ),

  // ---------------------------------------------------------------- validation
  ...generatedOutputs({
    family: 'dj-model-validate-constraints',
    difficulty: 5,
    language: 'python',
    hints: [
      '`full_clean()` runs field validation, unique checks and `Meta.constraints`, and reports every problem at once.',
      'Errors not tied to one field go under `__all__`.',
    ],
    count: 6,
    exclude: [
      "['__all__', 'sku']\nProduct with this Sku already exists.\n1",
      "['__all__']\nSeat with this Event and Number already exists.\nvalid without number",
    ],
    params: (r) => ({
      m: r.pick(VALIDATE_MODELS),
      key: r.pick(['duplicate', 'long', 'ok'] as const),
      negative: r.chance(0.6),
      amount: r.int(1, 9),
      skipAmount: r.chance(0.35),
    }),
    render: ({ m, key, negative, amount, skipAmount }) => {
      const value = key === 'duplicate' ? m.existing : key === 'long' ? m.long : m.fresh;
      const constraint = `${m.amount}_not_negative`;
      const amountValue = negative ? -amount : amount;
      const errors: [string, string][] = [];
      if (negative && !skipAmount)
        errors.push(['__all__', `Constraint “${constraint}” is violated.`]);
      if (key === 'duplicate')
        errors.push([m.key, `${m.verbose} with this ${m.keyLabel} already exists.`]);
      if (key === 'long')
        errors.push([
          m.key,
          `Ensure this value has at most 10 characters (it has ${value.length}).`,
        ]);
      const sentences = [
        key === 'duplicate'
          ? `The unique check finds "${value}" already in the table and reports it under \`${m.key}\`.`
          : key === 'long'
            ? `"${value}" has ${value.length} characters, more than \`max_length=10\`, a field error under \`${m.key}\`.`
            : `"${value}" is new and fits in 10 characters.`,
        negative
          ? skipAmount
            ? `${amountValue} breaks the check constraint, but \`exclude=["${m.amount}"]\` skips every constraint that involves \`${m.amount}\`, so only the database would catch it on save.`
            : `${amountValue} breaks the check constraint, which is not tied to one field, so it goes under \`__all__\`${errors.length > 1 ? ', sorted first' : ''}.`
          : `${amountValue} satisfies the check constraint.`,
      ];
      return {
        // A lone field error is the plain case; keep versions that involve the constraint or the unique check.
        interesting: negative || key === 'duplicate',
        code: dbProgram(`from django.core.exceptions import ValidationError
from django.db import connection, models
from django.db.models import Q

class ${m.model}(models.Model):
    ${m.key} = models.CharField(max_length=10, unique=True)
    ${m.amount} = models.IntegerField()

    class Meta:
        app_label = "store"
        constraints = [
            models.CheckConstraint(condition=Q(${m.amount}__gte=0), name="${constraint}"),
        ]

${createTables(m.model)}

${m.model}.objects.create(${m.key}="${m.existing}", ${m.amount}=5)
candidate = ${m.model}(${m.key}="${value}", ${m.amount}=${amountValue})
try:
    candidate.full_clean(${skipAmount ? `exclude=["${m.amount}"]` : ''})
    print("valid")
except ValidationError as e:
    for field, messages in sorted(e.message_dict.items()):
        print(field, messages[0])
print(${m.model}.objects.count())`),
        output: [
          ...(errors.length ? errors.map(([f, msg]) => `${f} ${msg}`) : ['valid']),
          '1',
        ].join('\n'),
        why: `\`full_clean()\` validates fields, unique checks and \`Meta.constraints\`, and reports every problem in one \`ValidationError\`. ${sentences.join(' ')} ${errors.length ? '' : 'So it passes and prints `valid`. '}\`full_clean()\` never saves, so the count stays 1.`,
      };
    },
  }),
];

// ---------------------------------------------------------------- performance: the library

const AUTHOR_NAMES = [
  'Ada',
  'Alan',
  'Barbara',
  'Edsger',
  'Grace',
  'Ken',
  'Linus',
  'Margaret',
] as const;

interface Library {
  /** Authors in name order (so ids follow names), with 1 to 3 books each: "<name> I", "<name> II", … */
  readonly authors: readonly { readonly name: string; readonly books: number }[];
}

function makeLibrary(r: Rng, min = 2, max = 4): Library {
  return {
    authors: sortStr(r.sample(AUTHOR_NAMES, r.int(min, max))).map((name) => ({
      name,
      books: r.int(1, 3),
    })),
  };
}

const bookCount = (lib: Library): number => lib.authors.reduce((s, a) => s + a.books, 0);
const titlesOf = (name: string, n: number): string[] =>
  Array.from({ length: n }, (_, i) => `${name} ${'I'.repeat(i + 1)}`);

function libraryProgram(lib: Library, code: string, imports = ''): string {
  return dbProgram(`${imports ? `${imports}\n` : ''}from django.db import connection, models
from django.test.utils import CaptureQueriesContext

class Author(models.Model):
    name = models.CharField(max_length=50)

    class Meta:
        app_label = "library"

class Book(models.Model):
    title = models.CharField(max_length=50)
    author = models.ForeignKey(Author, on_delete=models.CASCADE, related_name="books")

    class Meta:
        app_label = "library"

${createTables('Author', 'Book')}

for name, count in [${lib.authors.map((a) => `("${a.name}", ${a.books})`).join(', ')}]:
    author = Author.objects.create(name=name)
    for n in range(1, count + 1):
        Book.objects.create(title=f"{name} {'I' * n}", author=author)

${code.trim()}`);
}

const libraryText = (lib: Library): string => {
  const counts = lib.authors.map((a) => a.books);
  return counts.every((c) => c === counts[0])
    ? `${counts.length} authors with ${counts[0]} ${counts[0] === 1 ? 'book' : 'books'} each`
    : `${counts.length} authors with ${and(counts.map(String))} books (${bookCount(lib)} in all)`;
};

type LazyOp = 'list' | 'len' | 'count' | 'exists' | 'index' | 'all' | 'filter';

const LAZY_OPS: Readonly<
  Record<LazyOp, { code: string; caches: boolean; usesCache: boolean; text: string }>
> = {
  list: {
    code: 'titles = [b.title for b in qs]',
    caches: true,
    usesCache: true,
    text: 'iterating',
  },
  len: { code: 'len(qs)', caches: true, usesCache: true, text: '`len(qs)`' },
  count: { code: 'qs.count()', caches: false, usesCache: true, text: '`count()`' },
  exists: { code: 'qs.exists()', caches: false, usesCache: true, text: '`exists()`' },
  index: { code: 'qs[0]', caches: false, usesCache: true, text: '`qs[0]`' },
  all: { code: 'list(qs.all())', caches: false, usesCache: false, text: '`qs.all()`' },
  filter: {
    code: 'list(qs.filter(title__endswith="I"))',
    caches: false,
    usesCache: false,
    text: '`qs.filter(...)`',
  },
};

/** Book titles a prefetch or filter keeps for one author. */
const SUFFIXES = [
  { suffix: 'I', keep: (n: number) => n },
  { suffix: 'II', keep: (n: number) => Math.max(0, n - 1) },
  { suffix: 'III', keep: (n: number) => (n >= 3 ? 1 : 0) },
] as const;

/** A small fixed library for programs that only add rows. */
const TWO_AUTHORS: Library = {
  authors: [
    { name: 'Ada', books: 2 },
    { name: 'Grace', books: 2 },
  ],
};

const DELTA_TITLES = ['Alpha', 'Beta', 'Gamma', 'Delta', 'Omega'] as const;
const PAGE_TITLES = [
  'About Us',
  'Contact Us',
  'Our Team',
  'Price List',
  'Help Center',
  'Job Offers',
] as const;
const pageSlug = (t: string): string => t.toLowerCase().replace(/ /g, '-');

export const performanceGenerated: readonly QuestionSource[] = [
  // ---------------------------------------------------------------- lazy QuerySets and their cache
  ...generatedOutputs({
    family: 'dj-perf-lazy',
    difficulty: 1,
    language: 'python',
    hints: [
      'Building a QuerySet runs no SQL; iterating, `len()`, `list()` or `bool()` does, and fills its cache.',
      '`count()`, `exists()` and indexing use the cache when it is filled, and query otherwise.',
    ],
    count: 6,
    exclude: ['0\n1\n1', '3'],
    params: (r) => {
      const lib = makeLibrary(r);
      const ops = Array.from({ length: 4 }, () =>
        r.pick(['list', 'len', 'count', 'exists', 'index', 'all', 'filter'] as const),
      );
      let cached = false;
      let hit = false;
      let miss = false;
      for (const op of ops) {
        const o = LAZY_OPS[op];
        if (cached && o.usesCache) hit = true;
        if ((!cached && !o.caches) || (cached && !o.usesCache)) miss = true;
        if (o.caches) cached = true;
      }
      if (!hit || !miss) return undefined;
      return { lib, ops, skip: r.pick(lib.authors).name };
    },
    render: ({ lib, ops, skip }) => {
      let cached = false;
      let total = 0;
      const counts: number[] = [];
      const steps: string[] = [];
      for (const op of ops) {
        const o = LAZY_OPS[op];
        const runs = cached && o.usesCache ? 0 : 1;
        total += runs;
        counts.push(total);
        steps.push(
          runs === 0
            ? `${o.text} uses the cached rows (no query)`
            : o.caches
              ? `${o.text} runs the query and fills the cache`
              : cached
                ? `${o.text} builds a new QuerySet with an empty cache, so it queries`
                : `${o.text} queries because nothing is cached yet`,
        );
        if (o.caches) cached = true;
      }
      return {
        code: libraryProgram(
          lib,
          `with CaptureQueriesContext(connection) as ctx:
    qs = Book.objects.exclude(author__name="${skip}")
${ops.map((op) => `    ${LAZY_OPS[op].code}\n    print(len(ctx.captured_queries))`).join('\n')}`,
        ),
        output: counts.join('\n'),
        why: `Creating \`qs\` runs no SQL. Then, in order: ${steps.join('; ')}. The running totals are ${counts.join(', ')}.`,
      };
    },
  }),

  // ---------------------------------------------------------------- N+1
  ...generatedOutputs({
    family: 'dj-perf-n-plus-one',
    difficulty: 2,
    language: 'python',
    hints: [
      'Accessing a relation that was not loaded runs one query per object.',
      '`select_related` joins, `prefetch_related` runs one extra query, `annotate` computes in SQL.',
    ],
    count: 8,
    exclude: ['7', '4', '1 [1, 1, 2, 2, 3, 3]'],
    params: (r) => ({
      lib: makeLibrary(r),
      variant: r.pick(['forward', 'count', 'list', 'prefetch-filter'] as const),
    }),
    render: ({ lib, variant }) => {
      const a = lib.authors.length;
      const b = bookCount(lib);
      const v = {
        forward: {
          naive: 'for book in Book.objects.all():\n        book.author.name',
          fixed: 'for book in Book.objects.select_related("author"):\n        book.author.name',
          imports: '',
          n1: 1 + b,
          n2: 1,
          why: `The loop runs one query for the ${b} books, then each \`book.author\` loads its author: 1 + ${b} = ${1 + b}. \`select_related("author")\` joins the author table into the first query, so it needs 1.`,
        },
        count: {
          naive: 'for author in Author.objects.all():\n        author.books.count()',
          fixed: 'for author in Author.objects.annotate(n=Count("books")):\n        author.n',
          imports: 'from django.db.models import Count',
          n1: 1 + a,
          n2: 1,
          why: `One query loads the ${a} authors, then each \`author.books.count()\` runs its own \`COUNT\`: 1 + ${a} = ${1 + a}. \`annotate(n=Count("books"))\` computes every count in one grouped query.`,
        },
        list: {
          naive:
            'for author in Author.objects.all():\n        [b.title for b in author.books.all()]',
          fixed:
            'for author in Author.objects.prefetch_related("books"):\n        [b.title for b in author.books.all()]',
          imports: '',
          n1: 1 + a,
          n2: 2,
          why: `Without prefetching, each of the ${a} authors runs a query for its books: 1 + ${a} = ${1 + a}. \`prefetch_related("books")\` loads all books in one extra query, and \`author.books.all()\` reads them from the cache: 2 queries.`,
        },
        'prefetch-filter': {
          naive:
            'for author in Author.objects.all():\n        [b.title for b in author.books.filter(title__endswith="I")]',
          fixed:
            'for author in Author.objects.prefetch_related("books"):\n        [b.title for b in author.books.filter(title__endswith="I")]',
          imports: '',
          n1: 1 + a,
          n2: 2 + a,
          why: `The plain loop runs 1 + ${a} = ${1 + a} queries. Prefetching does not help here: \`filter()\` on the related manager builds a new query that ignores the prefetched rows, so the second loop runs the prefetch (2 queries) plus one per author: ${2 + a}. Filter in Python, or use \`Prefetch("books", queryset=...)\`.`,
        },
      }[variant];
      return {
        code: libraryProgram(
          lib,
          `with CaptureQueriesContext(connection) as ctx:
    ${v.naive}
print(len(ctx.captured_queries))
with CaptureQueriesContext(connection) as ctx:
    ${v.fixed}
print(len(ctx.captured_queries))`,
          v.imports,
        ),
        output: `${v.n1}\n${v.n2}`,
        why: `The library has ${libraryText(lib)}. ${v.why}`,
      };
    },
  }),

  // ---------------------------------------------------------------- only() and defer()
  ...generatedOutputs({
    family: 'dj-perf-only-values',
    difficulty: 3,
    language: 'python',
    hints: [
      '`only()` loads the named columns (and the primary key); `defer()` loads all but the named ones.',
      'Reading a deferred field runs one query per object.',
    ],
    count: 7,
    exclude: [
      '7',
      "1 [{'title': 'Ada I', 'author__name': 'Ada'}, {'title': 'Ada II', 'author__name': 'Ada'}]",
    ],
    params: (r) => {
      const pick = () => ({
        load: r.pick([
          'only("title")',
          'only("author")',
          'only("id")',
          'defer("title")',
          'defer("author")',
        ] as const),
        attr: r.pick(['title', 'author_id'] as const),
      });
      const x = pick();
      const y = pick();
      if (x.load === y.load && x.attr === y.attr) return undefined;
      return { lib: makeLibrary(r), x, y };
    },
    render: ({ lib, x, y }) => {
      const b = bookCount(lib);
      const loaded = (load: string, attr: string) => {
        const field = attr === 'title' ? 'title' : 'author';
        if (load.startsWith('only')) return load.includes(`"${field}"`);
        return !load.includes(`"${field}"`);
      };
      const cost = (s: typeof x) => (loaded(s.load, s.attr) ? 1 : 1 + b);
      const explain = (s: typeof x) =>
        loaded(s.load, s.attr)
          ? `\`${s.load}\` loads \`${s.attr}\` with the rows, so reading it costs nothing: 1 query`
          : `\`${s.load}\` leaves \`${s.attr}\` deferred, so reading it runs one query per book: 1 + ${b} = ${1 + b}`;
      const n1 = cost(x);
      const n2 = cost(y);
      return {
        interesting: n1 !== n2 || n1 > 1,
        code: libraryProgram(
          lib,
          `with CaptureQueriesContext(connection) as ctx:
    values = [b.${x.attr} for b in Book.objects.${x.load}]
print(len(ctx.captured_queries))
with CaptureQueriesContext(connection) as ctx:
    values = [b.${y.attr} for b in Book.objects.${y.load}]
print(len(ctx.captured_queries))`,
        ),
        output: `${n1}\n${n2}`,
        why: `There are ${b} books. First, ${explain(x)}. Second, ${explain(y)}.`,
      };
    },
  }),

  // ---------------------------------------------------------------- bulk operations
  ...generatedOutputs({
    family: 'dj-perf-bulk',
    difficulty: 3,
    language: 'python',
    hints: [
      '`create()` runs one INSERT per call; `bulk_create()` inserts the whole list in one query.',
    ],
    count: 6,
    exclude: ['1 56\n1', "[('About', 'about-us'), ('Contact Us', '')]"],
    params: (r) => ({ lib: makeLibrary(r), k: r.int(2, 6), m: r.pick([10, 20, 25, 40, 50]) }),
    render: ({ lib, k, m }) => {
      const b = bookCount(lib);
      return {
        code: libraryProgram(
          lib,
          `with CaptureQueriesContext(connection) as ctx:
    for i in range(${k}):
        Book.objects.create(title=f"Draft {i}", author_id=1)
    Book.objects.bulk_create([Book(title=f"Vol {i}", author_id=2) for i in range(${m})])
inserts = [q for q in ctx.captured_queries if q["sql"].startswith("INSERT")]
print(len(inserts), Book.objects.count())`,
        ),
        output: `${k + 1} ${b + k + m}`,
        why: `Each of the ${k} \`create()\` calls runs its own INSERT, while \`bulk_create()\` sends all ${m} books in one multi-row INSERT: ${k} + 1 = ${k + 1}. The table then holds ${b} + ${k} + ${m} = ${b + k + m} books.`,
      };
    },
  }),
  ...tagged('s')(
    generatedOutputs({
      family: 'dj-perf-bulk',
      difficulty: 3,
      language: 'python',
      hints: ['`bulk_create()` and `QuerySet.update()` work in SQL: they never call `save()`.'],
      count: 6,
      exclude: ["[('About', 'about-us'), ('Contact Us', '')]", '1 56\n1'],
      params: (r) => {
        const [first, second, renamed] = r.sample(PAGE_TITLES, 3) as [string, string, string];
        return {
          first,
          second,
          renamed,
          target: r.pick(['first', 'second'] as const),
          how: r.pick(['update', 'save'] as const),
        };
      },
      render: ({ first, second, renamed, target, how }) => {
        const pages = [
          { title: first, slug: pageSlug(first) },
          { title: second, slug: '' },
        ];
        const page = pages[target === 'first' ? 0 : 1]!;
        const old = page.title;
        page.title = renamed;
        if (how === 'save') page.slug = pageSlug(renamed);
        const change =
          how === 'update'
            ? `Page.objects.filter(title="${old}").update(title="${renamed}")`
            : `page = Page.objects.get(title="${old}")\npage.title = "${renamed}"\npage.save()`;
        return {
          code: dbProgram(`from django.db import connection, models

class Page(models.Model):
    title = models.CharField(max_length=50)
    slug = models.CharField(max_length=50, blank=True)

    def save(self, *args, **kwargs):
        self.slug = self.title.lower().replace(" ", "-")
        super().save(*args, **kwargs)

    class Meta:
        app_label = "cms"

${createTables('Page')}

Page.objects.create(title="${first}")
Page.objects.bulk_create([Page(title="${second}")])
${change}
print(list(Page.objects.order_by("id").values_list("title", "slug")))`),
          output: pyList(pages.map((p) => `(${q(p.title)}, ${q(p.slug)})`)),
          why: `\`create()\` calls \`save()\`, so "${first}" gets the slug \`${pageSlug(first)}\`; \`bulk_create()\` inserts in SQL without calling \`save()\`, so "${second}" has an empty slug. ${
            how === 'update'
              ? `\`update()\` is also pure SQL: the title becomes "${renamed}" but the slug stays ${page.slug ? `\`${page.slug}\`` : 'empty'}.`
              : `\`page.save()\` does run the override, so the renamed page gets \`${page.slug}\`.`
          }`,
        };
      },
    }),
  ),

  // ---------------------------------------------------------------- transactions
  ...generatedOutputs({
    family: 'dj-perf-transactions',
    difficulty: 3,
    language: 'python',
    hints: [
      'An exception leaving `transaction.atomic()` rolls back the block; a nested `atomic()` is a savepoint.',
      'An exception caught inside the block does not roll anything back.',
    ],
    count: 7,
    exclude: ['False True', "['Also kept', 'Kept']"],
    params: (r) => {
      const kinds = Array.from({ length: r.int(3, 4) }, () =>
        r.pick(['plain', 'savepoint-fail', 'savepoint-ok', 'caught'] as const),
      );
      if (!kinds.includes('savepoint-fail') || kinds.every((k) => k === 'savepoint-fail'))
        return undefined;
      return { kinds, titles: r.sample(DELTA_TITLES, kinds.length), abort: r.chance(0.15) };
    },
    render: ({ kinds, titles, abort }) => {
      const create = (t: string, indent: string) =>
        `${indent}Book.objects.create(title="${t}", author_id=1)`;
      const pad = '    ';
      const blocks = kinds.map((k, i) => {
        const t = titles[i]!;
        if (k === 'plain') return create(t, pad);
        if (k === 'caught')
          return `${pad}try:\n${create(t, `${pad}    `)}\n${pad}    raise ValueError("ignored")\n${pad}except ValueError:\n${pad}    pass`;
        return `${pad}try:\n${pad}    with transaction.atomic():\n${create(t, `${pad}        `)}${
          k === 'savepoint-fail' ? `\n${pad}        raise ValueError("bad row")` : ''
        }\n${pad}except ValueError:\n${pad}    pass`;
      });
      const kept = abort ? [] : titles.filter((_, i) => kinds[i] !== 'savepoint-fail');
      const body = `with transaction.atomic():\n${blocks.join('\n')}`;
      const program = abort
        ? `try:\n${body.replace(/^/gm, '    ')}\n        raise ValueError("abort")\nexcept ValueError:\n    pass`
        : body;
      const reasons = kinds.map((k, i) => {
        const t = titles[i]!;
        if (k === 'plain') return `${t} is a plain insert`;
        if (k === 'caught')
          return `${t}'s exception is caught inside the block, so nothing is rolled back`;
        if (k === 'savepoint-ok') return `${t}'s savepoint completes normally`;
        return `${t}'s exception leaves its inner \`atomic()\`, which rolls back to the savepoint`;
      });
      return {
        code: libraryProgram(
          TWO_AUTHORS,
          `${program}
print(sorted(Book.objects.filter(title__in=${pyNames(titles).replace(/'/g, '"')}).values_list("title", flat=True)))`,
          'from django.db import transaction',
        ),
        output: pyNames(sortStr(kept)),
        why: abort
          ? `Inside the block: ${reasons.join('; ')}. But the final \`raise ValueError("abort")\` leaves the outer \`atomic()\`, which rolls back everything, savepoints included, so no row is left.`
          : `${reasons.join('; ')}. The outer transaction then commits ${and(sortStr(kept))}.`,
      };
    },
  }),

  // ---------------------------------------------------------------- Prefetch objects
  ...generatedOutputs({
    family: 'dj-perf-prefetch-object',
    difficulty: 5,
    language: 'python',
    hints: [
      'A `Prefetch` queryset decides which related rows are loaded, in one extra query.',
      'With `to_attr`, the result is a list attribute and the related manager is untouched.',
    ],
    count: 7,
    exclude: [
      "2 [['Ada II'], ['Grace II'], ['Linus II']]",
      "2 ['Ada II', 'Grace II', 'Linus II']\n3 [2, 2, 2]",
    ],
    params: (r) => ({
      lib: makeLibrary(r, 2, 3),
      s: r.pick(SUFFIXES),
      desc: r.chance(0.4),
      toAttr: r.chance(0.5),
      attr: r.pick(['picked', 'selected', 'chosen'] as const),
    }),
    render: ({ lib, s, desc, toAttr, attr }) => {
      const per = lib.authors.map((a) => {
        const all = titlesOf(a.name, a.books);
        const kept = all.filter((t) => t.endsWith(s.suffix));
        return { a, all, kept: desc ? [...kept].reverse() : kept };
      });
      const qs = `Book.objects.filter(title__endswith="${s.suffix}")${desc ? '.order_by("-title")' : ''}`;
      const read = toAttr ? `a.${attr}` : 'a.books.all()';
      const second = toAttr ? lib.authors.length : 0;
      const counts = per.map((p) => (toAttr ? p.all.length : p.kept.length));
      return {
        interesting:
          per.some((p) => p.kept.length !== p.all.length) && per.some((p) => p.kept.length > 0),
        code: libraryProgram(
          lib,
          `with CaptureQueriesContext(connection) as ctx:
    authors = list(Author.objects.order_by("name").prefetch_related(
        Prefetch("books", queryset=${qs}${toAttr ? `, to_attr="${attr}"` : ''})
    ))
    result = [[b.title for b in ${read}] for a in authors]
print(len(ctx.captured_queries), result)
with CaptureQueriesContext(connection) as ctx:
    counts = [a.books.count() for a in authors]
print(len(ctx.captured_queries), counts)`,
          'from django.db.models import Prefetch',
        ),
        output: `2 ${pyList(per.map((p) => pyNames(p.kept)))}\n${second} ${pyList(counts.map(String))}`,
        why: `One query loads the authors and one more loads only the books ending in "${s.suffix}"${desc ? ', in descending title order' : ''}. ${
          toAttr
            ? `With \`to_attr="${attr}"\`, they are stored in a separate list, so \`a.books\` is the untouched manager: \`count()\` runs one query per author (${second}) and counts all their books.`
            : `Without \`to_attr\`, the filtered rows become the cache of \`a.books\` itself, so \`a.books.count()\` runs no query and counts only the prefetched books: a filtered prefetch silently changes what \`a.books\` means.`
        }`,
      };
    },
  }),

  // ---------------------------------------------------------------- annotate instead of a loop
  ...generatedOutputs({
    family: 'dj-perf-annotate-instead',
    difficulty: 4,
    language: 'python',
    hints: ['When you only need a count, ask the database to compute it per row.'],
    count: 7,
    exclude: ['2 [2, 2, 2]\n1 [2, 2, 2]', '4 [2, 1, 1]\n1 [2, 1, 1]'],
    params: (r) => ({ lib: makeLibrary(r), s: r.pick(SUFFIXES) }),
    render: ({ lib, s }) => {
      const counts = lib.authors.map((a) => s.keep(a.books));
      const a = lib.authors.length;
      const matching =
        s.suffix === 'I'
          ? 'every title ends with "I" ("II" and "III" do too)'
          : s.suffix === 'II'
            ? 'titles II and III end with "II"'
            : 'only title III ends with "III"';
      return {
        interesting: counts.some((c) => c !== counts[0]),
        code: libraryProgram(
          lib,
          `with CaptureQueriesContext(connection) as ctx:
    looped = [
        a.books.filter(title__endswith="${s.suffix}").count() for a in Author.objects.order_by("name")
    ]
print(len(ctx.captured_queries), looped)
with CaptureQueriesContext(connection) as ctx:
    matching = Count("books", filter=Q(books__title__endswith="${s.suffix}"))
    counted = [a.n for a in Author.objects.annotate(n=matching).order_by("name")]
print(len(ctx.captured_queries), counted)`,
          'from django.db.models import Count, Q',
        ),
        output: `${1 + a} ${pyList(counts.map(String))}\n1 ${pyList(counts.map(String))}`,
        why: `The library has ${libraryText(lib)}; ${matching}, giving ${counts.join(', ')}. The loop runs one query for the authors and one \`COUNT\` per author (1 + ${a} = ${1 + a}); \`Count(..., filter=Q(...))\` computes the same numbers for every author in one grouped query.`,
      };
    },
  }),
];

// ---------------------------------------------------------------- migrations

const MIGRATION_APPS = ['shop', 'blog', 'school', 'crm', 'travel'] as const;
/** A model with foreign keys, the models it points to, and models that make sense beside them. */
const MIGRATION_SETS = [
  { fk: 'Booking', targets: ['Customer', 'Room'], extras: ['Tag', 'Hotel'] },
  { fk: 'Invoice', targets: ['Customer'], extras: ['Product', 'Supplier'] },
  { fk: 'Course', targets: ['Teacher'], extras: ['Room', 'Student'] },
  { fk: 'Enrollment', targets: ['Student', 'Course'], extras: ['Teacher'] },
  { fk: 'Review', targets: ['Author', 'Venue'], extras: ['Tag'] },
  { fk: 'Order', targets: ['Customer'], extras: ['Coupon', 'Warehouse'] },
  { fk: 'Lesson', targets: ['Teacher', 'Room'], extras: ['Holiday'] },
] as const;

const MIGRATION_TABLES = [
  { app: 'cms', model: 'Page', field: 'views' },
  { app: 'shop', model: 'Item', field: 'stock' },
  { app: 'blog', model: 'Post', field: 'likes' },
] as const;

const ROW_TITLES = ['Home', 'About', 'Pricing', 'Contact', 'Jobs', 'News'] as const;

export const migrationsGenerated: readonly QuestionSource[] = [
  ...generatedOutputs({
    family: 'dj-mig-makemigrations',
    difficulty: 2,
    language: 'python',
    hints: [
      '`--dry-run` shows what `makemigrations` would write without creating files.',
      'A model is created after the models its foreign keys point to.',
    ],
    count: 6,
    exclude: [
      "Migrations for 'shop':\n  migrations/0001_initial.py\n    + Create model Author\n    + Create model Book",
      "Migrations for 'blog':\n  migrations/0001_create_post.py\n    + Create model Post",
    ],
    params: (r) => {
      const set = r.pick(MIGRATION_SETS);
      const fkModel: string = set.fk;
      const targets: string[] = [...set.targets];
      const others = [
        ...targets,
        ...r.sample(set.extras, r.int(targets.length === 1 ? 1 : 0, set.extras.length)),
      ];
      // Source order: the referenced models must come before the model with the foreign keys.
      const shuffled = r.sample(others, others.length);
      const position = r.int(
        Math.max(...targets.map((t) => shuffled.indexOf(t))) + 1,
        shuffled.length,
      );
      const source = [...shuffled.slice(0, position), fkModel, ...shuffled.slice(position)];
      return {
        app: r.pick(MIGRATION_APPS),
        fkModel,
        others,
        targets,
        source,
        name: r.chance(0.4)
          ? r.pick(['create_models', 'initial_schema', 'first_tables'])
          : undefined,
      };
    },
    render: ({ app, fkModel, others, targets, source, name }) => {
      const order = [...sortStr(others), fkModel];
      const file = `0001_${name ?? 'initial'}`;
      const classes = source.map((m) =>
        m === fkModel
          ? `class ${m}(models.Model):\n${targets.map((t) => `    ${t.toLowerCase()} = models.ForeignKey(${t}, on_delete=models.CASCADE)`).join('\n')}`
          : `class ${m}(models.Model):\n    name = models.CharField(max_length=50)`,
      );
      return {
        interesting: order.join() !== source.join(),
        code: djangoProgram(
          `from django.core.management import call_command
from django.db import models

${classes.map((c) => c.replace(/\n/, '\n') + `\n\n    class Meta:\n        app_label = "${app}"`).join('\n\n')}

call_command("makemigrations", "${app}", "--dry-run"${name ? `, "--name", "${name}"` : ''})`,
          { db: true },
        ),
        output: `Migrations for '${app}':\n  migrations/${file}.py\n${order.map((m) => `    + Create model ${m}`).join('\n')}`,
        why: `The first migration of an app is number 0001, named \`${file}\`${name ? ' because `--name` replaces the automatic `initial` suffix' : ''}. The autodetector does not follow the source order: models without dependencies come first, alphabetically (${and(sortStr(others))}), and \`${fkModel}\` comes last because its foreign ${targets.length === 1 ? 'key points' : 'keys point'} to ${and(targets)}. \`--dry-run\` only reports; no file is written.`,
      };
    },
  }),
  ...generatedOutputs({
    family: 'dj-mig-run-migration',
    difficulty: 3,
    language: 'python',
    hints: [
      'Operations run in order; `RunPython` sees the state built by the operations before it.',
      '`AddField` fills existing rows with the field’s default.',
    ],
    count: 6,
    exclude: ["[('Home', 0), ('About', 0)]", "['id', 'slug', 'title']\n[]"],
    params: (r) => ({
      t: r.pick(MIGRATION_TABLES),
      titles: r.sample(ROW_TITLES, r.int(2, 3)),
      fallback: r.pick([0, 1, 5, 10]),
      mode: r.pick(['before', 'after', 'bump'] as const),
      special: r.int(3, 9) * 10,
    }),
    render: ({ t, titles, fallback, mode, special }) => {
      const M = t.model;
      const values = titles.map((title, i) =>
        mode === 'before' ? fallback : i === 0 ? special : fallback,
      );
      const addRows =
        mode === 'after'
          ? `def add_rows(apps, schema_editor):
    ${M} = apps.get_model("${t.app}", "${M}")
    ${M}.objects.create(title="${titles[0]}", ${t.field}=${special})
    for title in ${pyNames(titles.slice(1)).replace(/'/g, '"')}:
        ${M}.objects.create(title=title)`
          : `def add_rows(apps, schema_editor):
    ${M} = apps.get_model("${t.app}", "${M}")
    for title in ${pyNames(titles).replace(/'/g, '"')}:
        ${M}.objects.create(title=title)`;
      const bump =
        mode === 'bump'
          ? `\n\ndef promote(apps, schema_editor):
    ${M} = apps.get_model("${t.app}", "${M}")
    ${M}.objects.filter(title="${titles[0]}").update(${t.field}=${special})`
          : '';
      const create = `        migrations.CreateModel("${M}", [
            ("id", models.AutoField(primary_key=True)),
            ("title", models.CharField(max_length=50)),
        ]),`;
      const add = `        migrations.AddField("${M.toLowerCase()}", "${t.field}", models.IntegerField(default=${fallback})),`;
      const run = '        migrations.RunPython(add_rows, migrations.RunPython.noop),';
      const ops =
        mode === 'after'
          ? [create, add, run]
          : mode === 'bump'
            ? [
                create,
                run,
                add,
                '        migrations.RunPython(promote, migrations.RunPython.noop),',
              ]
            : [create, run, add];
      return {
        code: djangoProgram(
          `from django.db import connection, migrations, models
from django.db.migrations.state import ProjectState

${addRows}${bump}

class Migration(migrations.Migration):
    operations = [
${ops.join('\n')}
    ]

with connection.schema_editor() as editor:
    state = Migration("0001_initial", "${t.app}").apply(ProjectState(), editor)

with connection.cursor() as cursor:
    cursor.execute("SELECT title, ${t.field} FROM ${t.app}_${M.toLowerCase()} ORDER BY id")
    print(cursor.fetchall())`,
          { db: true },
        ),
        output: pyList(titles.map((title, i) => `(${q(title)}, ${values[i]})`)),
        why:
          mode === 'before'
            ? `\`RunPython\` inserts the rows while the historical \`${M}\` has no \`${t.field}\` yet; \`AddField\` then adds the column and fills every existing row with the default, ${fallback}.`
            : mode === 'after'
              ? `This time \`AddField\` runs first, so the historical \`${M}\` that \`RunPython\` gets already has \`${t.field}\`: ${titles[0]} is created with ${special}, the other rows take the default, ${fallback}.`
              : `The rows are inserted before \`${t.field}\` exists, \`AddField\` fills them with the default ${fallback}, and the second \`RunPython\`, which sees the field, sets ${titles[0]} to ${special}.`,
      };
    },
  }),
];

// ---------------------------------------------------------------- operations

const LONG_KEY = 'k8$Qz!w2@Lp5#Rt7^Yu9&Io1*Pa3(Sd6)Fg4_Hj0+Zx8-Cv2=Bn5';
const SECURITY_MIDDLEWARE = `MIDDLEWARE=[
        "django.middleware.security.SecurityMiddleware",
        "django.middleware.csrf.CsrfViewMiddleware",
        "django.middleware.clickjacking.XFrameOptionsMiddleware",
    ]`;

const LEVELS = { DEBUG: 10, INFO: 20, WARNING: 30, ERROR: 40 } as const;
type Level = keyof typeof LEVELS;
const LOG_MESSAGES = [
  'cart loaded',
  'order 7 placed',
  'payment slow',
  'card declined',
  'stock low',
  'refund issued',
  'coupon applied',
] as const;

interface LogCall {
  readonly logger: string;
  readonly level: Level;
  readonly message: string;
}

export const operationsGenerated: readonly QuestionSource[] = [
  ...generatedOutputs({
    family: 'dj-ops-check-deploy',
    difficulty: 3,
    language: 'python',
    hints: [
      '`check --deploy` (here `run_checks(..., include_deployment_checks=True)`) warns about each unsafe production setting.',
      'The HSTS sub-settings are only checked once `SECURE_HSTS_SECONDS` is set.',
    ],
    count: 8,
    exclude: ['5\nTrue\nFalse', '[]'],
    params: (r) => ({
      debug: r.chance(0.5),
      shortKey: r.chance(0.5),
      hosts: r.chance(0.7),
      hsts: r.chance(0.6),
      subdomains: r.chance(0.5),
      preload: r.chance(0.5),
      ssl: r.chance(0.5),
      csrf: r.chance(0.5),
    }),
    render: (p) => {
      const warnings: [string, string][] = [];
      if (!p.hsts) warnings.push(['security.W004', '`SECURE_HSTS_SECONDS` is not set (W004)']);
      if (p.hsts && !p.subdomains)
        warnings.push(['security.W005', 'HSTS does not include subdomains (W005)']);
      if (!p.ssl) warnings.push(['security.W008', '`SECURE_SSL_REDIRECT` is not `True` (W008)']);
      if (p.shortKey) warnings.push(['security.W009', 'the `SECRET_KEY` is short (W009)']);
      if (!p.csrf) warnings.push(['security.W016', '`CSRF_COOKIE_SECURE` is not `True` (W016)']);
      if (p.debug) warnings.push(['security.W018', '`DEBUG` is `True` (W018)']);
      if (!p.hosts) warnings.push(['security.W020', '`ALLOWED_HOSTS` is empty (W020)']);
      if (p.hsts && !p.preload)
        warnings.push(['security.W021', '`SECURE_HSTS_PRELOAD` is not `True` (W021)']);
      const settings = [
        `DEBUG=${p.debug ? 'True' : 'False'}`,
        `SECRET_KEY="${p.shortKey ? 'dev' : LONG_KEY}"`,
        `ALLOWED_HOSTS=${p.hosts ? '["shop.example.com"]' : '[]'}`,
        ...(p.hsts ? ['SECURE_HSTS_SECONDS=31536000'] : []),
        ...(p.hsts && p.subdomains ? ['SECURE_HSTS_INCLUDE_SUBDOMAINS=True'] : []),
        ...(p.hsts && p.preload ? ['SECURE_HSTS_PRELOAD=True'] : []),
        ...(p.ssl ? ['SECURE_SSL_REDIRECT=True'] : []),
        ...(p.csrf ? ['CSRF_COOKIE_SECURE=True'] : []),
        SECURITY_MIDDLEWARE,
      ];
      const fixedHsts = p.hsts && p.subdomains && p.preload;
      return {
        interesting: warnings.length >= 2 && warnings.length <= 6,
        code: djangoProgram(
          `from django.core.checks import Tags, run_checks

messages = run_checks(tags=[Tags.security], include_deployment_checks=True)
print(sorted(m.id for m in messages))`,
          { settings },
        ),
        output: pyNames(warnings.map(([id]) => id)),
        why: `Each unsafe setting gives one warning: ${and(warnings.map(([, text]) => text))}.${
          !p.hsts
            ? ' With HSTS off, its subdomain and preload checks are not run.'
            : fixedHsts
              ? ' HSTS is fully configured, so W004, W005 and W021 stay quiet.'
              : ''
        }`,
      };
    },
  }),
  ...generatedOutputs({
    family: 'dj-ops-logging',
    difficulty: 3,
    language: 'python',
    hints: [
      'A logger without its own level uses the nearest configured ancestor’s level (finally the root’s `WARNING`).',
      'A record goes to the handlers of its logger and of every ancestor, unless `propagate` is `False`; ancestor levels do not filter it.',
    ],
    count: 8,
    exclude: [
      'INFO shop.orders: order 7 placed\nWARNING shop.orders: payment slow',
      'payments INFO: charged 20 EUR\npayments INFO: charged 20 EUR',
    ],
    params: (r) => {
      const shop = r.pick(['DEBUG', 'INFO', 'WARNING'] as const);
      const payments = r.chance(0.4) ? r.pick(['DEBUG', 'ERROR'] as const) : undefined;
      const root = r.chance(0.4) ? r.pick(['WARNING', 'ERROR'] as const) : undefined;
      const propagate = root !== undefined && r.chance(0.4) ? false : undefined;
      const messages = r.sample(LOG_MESSAGES, 4);
      const calls: LogCall[] = messages.map((message) => {
        const logger = r.pick(['shop.orders', 'shop.payments', 'shop', 'other']);
        // An unconfigured chain would fall back to Python's stderr "last resort" handler: avoid it.
        const level =
          logger === 'other' && root === undefined
            ? r.pick(['DEBUG', 'INFO'] as const)
            : r.pick(['DEBUG', 'INFO', 'WARNING', 'ERROR'] as const);
        return { logger, level, message };
      });
      return { shop, payments, root, propagate, calls };
    },
    render: ({ shop, payments, root, propagate, calls }) => {
      const configured: Record<string, Level> = {
        shop,
        ...(payments ? { 'shop.payments': payments } : {}),
      };
      const effective = (name: string): [Level, string] => {
        for (let n = name; n; n = n.includes('.') ? n.slice(0, n.lastIndexOf('.')) : '') {
          if (configured[n]) return [configured[n]!, n];
        }
        return [root ?? 'WARNING', 'root'];
      };
      const handlersFor = (name: string): string[] => {
        const chain: string[] = [];
        for (let n = name; n; n = n.includes('.') ? n.slice(0, n.lastIndexOf('.')) : '')
          chain.push(n);
        const out: string[] = [];
        for (const n of chain) {
          if (n === 'shop') {
            out.push('shop');
            if (propagate === false) return out;
          }
        }
        if (root) out.push('root');
        return out;
      };
      const lines: string[] = [];
      const notes: string[] = [];
      let dropped = 0;
      let twice = 0;
      for (const c of calls) {
        const [level, from] = effective(c.logger);
        if (LEVELS[c.level] < LEVELS[level]) {
          dropped++;
          notes.push(
            `"${c.message}" (${c.level}) is dropped: \`${c.logger}\` ${from === c.logger ? `has level ${level}` : `takes ${level} from ${from === 'root' ? 'the root logger' : `\`${from}\``}`}`,
          );
          continue;
        }
        const hs = handlersFor(c.logger);
        hs.forEach(() => lines.push(`${c.level} ${c.logger}: ${c.message}`));
        if (hs.length === 2) twice++;
        notes.push(
          hs.length === 2
            ? `"${c.message}" (${c.level}) is printed twice, by the \`shop\` handler and again by the root handler`
            : `"${c.message}" (${c.level}) is printed once, by the ${hs[0] === 'shop' ? '`shop`' : 'root'} handler`,
        );
      }
      const loggers = [
        `            "shop": {"handlers": ["out"], "level": "${shop}"${propagate === false ? ', "propagate": False' : ''}},`,
        ...(payments ? [`            "shop.payments": {"level": "${payments}"},`] : []),
      ];
      const logging = `LOGGING={
        "version": 1,
        "formatters": {"short": {"format": "{levelname} {name}: {message}", "style": "{"}},
        "handlers": {"out": {"class": "logging.StreamHandler", "stream": "ext://sys.stdout", "formatter": "short"}},${
          root ? `\n        "root": {"handlers": ["out"], "level": "${root}"},` : ''
        }
        "loggers": {
${loggers.join('\n')}
        },
    }`;
      return {
        interesting:
          dropped >= 1 &&
          lines.length >= 2 &&
          (twice > 0 || propagate === false || root === undefined),
        code: djangoProgram(
          `import logging

${calls.map((c) => `logging.getLogger("${c.logger}").${c.level.toLowerCase()}("${c.message}")`).join('\n')}`,
          { settings: [logging] },
        ),
        output: lines.join('\n'),
        why: `A record is created only if its level reaches the logger's effective level, then it is handled by every handler up the hierarchy${propagate === false ? ' (here `shop` has `"propagate": False`, so records stop there)' : ''}; levels of ancestors are not checked again. ${notes.map((n) => n.charAt(0).toUpperCase() + n.slice(1)).join('. ')}.`,
      };
    },
  }),
];
