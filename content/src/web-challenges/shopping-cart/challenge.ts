import type { WebChallengeSource, WebImplementationGuide, WebTest } from '@pracstack/content-model';
import { angularImplementation } from '../angular';
import { challengeDir, readMutants, type Mutant } from '../helpers';
import { topics } from '../references/angular';
import { button, click, items, see, step, testId, text, uiTest } from '../ui';

/**
 * Shopping Cart (Angular, easy): signals, computed values and template events.
 * No API: the products are data in the application, so the assignment is about
 * state, derived values and the template.
 */
const dir = challengeDir(import.meta.url);

const PRODUCTS = items('Products');
const CART = items('Cart');
const add = (name: string) => click(button(`Add ${name} to cart`));
const lineOf = (name: string, quantity: number) => `${name}\\s*×\\s*${quantity}\\b`;

const visibleTests: readonly WebTest[] = [
  uiTest('shows-products', 'products', 'The product list shows every product with its price', [
    step(
      undefined,
      see.count(PRODUCTS, 4, 'four products are listed'),
      see.texts(PRODUCTS, {
        includes: ['Desk lamp', '$24.00', 'Notebook', '$4.50', 'Ergonomic chair', '$189.99'],
      }),
      see.visible(button('Add Desk lamp to cart')),
    ),
  ]),
  uiTest('adds-to-cart', 'cart', 'Adding a product shows a cart line and updates the totals', [
    step(
      add('Desk lamp'),
      see.texts(CART, {
        someMatch: [lineOf('Desk lamp', 1)],
        says: 'the cart shows “Desk lamp × 1”',
      }),
      see.text(testId('item-count'), { equals: '1' }),
      see.text(testId('subtotal'), { equals: '$24.00' }),
    ),
  ]),
  uiTest(
    'changes-quantity',
    'quantities',
    'Increase and Decrease change the quantity and the subtotal',
    [
      step(add('Notebook')),
      step(
        click(button('Increase Notebook')),
        see.texts(CART, { someMatch: [lineOf('Notebook', 2)] }),
        see.text(testId('subtotal'), { equals: '$9.00' }),
      ),
      step(click(button('Increase Notebook'))),
      step(
        click(button('Decrease Notebook')),
        see.texts(CART, { someMatch: [lineOf('Notebook', 2)] }),
        see.text(testId('item-count'), { equals: '2' }),
      ),
    ],
  ),
  uiTest('removes-product', 'remove', 'Remove takes the whole line out of the cart', [
    step(add('Desk lamp')),
    step(add('Notebook')),
    step(
      click(button('Remove Desk lamp')),
      see.texts(CART, { notContains: 'Desk lamp', says: 'Desk lamp is no longer in the cart' }),
      see.texts(CART, { someMatch: [lineOf('Notebook', 1)] }),
      see.text(testId('subtotal'), { equals: '$4.50' }),
    ),
  ]),
  uiTest(
    'empty-cart',
    'empty',
    'An empty cart says so, and the message goes away when something is added',
    [
      step(
        undefined,
        see.visible(text('Your cart is empty')),
        see.text(testId('item-count'), { equals: '0' }),
        see.text(testId('subtotal'), { equals: '$0.00' }),
      ),
      step(add('Notebook'), see.hidden(text('Your cart is empty'))),
    ],
  ),
];

const hiddenTests: readonly WebTest[] = [
  uiTest('same-product-twice', 'cart', 'Adding the same product twice increases its quantity', [
    step(add('Desk lamp')),
    step(
      add('Desk lamp'),
      see.count(CART, 1),
      see.texts(CART, { someMatch: [lineOf('Desk lamp', 2)] }),
      see.text(testId('subtotal'), { equals: '$48.00' }),
    ),
  ]),
  uiTest('decrease-to-zero', 'quantities', 'Decreasing a quantity of one removes the line', [
    step(add('Notebook')),
    step(add('Desk lamp')),
    step(
      click(button('Decrease Notebook')),
      see.count(CART, 1),
      see.texts(CART, { notContains: 'Notebook' }),
      see.text(testId('item-count'), { equals: '1' }),
    ),
    step(click(button('Decrease Desk lamp')), see.visible(text('Your cart is empty'))),
  ]),
  uiTest('mixed-totals', 'totals', 'Totals add every line’s price times its quantity', [
    step(add('Ergonomic chair')),
    step(add('Gel pens (pack of 10)')),
    step(add('Gel pens (pack of 10)')),
    step(add('Gel pens (pack of 10)')),
    step(
      add('Notebook'),
      see.text(testId('item-count'), { equals: '5' }),
      see.text(testId('subtotal'), { equals: '$218.46' }),
      see.texts(CART, { someMatch: [lineOf('Gel pens \\(pack of 10\\)', 3), '\\$23\\.97'] }),
    ),
  ]),
  uiTest('order-and-remove', 'remove', 'Lines keep their order; removing one keeps the others', [
    step(add('Notebook')),
    step(add('Ergonomic chair')),
    step(add('Desk lamp')),
    step(
      click(button('Remove Ergonomic chair')),
      see.texts(CART, { inOrder: ['Notebook', 'Desk lamp'] }),
      see.text(testId('subtotal'), { equals: '$28.50' }),
    ),
  ]),
  uiTest('remove-many', 'remove', 'Remove takes out a line whatever its quantity', [
    step(add('Desk lamp')),
    step(click(button('Increase Desk lamp'))),
    step(click(button('Increase Desk lamp'))),
    step(
      click(button('Remove Desk lamp')),
      see.visible(text('Your cart is empty')),
      see.text(testId('item-count'), { equals: '0' }),
      see.noErrors(),
    ),
  ]),
];

const guide: WebImplementationGuide = {
  modes: ['guided', 'interview', 'open'],
  tasks: [
    {
      id: 'show-products',
      title: 'Show the products',
      description:
        'List every product with its name, its price and an Add button, using `@for` over `products`.',
      file: 'src/app/cart/cart.html',
      region: 'product-list',
      acceptance: [
        'Each of the 4 products is a list item with its name and price, e.g. “Desk lamp $24.00”.',
        'Each item has a button whose accessible name is “Add <name> to cart”.',
      ],
      concepts: ['@for and track', 'interpolation', 'attribute binding'],
      hints: [
        'Repeat one `<li>` per product with the built-in `@for` block, and give the loop a `track` expression so Angular can tell the items apart.',
        '`@for (product of products; track product.id) { … }`; show the price with `{{ formatPrice(product.priceCents) }}`; the label comes from `[attr.aria-label]`.',
        'Inside the loop: a `<span>` with the name, one with the price, and `<button type="button" [attr.aria-label]="\'Add \' + product.name + \' to cart\'" (click)="add(product)">Add</button>`.',
      ],
      references: ['ng-for', 'ng-attribute-binding', 'ng-event-binding', 'project-format-price'],
      verifiedBy: ['shows-products'],
    },
    {
      id: 'cart-state',
      title: 'Keep the cart in a signal',
      description:
        'The cart is a writable signal of `CartLine[]` (provided). Every change creates a new array: never push into the current one.',
      file: 'src/app/cart/cart.ts',
      region: 'state',
      acceptance: [
        'The cart starts empty.',
        'Changes go through `lines.update(…)` or `lines.set(…)`.',
      ],
      concepts: ['signal', 'immutable updates'],
      hints: [
        'A signal only notices a new value: changing the array it already holds does not update the page.',
        'Keep `signal<readonly CartLine[]>([])`; in the methods, use `this.lines.update((lines) => …)` and return a new array.',
        'The provided declaration is already correct: the work is in the methods below.',
      ],
      references: ['ng-signal', 'ng-signal-update'],
      verifiedBy: ['empty-cart', 'hidden:empty'],
    },
    {
      id: 'add-to-cart',
      title: 'Add products to the cart',
      description:
        'Implement `add(product)`: a new line with quantity 1, or one more of the line that already has the product.',
      file: 'src/app/cart/cart.ts',
      region: 'add',
      acceptance: [
        'Adding a product shows “<name> × 1” in the cart.',
        'Adding it again shows “<name> × 2” (still one line).',
      ],
      concepts: ['signal update', 'immutable array updates'],
      hints: [
        'Two cases: the product is already in a line (replace that line with a copy whose quantity is one higher) or it is not (append a new line).',
        '`lines.some(…)` tells you which case; `lines.map(…)` builds the updated array; `[...lines, { product, quantity: 1 }]` appends.',
        'In `this.lines.update((lines) => …)`: `lines.some((l) => l.product.id === product.id) ? lines.map(…) : [...lines, …]`.',
      ],
      references: ['ng-signal-update', 'ts-array-immutable'],
      verifiedBy: ['adds-to-cart', 'hidden:cart'],
      requires: ['show-cart-lines'],
    },
    {
      id: 'show-cart-lines',
      title: 'Show the cart lines',
      description:
        'In the cart list, show one item per line: “<name> × <quantity>”, the line total, and the Increase, Decrease and Remove buttons.',
      file: 'src/app/cart/cart.html',
      region: 'cart-lines',
      acceptance: [
        'Each line reads like “Desk lamp × 2 $48.00”.',
        'Its buttons are named “Increase <name>”, “Decrease <name>” and “Remove <name>”.',
      ],
      concepts: ['@for over a signal', 'event binding'],
      hints: [
        'Loop over the signal’s value: call it (`lines()`) in the template.',
        '`@for (line of lines(); track line.product.id)`; the line total is `formatPrice(line.product.priceCents * line.quantity)`.',
        'Each button: `<button type="button" [attr.aria-label]="\'Increase \' + line.product.name" (click)="increase(line.product.id)">+</button>` (and the same for Decrease and Remove).',
      ],
      references: ['ng-for', 'ng-event-binding', 'ng-attribute-binding'],
      verifiedBy: ['adds-to-cart'],
      requires: ['add-to-cart'],
    },
    {
      id: 'change-quantities',
      title: 'Change quantities',
      description:
        'Implement `increase(id)` and `decrease(id)`. Decreasing a quantity of 1 removes the line.',
      file: 'src/app/cart/cart.ts',
      region: 'quantities',
      acceptance: [
        'Increase adds one; Decrease takes one away.',
        'At quantity 1, Decrease removes the line.',
      ],
      concepts: ['map and filter', 'immutable updates'],
      hints: [
        'Change only the matching line, and keep the others as they are. For Decrease, drop the lines that reach zero.',
        '`lines.map(…)` with a spread copy `{ ...l, quantity: l.quantity + 1 }`, then `.filter((l) => l.quantity > 0)` for Decrease.',
        '`this.lines.update((lines) => lines.map((l) => (l.product.id === productId ? { ...l, quantity: l.quantity - 1 } : l)).filter(…))`.',
      ],
      references: ['ng-signal-update', 'ts-array-immutable'],
      verifiedBy: ['changes-quantity', 'hidden:quantities'],
      requires: ['add-to-cart', 'show-cart-lines'],
    },
    {
      id: 'remove-from-cart',
      title: 'Remove products',
      description: 'Implement `remove(id)`: the line goes away, whatever its quantity.',
      file: 'src/app/cart/cart.ts',
      region: 'remove',
      acceptance: ['Remove takes the line out of the cart; the other lines stay, in order.'],
      concepts: ['filter', 'immutable updates'],
      hints: [
        'Keep every line except the product’s.',
        '`Array.prototype.filter` returns a new array without changing the old one.',
        '`this.lines.update((lines) => lines.filter((l) => l.product.id !== productId))`.',
      ],
      references: ['ng-signal-update', 'ts-array-immutable'],
      verifiedBy: ['removes-product', 'hidden:remove'],
      requires: ['add-to-cart', 'show-cart-lines'],
    },
    {
      id: 'totals',
      title: 'Calculate the totals',
      description:
        'Make `itemCount` the sum of the quantities and `subtotalCents` the sum of price × quantity, both as `computed` values of `lines`.',
      file: 'src/app/cart/cart.ts',
      region: 'totals',
      acceptance: [
        'An empty cart shows 0 items and $0.00.',
        'Three gel pen packs and a chair show 4 items and $213.96.',
      ],
      concepts: ['computed', 'reduce'],
      hints: [
        'Totals are derived from the cart: compute them from `lines()` instead of storing them.',
        '`computed(() => …)` recalculates when `lines` changes; `Array.prototype.reduce` adds up the lines.',
        '`computed(() => this.lines().reduce((sum, l) => sum + l.quantity, 0))`, and the same with `l.product.priceCents * l.quantity`.',
      ],
      references: ['ng-computed', 'ts-array-reduce'],
      verifiedBy: ['adds-to-cart', 'empty-cart', 'hidden:totals'],
      requires: ['add-to-cart', 'show-cart-lines'],
    },
    {
      id: 'empty-cart',
      title: 'Show an empty cart',
      description: 'When there are no lines, the cart list shows one item: “Your cart is empty”.',
      file: 'src/app/cart/cart.html',
      region: 'cart-lines',
      acceptance: ['The message shows at first and after the last line is removed, and only then.'],
      concepts: ['@empty'],
      hints: [
        'The `@for` block has a companion for “no items”.',
        '`@for (…) { … } @empty { … }`.',
        '`} @empty { <li class="muted">Your cart is empty</li> }`.',
      ],
      references: ['ng-for'],
      verifiedBy: ['empty-cart', 'hidden:empty'],
    },
  ],
  references: topics(
    'ng-for',
    'ng-signal',
    'ng-signal-update',
    'ng-computed',
    'ng-event-binding',
    'ng-attribute-binding',
    'ts-array-immutable',
    'ts-array-reduce',
  ).concat([
    {
      id: 'project-format-price',
      title: 'formatPrice(cents)',
      source: 'project',
      section: 'Provided code',
      summary:
        'Formats a price in cents as US dollars. The component exposes it to the template as `formatPrice`.',
      signatures: ['formatPrice(cents: number): string'],
      example: "formatPrice(2400) // '$24.00'",
    },
  ]),
};

export const source: WebChallengeSource = {
  challenge: {
    id: 'shopping-cart',
    version: 1,
    title: 'Build a Shopping Cart',
    summary:
      'Keep a cart in a signal: add products, change quantities, remove lines, and derive the totals with computed values.',
    difficulty: 'easy',
    category: 'frontend',
    stack: 'frontend',
    frontend: { mockApi: { basePath: '/api', collections: [] } },
    estimatedMinutes: 40,
    access: 'free',
    competencies: ['angular', 'angular-signals', 'frontend-state'],
    prerequisiteSkills: ['angular/ng-signals', 'angular/ng-for-track', 'angular/ng-event-binding'],
    objectives: [
      'Hold UI state in a writable signal and update it immutably.',
      'Derive totals with computed signals instead of storing them.',
      'Render lists with @for, track and @empty, and handle clicks with event bindings.',
    ],
    learning: {
      primary: ['signal updates', 'computed values', '@for / @empty', 'event binding'],
      supporting: ['array map / filter / reduce', 'attribute binding for accessible names'],
      provided: [
        'Product data and the CartLine model',
        'Price formatting (formatPrice)',
        'The page, the cart’s layout and its styles',
        'Angular workspace, bootstrap and build configuration',
      ],
      extensions: ['Persist the cart in localStorage', 'A quantity input instead of buttons'],
    },
    instructions: [
      {
        kind: 'paragraph',
        text: 'Northwind Office Supplies wants a cart on its order page. The page and the product data are ready; you build the cart behavior in `src/app/cart/cart.ts` and its template `src/app/cart/cart.html`.',
      },
      {
        kind: 'list',
        items: [
          'List the products with an **Add** button each (accessible name “Add <name> to cart”).',
          'The cart shows one line per product: “<name> × <quantity>”, the line total, and buttons named “Increase <name>”, “Decrease <name>” and “Remove <name>”.',
          'Adding a product already in the cart adds one to its quantity. Decreasing a quantity of 1 removes the line.',
          'The totals under the cart (already in the template) show the number of items and the subtotal.',
          'An empty cart shows “Your cart is empty”.',
        ],
      },
      {
        kind: 'paragraph',
        text: 'Run the tests to build the app, see it in the preview and check your work. Styling is up to you and is not graded.',
      },
    ],
    endpoints: [],
    hints: [
      'Never change the array inside the signal: create a new one, so Angular sees the change.',
      'Totals are `computed` from the lines; they never need their own state.',
    ],
    visibleTests,
  },
  hiddenTests,
  implementations: [
    angularImplementation(dir, {
      status: 'available',
      database: 'none',
      editable: ['src/app/cart/cart.ts', 'src/app/cart/cart.html', 'src/app/cart/cart.css'],
      entryFile: 'src/app/cart/cart.ts',
      guide,
    }),
  ],
};

export const mutants: readonly Mutant[] = readMutants(dir, 'angular');
