import type { LessonSource } from '@pracstack/content-model';
import { css, doc, fragment, html } from '../helpers';

export const cssLessons: readonly LessonSource[] = [
  {
    skillId: 'css-selectors',
    version: 1,
    versions: 'CSS Selectors Level 4 as supported by current browsers (including `:has()`)',
    summary:
      'Selectors decide which elements a rule styles: by type, class, id or attribute, by position in the tree, by what they contain, or as generated pseudo-elements.',
    objectives: [
      'Write type, class, id, attribute and universal selectors, and combine them into selector lists.',
      'Use the descendant, child, next-sibling and subsequent-sibling combinators correctly.',
      'Predict what `:first-child`, `:first-of-type` and `:nth-child()` match in mixed markup.',
      'Filter with `:not()` and select parents or earlier elements with `:has()`.',
      'Generate content with `::before` and `::after`, and avoid the rules that silently drop a selector.',
    ],
    introduction: [
      {
        kind: 'paragraph',
        text: 'Every CSS rule starts with a selector. The browser tests each element against it, and the declarations apply to every element that matches. Selectors are built from simple parts (`p`, `.price`, `#cart`, `[disabled]`, `:hover`) that are chained together with no space to narrow the match, and joined by combinators to describe relationships in the tree.',
      },
      {
        kind: 'code',
        caption:
          'Reading selectors from right to left: the last part names the element being styled.',
        code: css(`p { }                 /* every <p> */
.price { }            /* every element whose class list contains "price" */
#cart { }             /* the element with id="cart" */
a.button { }          /* <a> elements that also have the class "button" */
.card .price { }      /* .price anywhere inside a .card */
h2, h3 { }            /* a selector list: every <h2> and every <h3> */
input[type="email"] { }  /* inputs whose type attribute is exactly "email" */`),
      },
      {
        kind: 'paragraph',
        text: 'The most useful habit is to read a selector from its right end. `.card .price` styles `.price` elements, and only then asks whether one of their ancestors is a `.card`. The same reading explains why `:has()` is special: it is the one selector that styles an element based on what comes after or inside it.',
      },
      {
        kind: 'note',
        tone: 'tip',
        text: 'Chaining without a space means "the same element": `.btn.primary` needs both classes on one element. With a space, `.btn .primary` means a `.primary` inside a `.btn`. One character changes the meaning completely.',
      },
    ],
    concepts: [
      {
        term: 'Simple selectors',
        text: 'A type selector (`li`) matches elements by name, a class selector (`.tag`) any element whose class list contains that word, an id selector (`#search`) the element with that id, and `*` every element. A selector list (`a, b`) applies the rule to elements that match any of its entries.',
      },
      {
        term: 'Combinators',
        text: 'A space is the descendant combinator (at any depth), `>` the child combinator (direct children only), `+` the next-sibling combinator (the immediately following sibling) and `~` the subsequent-sibling combinator (any later sibling with the same parent). Siblings must share a parent: an element nested one level deeper is never a sibling.',
      },
      {
        term: 'Attribute selectors',
        text: '`[attr]` tests presence, `[attr="v"]` the exact whole value, `[attr^="v"]` a prefix, `[attr$="v"]` a suffix, `[attr*="v"]` a substring and `[attr~="v"]` one word of a space-separated list. `[class="tag"]` compares the entire class attribute, so it fails on `class="tag new"`, while `.tag` matches.',
      },
      {
        term: 'Structural pseudo-classes',
        text: '`:first-child`, `:last-child` and `:nth-child(An+B)` count all siblings, whatever their type, and the rest of the selector must still match. `:first-of-type` and `:nth-of-type()` count only siblings with the same element name. `:nth-child(2 of .item)` counts only siblings matching `.item`.',
      },
      {
        term: '`:not()` and `:has()`',
        text: '`:not(X)` matches elements that do not match `X`. `:has(X)` matches an element when `X` matches relative to it: a descendant by default, a direct child with `:has(> X)`, or a following sibling with `:has(+ X)`. The element with `:has()` is the one styled, not the one inside.',
      },
      {
        term: 'Pseudo-elements',
        text: '`::before` and `::after` insert a generated box as the first or last child of an element, but only when `content` is set (an empty string is enough). `::marker` styles list bullets, `::placeholder` placeholder text and `::selection` selected text. Write them with two colons; the one-colon forms `:before` and `:after` survive only for compatibility.',
      },
      {
        term: 'Invalid selectors drop the rule',
        text: 'If any entry in a selector list is invalid (a typo, or a pseudo-class a browser does not know), the whole rule is ignored. `:is()` and `:where()` are the exception: their arguments form a forgiving list that skips invalid entries.',
      },
    ],
    syntax: [
      {
        title: 'An+B in `:nth-child()`',
        code: fragment(
          'css',
          `li:nth-child(3)        /* the third child */
li:nth-child(odd)      /* 1, 3, 5, ...  same as 2n+1 */
li:nth-child(even)     /* 2, 4, 6, ...  same as 2n */
li:nth-child(3n)       /* 3, 6, 9, ... */
li:nth-child(-n + 3)   /* the first three */
li:nth-child(n + 4)    /* the fourth and after */`,
        ),
        text: '`n` runs through 0, 1, 2, and so on; positions start at 1, so results of 0 or less match nothing.',
      },
    ],
    examples: [
      {
        title: 'Four combinators on the same markup',
        goal: 'Predict which paragraphs each combinator selects.',
        code: html(`<section class="faq">
  <h3>Delivery</h3>
  <p>Orders ship within two days.</p>
  <p>Tracking arrives by email.</p>
  <aside><p>Holidays can add a day.</p></aside>
</section>

<!--
  .faq p   -> all three paragraphs
  .faq > p -> "Orders ship..." and "Tracking arrives..."
  h3 + p   -> "Orders ship..." only
  h3 ~ p   -> "Orders ship..." and "Tracking arrives..."
-->`),
        steps: [
          'The descendant combinator reaches the paragraph inside `<aside>` as well, at any depth.',
          'The child combinator stops at direct children of the section, so the nested paragraph is excluded.',
          '`h3 + p` needs the paragraph to come immediately after the heading; the second paragraph follows another paragraph.',
          '`h3 ~ p` accepts any later sibling. The paragraph in `<aside>` is a child of the aside, not a sibling of the heading.',
        ],
      },
      {
        title: 'Counting children in mixed markup',
        goal: 'See the difference between counting all children and counting one type.',
        code: html(`<div class="gallery">
  <h3>Spring market</h3>
  <img src="stall.jpg" alt="A flower stall">
  <img src="bread.jpg" alt="Loaves on a table">
  <img src="crowd.jpg" alt="Shoppers in the square">
</div>

<!--
  .gallery img:first-of-type    -> stall.jpg
  .gallery img:first-child      -> nothing (the h3 is the first child)
  .gallery img:last-child       -> crowd.jpg
  .gallery img:nth-child(odd)   -> bread.jpg (child 3; child 1 is the h3)
  .gallery img:nth-of-type(odd) -> stall.jpg and crowd.jpg
-->`),
        steps: [
          '`:first-child` asks "is this element child number 1?". Child 1 is the heading, which is not an `img`, so nothing matches.',
          '`:first-of-type` only counts `img` siblings, so the first image matches.',
          'Child positions are 1 (heading), 2, 3 and 4 (images). `:nth-child(odd)` picks positions 1 and 3, and only position 3 is an image.',
          'When the markup may gain a heading, a caption or an ad, the `-of-type` forms or `:nth-child(odd of img)` keep the intent.',
        ],
      },
      {
        title: 'Styling by content and by exclusion',
        goal: 'Use `:has()` and `:not()` instead of extra classes.',
        code: css(`/* A card that contains an image gets a two-column layout */
.card:has(img) {
  display: grid;
  grid-template-columns: 8rem 1fr;
}

/* A row whose own input is invalid after the user edited it */
.form-row:has(> input:user-invalid) {
  border-inline-start: 3px solid crimson;
}

/* A divider between items, but not after the last one */
.menu li:not(:last-child) {
  border-block-end: 1px solid #ddd;
}

/* External links get an arrow */
a[href^="https://"]:not([href^="https://riverside.example"])::after {
  content: " ↗";
}`),
        steps: [
          '`.card:has(img)` styles the card itself, a parent selector that CSS lacked before `:has()`.',
          '`:has(> input:user-invalid)` limits the test to direct children, so an invalid input in a nested group does not count.',
          '`:not(:last-child)` avoids the common pattern of adding a border to everything and then removing it from the last item.',
          'The last rule combines a prefix attribute test, an exclusion and a pseudo-element; without the `content` declaration no arrow would appear.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'A `::before` or `::after` that never appears',
        text: 'The generated box exists only when `content` has a value other than `none` or `normal`. For a purely decorative shape, set `content: ""` and size it, remembering that the box is inline unless you change `display`.',
        wrong: fragment(
          'css',
          `.status::before { width: 0.5rem; height: 0.5rem; background: green; }`,
        ),
        right: fragment(
          'css',
          `.status::before {
  content: "";
  display: inline-block;
  width: 0.5rem;
  height: 0.5rem;
  background: green;
}`,
        ),
      },
      {
        title: 'One bad selector silently kills a whole list',
        text: 'A typo or an unsupported pseudo-class in one entry of `a, b, c` drops the rule for all of them. Split risky selectors into separate rules, or wrap the list in `:is()`, which skips the invalid entry.',
        wrong: fragment('css', `input:focus, input:focsu-visible { outline: 2px solid; }`),
        right: fragment('css', `:is(input:focus, input:focsu-visible) { outline: 2px solid; }`),
      },
      {
        title: 'Expecting `:nth-child()` to count only matching elements',
        text: '`.item:nth-child(2)` means "the second child, if it is also an `.item`", not "the second `.item`". Use `:nth-child(2 of .item)` to count only items.',
      },
      {
        title: 'Testing classes with an exact attribute match',
        text: '`[class="tag"]` compares the whole attribute, so adding a second class breaks it. Use `.tag` (or `[class~="tag"]`) to test for one class among several.',
      },
      {
        title: 'Reading a space as "and"',
        text: '`.btn .primary` matches a `.primary` inside a `.btn`. To require both classes on the same element, write them together: `.btn.primary`.',
      },
    ],
    api: [
      { name: 'A B', signature: '.card p', summary: 'Descendant: `B` anywhere inside `A`.' },
      { name: 'A > B', signature: 'ul > li', summary: 'Child: `B` directly inside `A`.' },
      { name: 'A + B', signature: 'h2 + p', summary: 'Next sibling: `B` immediately after `A`.' },
      { name: 'A ~ B', signature: 'h2 ~ p', summary: 'Subsequent sibling: any `B` after `A`.' },
      {
        name: 'Attribute operators',
        signature: '[a] [a="v"] [a^="v"] [a$="v"] [a*="v"] [a~="v"]',
        summary: 'Presence, exact value, prefix, suffix, substring, one word in a list.',
      },
      {
        name: ':nth-child()',
        signature: ':nth-child(An+B [of S])',
        summary: 'Position among all siblings, or among siblings matching `S`.',
      },
      {
        name: ':has()',
        signature: ':has(X) | :has(> X) | :has(+ X)',
        summary: 'Matches an element by its descendants, children or following siblings.',
      },
      {
        name: ':not()',
        signature: ':not(X, Y)',
        summary: 'Matches elements that match none of the arguments.',
      },
      {
        name: '::before / ::after',
        signature: 'el::before { content: "" }',
        summary: 'Generated first and last child boxes; require `content`.',
      },
    ],
    patterns: [
      {
        title: 'State from the DOM, not from extra classes',
        text: 'Attribute and state selectors such as `[aria-expanded="true"]`, `[aria-current="page"]`, `:disabled` or `:checked` style components from the state they already expose for accessibility. Script then only updates the attribute, and the styling can never drift out of sync with it.',
      },
      {
        title: 'Parent-aware layouts with `:has()`',
        text: 'Layouts that depend on content, such as a card with or without a media slot, or a form group containing an invalid field, used to need a class set by script. `:has()` expresses them directly in CSS.',
      },
    ],
    docs: [
      doc('MDN: CSS selectors', 'https://developer.mozilla.org/en-US/docs/Web/CSS/CSS_selectors'),
      doc(
        'MDN: Attribute selectors',
        'https://developer.mozilla.org/en-US/docs/Web/CSS/Attribute_selectors',
      ),
      doc('MDN: :nth-child()', 'https://developer.mozilla.org/en-US/docs/Web/CSS/:nth-child'),
      doc('MDN: :has()', 'https://developer.mozilla.org/en-US/docs/Web/CSS/:has'),
    ],
  },
  {
    skillId: 'css-cascade',
    version: 1,
    versions: 'CSS Cascading and Inheritance Level 5 (cascade layers), current browsers',
    summary:
      'When several declarations set the same property on an element, the cascade picks one by importance, inline styles, layers, specificity and order; inheritance fills in properties nothing sets.',
    objectives: [
      'List the steps the cascade uses to choose between competing declarations, in order.',
      'Calculate the specificity of a selector, including `:is()`, `:not()` and `:where()`.',
      'Explain where inline styles and `!important` sit, and why `!important` is a last resort.',
      'Organize styles with `@layer` and predict how layers interact with specificity.',
      'Tell inherited properties from non-inherited ones and use `inherit`, `initial`, `unset` and `revert` deliberately.',
    ],
    introduction: [
      {
        kind: 'paragraph',
        text: 'An element is usually matched by many rules, from the browser’s default style sheet, from your own files and sometimes from a `style` attribute. For each property, the cascade sorts all declarations that apply and picks a single winner. Knowing the sort order is the difference between fixing a style in one line and adding `!important` until something gives way.',
      },
      {
        kind: 'list',
        items: [
          'Origin and importance: browser defaults, then author styles; `!important` declarations form separate, stronger groups.',
          'Element-attached styles: a declaration in the `style` attribute beats any selector-based declaration of the same importance.',
          'Cascade layers: for normal declarations, a later layer beats an earlier one, and styles outside any layer beat all layers.',
          'Specificity: the more specific selector wins.',
          'Order of appearance: the declaration that comes last wins, counting across all style sheets in the order they load.',
        ],
      },
      {
        kind: 'paragraph',
        text: 'Each step is consulted only if the previous ones tie. So specificity never matters between a normal and an `!important` declaration, and order of appearance never matters between selectors of different specificity.',
      },
      {
        kind: 'note',
        tone: 'warning',
        text: 'The cascade compares only declarations that target the element itself. A value an element inherits from its parent is used only when nothing at all sets that property on the element, so even the browser’s default style sheet beats it.',
      },
    ],
    concepts: [
      {
        term: 'Specificity',
        text: 'Specificity is three counts compared left to right: ids; classes, attribute selectors and pseudo-classes; then type selectors and pseudo-elements. The universal selector `*` and combinators count nothing. One class, `(0, 1, 0)`, beats any number of type selectors, such as `(0, 0, 6)`, because columns are compared, not totals.',
        code: fragment(
          'css',
          `li                    /* (0, 0, 1) */
nav li a              /* (0, 0, 3) */
.tag                  /* (0, 1, 0) */
a.tag:hover           /* (0, 2, 1) */
input[type="search"]  /* (0, 1, 1) */
#search .icon         /* (1, 1, 0) */
ul li::marker         /* (0, 0, 3) */`,
        ),
      },
      {
        term: '`:is()`, `:not()`, `:has()` and `:where()`',
        text: '`:is()`, `:not()` and `:has()` add the specificity of their most specific argument, whichever argument actually matched. `:where()` always adds zero, which makes it the tool for defaults that should be easy to override.',
      },
      {
        term: 'Inline styles',
        text: 'A normal declaration in a `style` attribute beats every normal declaration from a style sheet, regardless of specificity. It loses to an `!important` declaration in a style sheet.',
      },
      {
        term: '`!important`',
        text: 'Important declarations are sorted above all normal ones. Among important declarations the usual steps resume: specificity, then order. Because the only way to beat it is another `!important`, it tends to spread; reserve it for utilities that must always win and for overriding third-party code you cannot change.',
      },
      {
        term: 'Cascade layers',
        text: '`@layer reset, components, utilities;` fixes the order of named layers up front. For normal declarations a later layer wins whatever the specificity, and unlayered styles beat every layer. For `!important` declarations the order flips: earlier layers win, and layered important styles beat unlayered ones.',
      },
      {
        term: 'Inheritance',
        text: 'Text-related properties such as `color`, `font-family`, `font-size`, `line-height`, `text-align` and `visibility` are inherited by default. Box properties such as `margin`, `padding`, `border`, `background` and `width` are not. Any declaration that matches the element, however weak, beats an inherited value.',
      },
      {
        term: 'Shorthands reset their longhands',
        text: 'A shorthand sets every property it covers. `background: white` also resets `background-image`, `background-position` and the rest to their initial values; `font: 1rem serif` resets `font-weight` and `line-height`. Use the longhand to change a single aspect.',
      },
    ],
    syntax: [
      {
        title: 'Declaring and filling layers',
        code: fragment(
          'css',
          `@layer reset, components, utilities;   /* order: first listed loses */

@layer components {
  .tab { padding: 0.5rem 1rem; }
}

@import url("vendor.css") layer(components);`,
        ),
      },
    ],
    examples: [
      {
        title: 'Finding the winning rule',
        goal: 'Work out the color of a link that several rules target.',
        code: html(`<style>
  aside a { color: gray; }            /* (0, 0, 2) */
  .sidebar .cta { color: green; }     /* (0, 2, 0) */
  #promo a { color: purple; }         /* (1, 0, 1) */
  a.cta { color: orange; }            /* (0, 1, 1), last in the file */
</style>

<aside id="promo" class="sidebar">
  <a class="cta" href="/join">Join today</a>
</aside>`),
        steps: [
          'All four declarations are normal and come from the same style sheet, with no layers, so specificity decides.',
          'Compare the id column first: only `#promo a` has an id, so it wins with purple.',
          'Being last in the file does not help `a.cta`: order of appearance is only a tie-breaker between equal specificities.',
          'If `a.cta` used `color: orange !important`, it would win instead, because importance is checked before specificity.',
        ],
      },
      {
        title: 'Why a link ignores its parent’s color',
        goal: 'Make links inside an alert use the alert’s text color.',
        code: css(`.alert {
  color: darkred;
  border: 1px solid currentColor;
}

/* Without this rule, links inside .alert stay the browser's link blue */
.alert a {
  color: inherit;
}`),
        steps: [
          'The browser’s default style sheet sets a color on links, which is a declaration that targets the link itself.',
          'An inherited value is used only when no declaration targets the element, so the dark red from `.alert` never reaches the link.',
          '`color: inherit` is an explicit declaration that asks for the parent’s value, so the link follows the alert.',
          '`border` is not inherited, which is why the alert’s border does not appear around the link too.',
        ],
      },
      {
        title: 'Layers beat specificity',
        goal: 'Predict a button’s padding and background when layers and unlayered styles mix.',
        code: css(`@layer reset, components, utilities;

@layer components {
  .button { padding: 0.5rem 1rem; background: steelblue; }
}

@layer utilities {
  .p-0 { padding: 0; }
}

/* Unlayered */
button { background: gray; }

/* <button class="button p-0">Save</button>:
   padding 0 (utilities is a later layer than components)
   background gray (unlayered beats every layer, despite lower specificity) */`),
        steps: [
          '`.button` and `.p-0` have equal specificity, but layer order is checked first: `utilities` comes after `components`, so padding is 0.',
          'The unlayered `button` rule has lower specificity than `.button`, yet it wins, because unlayered normal styles sit above all layers.',
          'This is why a design system can put its components in a layer: application code overrides them without fighting specificity.',
          'With `!important` on both sides the result would flip: important styles in earlier layers win.',
        ],
      },
      {
        title: 'Defaults that are easy to override',
        goal: 'Write library defaults that any application rule can beat.',
        code: css(`/* Library */
:where(.tabs) :where(button) {
  color: #333;
  background: none;
}

/* Application */
button {
  color: navy;
}`),
        steps: [
          'Everything inside `:where()` counts zero, so the library rule has specificity (0, 0, 0).',
          'The application’s plain `button` rule, (0, 0, 1), wins without `!important` or extra classes.',
          'Written as `.tabs button`, the library rule would be (0, 1, 1) and the application would need a more specific selector to override it.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Expecting the later rule to win',
        text: 'Order only breaks ties. A rule further down the file, or in a style sheet loaded later, loses to any earlier rule with higher specificity. Check specificity (the browser’s developer tools show it) before moving rules around.',
      },
      {
        title: 'Fixing overrides with `!important`',
        text: 'Adding `!important` makes the next override need `!important` too, and then a more specific selector on top of that. Lower the specificity of the rule you are fighting instead (replace an id with a class, or wrap defaults in `:where()`), or use layers.',
      },
      {
        title: 'Thinking longer selectors are stronger',
        text: '`main section article ul li a` is (0, 0, 6) and loses to a single `.link`, (0, 1, 0). Specificity compares the id column, then the class column, then the type column; it never adds them up.',
      },
      {
        title: 'Resetting a longhand with a shorthand',
        text: 'A later `background` or `font` shorthand silently resets the parts you did not mention, so an image or a weight set earlier disappears.',
        wrong: fragment(
          'css',
          `.hero { background-image: url(waves.svg); }
.hero.dark { background: #111; }  /* the image is gone */`,
        ),
        right: fragment(
          'css',
          `.hero { background-image: url(waves.svg); }
.hero.dark { background-color: #111; }`,
        ),
      },
      {
        title: 'Using `initial` to mean "the parent’s value"',
        text: '`initial` is the property’s initial value from the specification (for `color`, typically black; for `display`, `inline`), not the inherited one. Use `inherit` for the parent’s value, `unset` to inherit if the property is inherited and reset it otherwise, or `revert` to go back to the browser’s default.',
      },
    ],
    api: [
      {
        name: '!important',
        signature: 'color: red !important;',
        summary: 'Moves a declaration into the important group, above all normal declarations.',
      },
      {
        name: '@layer',
        signature: '@layer a, b; @layer a { ... }',
        summary:
          'Declares layer order (later wins for normal declarations) and adds rules to a layer.',
      },
      {
        name: ':where()',
        signature: ':where(.a, .b)',
        summary: 'Matches like `:is()` but adds zero specificity.',
      },
      {
        name: ':is()',
        signature: ':is(.a, #b)',
        summary: 'Matches any argument; takes the specificity of the most specific argument.',
      },
      {
        name: 'inherit',
        summary: 'Uses the parent’s computed value for this property.',
      },
      {
        name: 'initial',
        summary: 'Uses the property’s initial value from the specification.',
      },
      {
        name: 'unset',
        summary: 'Acts as `inherit` for inherited properties and as `initial` for the others.',
      },
      {
        name: 'revert / revert-layer',
        summary:
          'Rolls back to the browser default, or to the value from the previous cascade layer.',
      },
    ],
    patterns: [
      {
        title: 'A layered style architecture',
        text: 'Teams declare one layer order at the top of the main style sheet, such as reset, base, vendor, components, utilities, and import third-party CSS into its own layer. Specificity then only matters within a layer, and utilities override components by design rather than by selector tricks.',
      },
      {
        title: 'Flat, class-based selectors',
        text: 'Keeping almost every selector at one or two classes means specificity rarely decides anything, and order and layers stay predictable. Ids and long descendant chains are the usual sources of rules that are hard to override.',
      },
    ],
    docs: [
      doc(
        'MDN: Introducing the CSS cascade',
        'https://developer.mozilla.org/en-US/docs/Web/CSS/CSS_cascade/Cascade',
      ),
      doc(
        'MDN: Specificity',
        'https://developer.mozilla.org/en-US/docs/Web/CSS/CSS_cascade/Specificity',
      ),
      doc(
        'MDN: Inheritance',
        'https://developer.mozilla.org/en-US/docs/Web/CSS/CSS_cascade/Inheritance',
      ),
      doc('MDN: @layer', 'https://developer.mozilla.org/en-US/docs/Web/CSS/@layer'),
    ],
  },
];
