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
  {
    skillId: 'css-box-model',
    version: 1,
    versions: 'CSS Box Model Level 3 and CSS 2.2 margin rules, as implemented by current browsers',
    summary:
      'Every element is a box of content, padding, border and margin; knowing how those add up, when vertical margins merge, and how inline boxes differ is the basis of every layout.',
    objectives: [
      'Name the four areas of a box and choose between padding and margin.',
      'Compute a box’s size with `box-sizing: content-box` and with `border-box`.',
      'Predict when vertical margins collapse, and stop it when you do not want it.',
      'Explain why `width`, `height` and vertical margins behave differently on inline boxes, and when to use `inline-block`.',
      'Resolve percentage padding, margins and heights against the right reference.',
    ],
    introduction: [
      {
        kind: 'paragraph',
        text: 'CSS lays out boxes. Each box has a content area, then padding around it, then a border, then a margin. Padding is space inside the border and shows the element’s background; margin is transparent space outside the border that keeps neighbors away. The background color and image cover the content, padding and border areas by default (you see it under a dashed border), never the margin.',
      },
      {
        kind: 'code',
        caption: 'A notice box: the numbers below follow from these declarations.',
        code: css(`.notice {
  width: 320px;
  padding: 16px 24px;     /* 16px top and bottom, 24px left and right */
  border: 3px solid #b45309;
  margin: 0 0 24px;
}`),
      },
      {
        kind: 'paragraph',
        text: 'With the default `box-sizing: content-box`, `width` sets only the content area. The box’s visible width, from the outer edge of one border to the other, is 320 + 24 + 24 + 3 + 3 = 374px. Switch to `box-sizing: border-box` and `width` means the border box instead: the box is 320px wide and the content area shrinks to 320 − 48 − 6 = 266px.',
      },
      {
        kind: 'note',
        tone: 'tip',
        text: 'Most projects set `box-sizing: border-box` on every element (including `::before` and `::after`) in a reset, so that adding padding or a border never makes a box wider than the width you gave it.',
      },
    ],
    concepts: [
      {
        term: 'Padding versus margin',
        text: 'Use padding for space between an element’s border and its own content (a card’s text away from its edge). Use margin for space between the element and its neighbors. In flex and grid containers, `gap` is usually better than margins for the space between items.',
      },
      {
        term: '`box-sizing`',
        text: '`content-box` (the initial value) adds padding and border on top of `width` and `height`. `border-box` includes them, so `width: 50%` stays half of the container however much padding the box has. Margins are outside the box either way and always add to the space it occupies.',
      },
      {
        term: 'Margin collapsing',
        text: 'In normal block flow, vertical margins that touch merge into one margin as large as the largest (with a negative margin, the largest positive and the most negative are added). This happens between siblings, between a parent and its first or last child when no border, padding or content separates them, and through empty blocks. Horizontal margins never collapse, and neither do the margins of flex or grid items.',
      },
      {
        term: 'Stopping a parent-child collapse',
        text: 'A child’s top margin escapes its parent when the parent has no top border or padding and is not a new formatting context. Any padding or border on the parent stops it, and so does `display: flow-root`, which makes the parent a new block formatting context without other side effects.',
      },
      {
        term: 'Inline, block and inline-block',
        text: 'Block boxes (`div`, `p`) start on a new line and take a width. Inline boxes (`span`, `a`, `em`) flow inside a line of text: `width` and `height` do not apply to them, and their vertical margins do not move the lines, though horizontal margins and padding do add space in the line. `display: inline-block` keeps the box in the line but lets it take a size and vertical margins.',
      },
      {
        term: 'Percentages',
        text: 'A percentage `width` refers to the containing block’s width. Padding and margin percentages refer to the containing block’s width on every side, top and bottom included. A percentage `height` needs a containing block with a definite height; if the parent’s height is `auto`, the percentage behaves as `auto`.',
      },
    ],
    examples: [
      {
        title: 'Space taken in a row',
        goal: 'Work out the space a box occupies, margins included, under both sizing models.',
        code: css(`.tile {
  width: 180px;
  padding: 10px 14px;
  border: 2px solid;
  margin: 0 8px;
}

.tile.sized { box-sizing: border-box; }`),
        steps: [
          '`.tile` with `content-box`: border box = 180 + 2 × 14 + 2 × 2 = 212px wide.',
          'Add the horizontal margins: 212 + 2 × 8 = 228px of the row is used.',
          '`.tile.sized` with `border-box`: the border box is exactly 180px, and its content area is 180 − 28 − 4 = 148px.',
          'With the margins it still uses 180 + 16 = 196px: `box-sizing` never includes margins.',
        ],
      },
      {
        title: 'Collapsing between siblings, and not in flex',
        goal: 'Predict the gaps between a heading and paragraphs in two layouts.',
        code: css(`h2 { margin: 0 0 24px; }
p  { margin: 16px 0; }

/* Layout A: ordinary block flow  */
.article { display: block; }

/* Layout B: a flex column */
.stack { display: flex; flex-direction: column; }`),
        steps: [
          'In layout A, the heading’s 24px bottom margin meets the paragraph’s 16px top margin. They collapse to the larger: a 24px gap.',
          'Between two paragraphs in layout A, 16px meets 16px: a 16px gap, not 32px.',
          'In layout B the same elements are flex items, whose margins never collapse: 24 + 16 = 40px under the heading and 32px between paragraphs.',
          'This is why switching a container to flex or grid can suddenly double the spacing, and why many teams use `gap` and drop vertical margins inside such containers.',
        ],
      },
      {
        title: 'A margin that escapes its parent',
        goal: 'Keep a heading’s top margin inside a colored banner.',
        code: css(`.banner {
  background: #ecfdf5;
  display: flow-root;   /* without this, the gap appears above the banner */
}

.banner h2 {
  margin-top: 32px;
}`),
        steps: [
          'Without `display: flow-root`, the banner has no top padding or border, so the heading’s 32px margin collapses with the banner’s own top margin.',
          'The result is 32px of space above the green background, and the heading touches the banner’s top edge.',
          'A new block formatting context (`flow-root`) keeps child margins inside, so the 32px shows as green space above the heading.',
          '`padding-top: 32px` on the banner (and `margin-top: 0` on the heading) is an equally good fix.',
        ],
      },
      {
        title: 'Percentages against the containing block',
        goal: 'Resolve a percentage padding and a percentage height.',
        code: css(`.frame {
  width: 640px;
  height: 200px;
}

.frame .media {
  padding-top: 25%;      /* 25% of 640px */
}

.frame .caption-box {
  height: 50%;           /* 50% of 200px, because .frame has a definite height */
}`),
        steps: [
          'Padding percentages always use the containing block’s width: 25% of 640px is 160px, even though it is top padding.',
          'That rule is why old "aspect ratio boxes" used percentage padding. Today `aspect-ratio: 16 / 9` does the same job directly.',
          'The height of `.caption-box` resolves to 100px because `.frame` has an explicit height.',
          'Remove `height: 200px` from `.frame` and the 50% has nothing definite to refer to, so `.caption-box` is just as tall as its content.',
        ],
      },
    ],
    mistakes: [
      {
        title: '`width: 100%` plus padding overflows',
        text: 'With `content-box`, a full-width input or panel with horizontal padding is wider than its container by the padding (and border). Set `box-sizing: border-box`, globally or on that element.',
      },
      {
        title: 'Sizing a plain `<span>`',
        text: '`width` and `height` are ignored on non-replaced inline boxes, so a `<span>` used as a badge or pill stays the size of its text. Give it `display: inline-block` or `inline-flex`.',
        wrong: fragment('css', `.pill { width: 4rem; height: 1.5rem; }  /* on a <span> */`),
        right: fragment(
          'css',
          `.pill { display: inline-flex; align-items: center; min-width: 4rem; height: 1.5rem; }`,
        ),
      },
      {
        title: 'Expecting margins to add up',
        text: 'Two stacked blocks with 20px and 20px of vertical margin are 20px apart, not 40px. An empty element between them (with no height, padding or border) does not separate them either: its margins collapse through it. If you need exact spacing, use `gap` in a flex or grid container.',
      },
      {
        title: '`margin: 0 auto` on a full-width block',
        text: 'Auto horizontal margins share the space left over after the box’s width. A block with `width: auto` already fills its container, so there is nothing to share and it is not centered. Give it a `width` or `max-width` smaller than the container.',
        right: fragment('css', `.page { max-width: 60rem; margin-inline: auto; }`),
      },
      {
        title: 'Percentage heights that do nothing',
        text: '`height: 100%` on a child of an auto-height parent behaves like `auto`. Give the parent a definite height, or let flexbox or grid stretch the child instead.',
      },
    ],
    api: [
      {
        name: 'box-sizing',
        signature: 'content-box | border-box',
        summary: 'Whether `width` and `height` exclude or include padding and border.',
      },
      {
        name: 'padding',
        signature: 'padding: 8px 16px',
        summary: 'Space inside the border; shows the background.',
      },
      {
        name: 'border',
        signature: 'border: 2px solid #ccc',
        summary: 'Width, style and color of the edge between padding and margin.',
      },
      {
        name: 'margin',
        signature: 'margin: 0 auto | margin-block: 1rem',
        summary: 'Transparent space outside the border; vertical margins can collapse.',
      },
      {
        name: 'display',
        signature: 'block | inline | inline-block | flow-root',
        summary: 'Outer behavior in the line; `flow-root` also contains child margins and floats.',
      },
      {
        name: 'background-clip',
        signature: 'border-box | padding-box | content-box',
        summary: 'Which area the background covers; `border-box` by default.',
      },
      {
        name: 'aspect-ratio',
        signature: 'aspect-ratio: 16 / 9',
        summary: 'Sets a preferred width-to-height ratio without padding tricks.',
      },
    ],
    patterns: [
      {
        title: 'A global box-sizing reset',
        text: 'Style sheets usually start with `*, *::before, *::after { box-sizing: border-box; }` and often reset the default margins of headings, paragraphs and lists. Spacing is then added deliberately, typically with `gap` in layout containers or with one margin direction only (for example only `margin-block-end`), which avoids most collapsing surprises.',
      },
      {
        title: 'Logical properties',
        text: '`margin-inline`, `padding-block` and `border-inline-start` refer to the text direction instead of physical sides, so a component spaced with them works in right-to-left languages and vertical writing modes without extra rules.',
      },
    ],
    docs: [
      doc(
        'MDN: Introduction to the CSS box model',
        'https://developer.mozilla.org/en-US/docs/Web/CSS/CSS_box_model/Introduction_to_the_CSS_box_model',
      ),
      doc(
        'MDN: Mastering margin collapsing',
        'https://developer.mozilla.org/en-US/docs/Web/CSS/CSS_box_model/Mastering_margin_collapsing',
      ),
      doc('MDN: box-sizing', 'https://developer.mozilla.org/en-US/docs/Web/CSS/box-sizing'),
    ],
  },
  {
    skillId: 'css-positioning',
    version: 1,
    versions: 'CSS Positioned Layout Level 3, as implemented by current browsers',
    summary:
      'The `position` property takes boxes out of normal flow or shifts them within it; offsets, containing blocks and stacking contexts decide where they end up and what paints on top.',
    objectives: [
      'Choose between `static`, `relative`, `absolute`, `fixed` and `sticky` for a task.',
      'Find the containing block of an absolutely or fixed positioned element.',
      'Size and center absolutely positioned boxes with offsets, `inset` and auto margins.',
      'Make `sticky` work, and recognize the ancestors that break it.',
      'Explain `z-index` in terms of stacking contexts, and know what creates one.',
    ],
    introduction: [
      {
        kind: 'paragraph',
        text: 'By default every box is `position: static`: it sits in normal flow and ignores `top`, `right`, `bottom` and `left`. Any other value makes the box positioned. Two questions then decide where it goes: does it still take up space in the flow, and what are its offsets measured from?',
      },
      {
        kind: 'list',
        items: [
          '`relative`: laid out normally, then shifted by its offsets. Its original space stays reserved, so nothing around it moves.',
          '`absolute`: removed from the flow (following content moves up into its place) and placed relative to its containing block: the nearest positioned ancestor, or the initial containing block if there is none.',
          '`fixed`: removed from the flow and placed relative to the viewport, so it stays put while the page scrolls.',
          '`sticky`: laid out normally, then held at an offset such as `top: 0` while its scroll container scrolls, but never beyond the edges of its parent.',
        ],
      },
      {
        kind: 'code',
        caption: 'The classic pattern: a positioned parent as the anchor for an absolute child.',
        code: css(`.avatar {
  position: relative;   /* no offsets: it does not move, but becomes the containing block */
  width: 48px;
  height: 48px;
}

.avatar .online-dot {
  position: absolute;
  right: -2px;
  bottom: -2px;
  width: 12px;
  height: 12px;
  border-radius: 50%;
  background: #16a34a;
}`),
      },
      {
        kind: 'note',
        tone: 'tip',
        text: '`inset` is the shorthand for all four offsets: `inset: 0` means `top: 0; right: 0; bottom: 0; left: 0`, and `inset: 8px 16px` works like the `margin` shorthand.',
      },
    ],
    concepts: [
      {
        term: 'Containing block',
        text: 'For an absolute box, the containing block is the padding box of the nearest ancestor whose `position` is not `static` (any of `relative`, `absolute`, `fixed` or `sticky`). For a fixed box it is the viewport. One exception catches people out: an ancestor with a `transform`, `filter`, `perspective` or paint containment becomes the containing block for fixed and absolute descendants.',
      },
      {
        term: 'Offsets and size',
        text: 'With all offsets `auto`, an absolute box stays at its static position, where it would have been in the flow, without taking space. With one horizontal offset and `width: auto`, it shrinks to fit its content. With both `left` and `right` set, its width stretches to fill the space between them; the same goes for `top` and `bottom` and the height.',
      },
      {
        term: 'Sticky positioning',
        text: 'A sticky box needs at least one offset, otherwise it behaves like `relative`. It sticks within its nearest scroll container: the nearest ancestor with `overflow` set to `hidden`, `auto` or `scroll` (`overflow: clip` does not count). It is also confined to its parent, so it scrolls away when its parent does.',
      },
      {
        term: 'Stacking order and `z-index`',
        text: 'Within a stacking context, positioned boxes with a higher `z-index` paint above those with a lower one, and boxes with equal values paint in DOM order. `z-index` works on positioned boxes and on flex and grid items; on an ordinary static block it is ignored.',
      },
      {
        term: 'Stacking contexts',
        text: 'A stacking context is a group that is stacked as one unit: the `z-index` values of its descendants only order them inside it. One is created by a positioned box with a `z-index` other than `auto`, by `fixed` and `sticky` boxes, and by `opacity` below 1, any `transform`, `filter`, `isolation: isolate` and a few more. A child with `z-index: 9999` can never rise above an element that beats its stacking context.',
      },
    ],
    examples: [
      {
        title: 'Centering and stretching with offsets',
        goal: 'Cover a card with an overlay, and center a loading indicator in it.',
        code: css(`.photo-card { position: relative; }

.photo-card .overlay {
  position: absolute;
  inset: 0;                  /* stretches to all four edges */
  background: rgb(0 0 0 / 0.5);
}

.photo-card .loader {
  position: absolute;
  inset: 0;
  width: 2.5rem;
  height: 2.5rem;
  margin: auto;              /* shares the leftover space equally */
}`),
        steps: [
          '`.photo-card` is positioned, so it is the containing block for both children.',
          'The overlay has all four offsets at 0 and `auto` size, so it fills the card exactly.',
          'The loader has all four offsets at 0 but a fixed size. The space that is left over goes to the `auto` margins, equally on each side, so it is centered in both directions.',
          'A toast with only `left: 1rem; bottom: 1rem` would shrink to its text; adding `right: 1rem` makes it span the card with 1rem on each side.',
        ],
      },
      {
        title: 'Sticky headings in a scrolling list',
        goal: 'Keep each letter heading of a contact list visible while its group scrolls.',
        code: css(`.contacts {
  max-height: 24rem;
  overflow-y: auto;          /* the scroll container the headings stick in */
}

.contacts .letter {
  position: sticky;
  top: 0;
  background: white;         /* rows scroll underneath it */
}`),
        steps: [
          'Each letter heading is the first child of its group (all "A" names, all "B" names, and so on).',
          'The list is the nearest scroll container, so `top: 0` means the top of the list, not of the page.',
          'When the "B" group reaches the top, its heading pushes the "A" heading out, because each heading cannot leave its own group.',
          'Without the background, the rows would show through the stuck heading.',
        ],
      },
      {
        title: 'A tooltip trapped in a stacking context',
        goal: 'Find out why a high `z-index` does not bring a tooltip to the front.',
        code: html(`<style>
  .carousel { transform: translateX(0); }
  .carousel .tooltip { position: absolute; z-index: 100; }
  .promo { position: relative; }
</style>

<section class="carousel">
  <span class="tooltip">Swipe for more</span>
</section>
<aside class="promo">Free delivery this week</aside>`),
        steps: [
          'The `transform` makes `.carousel` a stacking context. The tooltip’s `z-index: 100` only orders it among the carousel’s descendants.',
          'In the page’s stacking context, the carousel and `.promo` are both on the level of positioned boxes without a z-index, so they paint in DOM order, and `.promo` comes later.',
          'Where the tooltip hangs over `.promo`, the promo paints on top of it.',
          'Fixes: give `.carousel` `position: relative; z-index: 1` so the whole group rises, remove the transform if it is not needed, or show the tooltip in the top layer with the `popover` attribute.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'An absolute child flies to the page corner',
        text: 'If no ancestor is positioned, `top: 0; right: 0` refers to the initial containing block, the first screen of the page. Add `position: relative` to the element that should act as the anchor.',
      },
      {
        title: 'Sticky without an offset, or inside an overflow wrapper',
        text: 'Plain `position: sticky` does nothing until you add `top` (or another offset). If it still does not stick, look for an ancestor with `overflow: hidden` or `auto`: it became the scroll container. Remove it, or use `overflow: clip`, which clips without creating a scroll container.',
      },
      {
        title: 'Raising `z-index` higher and higher',
        text: 'If `z-index: 9999` does not help, the element is inside a stacking context that is itself lower than what covers it. Find the ancestor that creates the context (a `z-index`, `transform`, `opacity` or `filter`) and fix the order there, or move the element out, for example to the end of `<body>` or into the top layer.',
      },
      {
        title: 'A fixed element that scrolls with a card',
        text: 'A `position: fixed` modal or overlay inside an element with `transform` or `filter` is positioned relative to that element, not the viewport. Render overlays outside transformed containers, or use `<dialog>` with `showModal()`, which uses the top layer.',
      },
      {
        title: 'Using `relative` offsets for layout',
        text: '`position: relative; top: 40px` moves the painted box but leaves a hole where it was, and it may overlap the next element. To add space, change margins, `gap` or the layout itself.',
      },
    ],
    api: [
      {
        name: 'position',
        signature: 'static | relative | absolute | fixed | sticky',
        summary: 'How the box is placed and whether it keeps its space in the flow.',
      },
      {
        name: 'top / right / bottom / left',
        signature: 'top: 0 | left: 50%',
        summary: 'Offsets from the containing block (absolute, fixed) or from the normal place.',
      },
      {
        name: 'inset',
        signature: 'inset: 0 | inset: 1rem 2rem',
        summary: 'Shorthand for the four offsets.',
      },
      {
        name: 'z-index',
        signature: 'z-index: auto | <integer>',
        summary:
          'Order within the current stacking context; positioned boxes, flex and grid items.',
      },
      {
        name: 'isolation',
        signature: 'isolation: isolate',
        summary: 'Creates a stacking context without moving or changing the element.',
      },
    ],
    patterns: [
      {
        title: 'Overlays in the top layer',
        text: 'Modals, menus and tooltips used to be moved to the end of `<body>` to escape stacking contexts and clipping. The native `<dialog>` element and the `popover` attribute now place them in the top layer, which sits above every stacking context, so `z-index` battles disappear.',
      },
      {
        title: 'Sticky table headers and sidebars',
        text: 'Long tables put `position: sticky; top: 0` on their header cells inside a scrolling wrapper, and documentation pages make the table of contents sticky in its column. Both rely on the sticky element having room to move within its parent.',
      },
    ],
    docs: [
      doc('MDN: position', 'https://developer.mozilla.org/en-US/docs/Web/CSS/position'),
      doc(
        'MDN: Containing block',
        'https://developer.mozilla.org/en-US/docs/Web/CSS/CSS_display/Containing_block',
      ),
      doc(
        'MDN: Stacking context',
        'https://developer.mozilla.org/en-US/docs/Web/CSS/CSS_positioned_layout/Stacking_context',
      ),
    ],
  },
  {
    skillId: 'css-flexbox',
    version: 1,
    versions: 'CSS Flexible Box Layout Level 1, as implemented by current browsers',
    summary:
      'Flexbox lays items out in one direction, shares the free space between them according to their `flex` values, and aligns them along the main and cross axes.',
    objectives: [
      'Identify the main and cross axes for a given `flex-direction`, and pick `justify-content`, `align-items` or `align-content` accordingly.',
      'Read the `flex` shorthand and its common values `1`, `auto`, `none` and `initial`.',
      'Compute item sizes from bases, free space, grow factors and shrink factors.',
      'Wrap items onto several lines, and push items apart with `gap` and auto margins.',
      'Avoid the traps: `flex-basis` overriding `width`, stretching, `order` and keyboard focus.',
    ],
    introduction: [
      {
        kind: 'paragraph',
        text: '`display: flex` turns an element into a flex container and its children into flex items. Items are laid out along the main axis, which is set by `flex-direction`: horizontal for `row` (the default), vertical for `column`. The cross axis runs perpendicular to it. Everything else in flexbox is named after these two axes, not after "horizontal" and "vertical".',
      },
      {
        kind: 'code',
        caption: 'An app header: logo, navigation, and an account menu pushed to the far end.',
        code: css(`.app-header {
  display: flex;
  align-items: center;     /* cross axis: vertically centered */
  gap: 1rem;               /* space between items only */
}

.app-header .logo { flex: none; }     /* never grow or shrink */
.app-header .account { margin-inline-start: auto; }   /* takes all free space before it */`),
      },
      {
        kind: 'list',
        items: [
          'By default items sit in one line (`flex-wrap: nowrap`), start at the beginning of the main axis and stretch to the height of the line on the cross axis.',
          '`justify-content` distributes free space on the main axis: `flex-start`, `center`, `flex-end`, `space-between`, `space-around`, `space-evenly`.',
          '`align-items` aligns items on the cross axis (`stretch` by default); `align-self` overrides it for one item.',
          '`gap` puts space between items, never before the first or after the last.',
        ],
      },
      {
        kind: 'note',
        tone: 'tip',
        text: 'When you switch to `flex-direction: column`, the roles swap with the axes: `justify-content` now works vertically and `align-items` horizontally.',
      },
    ],
    concepts: [
      {
        term: 'The flex shorthand',
        text: '`flex` sets `flex-grow`, `flex-shrink` and `flex-basis` together. The initial value is `0 1 auto`: do not grow, may shrink, start from the item’s size. `flex: 1` is `1 1 0%`, so items start from zero and share all the space by their grow factors. `flex: auto` is `1 1 auto`: items start from their content size and share only the leftover. `flex: none` is `0 0 auto`: a fixed, content-sized item.',
      },
      {
        term: 'Flex basis',
        text: 'The basis is the item’s starting size on the main axis. `flex-basis: auto` uses the item’s `width` (in a row) or, when that is also `auto`, its content size. Any other basis, such as `0` or `12rem`, replaces `width` as the starting size.',
      },
      {
        term: 'Growing',
        text: 'Free space is the container’s inner size minus the gaps and the sum of all bases. If it is positive, each growing item gets a share proportional to its `flex-grow`. An item with `flex-grow: 0` keeps its basis.',
      },
      {
        term: 'Shrinking',
        text: 'If the bases do not fit, the overflow is taken away in proportion to `flex-shrink` multiplied by each item’s basis, so a large item gives up more than a small one. Items never shrink below their automatic minimum size, which is their content’s minimum width unless you set `min-width: 0` (see the overflow lesson).',
      },
      {
        term: 'Wrapping and lines',
        text: '`flex-wrap: wrap` (or `flex-flow: row wrap`) lets items move onto new lines. Each line is laid out on its own: free space is shared within the line, so items on different lines do not form columns. `align-content` distributes space between lines and therefore does nothing in a single-line container.',
      },
      {
        term: 'Auto margins',
        text: 'A margin set to `auto` on a flex item absorbs all free space on that side before `justify-content` applies. `margin-inline-start: auto` on the last item pushes it to the end; `margin: auto` on a single item centers it on both axes.',
      },
    ],
    examples: [
      {
        title: 'Sharing a row by grow factors',
        goal: 'Compute the widths of a fixed logo and two growing items.',
        code: css(`.bar {
  display: flex;
  width: 752px;
  gap: 16px;
}

.bar .logo   { flex: none; width: 120px; }
.bar .search { flex: 2 1 0; }
.bar .links  { flex: 1 1 0; }`),
        steps: [
          'Three items mean two gaps: 2 × 16 = 32px.',
          'The bases are 120px (the logo’s width, because `flex: none` keeps `flex-basis: auto`), 0 and 0.',
          'Free space: 752 − 32 − 120 = 600px.',
          'Shared 2 : 1 between search and links: 400px and 200px. The logo stays at 120px.',
          'This assumes the content of each item is narrower than its share; otherwise the automatic minimum size keeps it wider.',
        ],
      },
      {
        title: '`flex: auto` versus `flex: 1`',
        goal: 'See why tabs with different labels end up unequal or equal.',
        code: css(`/* A 600px container, no gap, three tabs whose content is
   80px, 120px and 160px wide. */

.tabs { display: flex; width: 600px; }

.tabs.natural > * { flex: auto; }   /* 1 1 auto */
.tabs.equal   > * { flex: 1; }      /* 1 1 0%   */`),
        steps: [
          'With `flex: auto`, the bases are the content widths: 80 + 120 + 160 = 360px. The 240px of free space is split equally, 80px each.',
          'The tabs become 160px, 200px and 240px: they grow, but keep their differences.',
          'With `flex: 1`, every basis is 0, so all 600px is free space and each tab gets 200px.',
          'Use `flex: 1` for equal columns, `flex: auto` when longer labels should get more room.',
        ],
      },
      {
        title: 'Shrinking in proportion to size',
        goal: 'Predict how two items too wide for their container are squeezed.',
        code: css(`.split {
  display: flex;
  width: 600px;
}

.split .main  { width: 600px; }   /* flex-shrink: 1 by default */
.split .aside { width: 300px; }`),
        steps: [
          'The bases are 600px and 300px; together they overflow the container by 300px. Assume both items hold short text, so their minimum sizes do not get in the way.',
          'Each item gives up space in proportion to shrink factor × basis: 1 × 600 and 1 × 300, a ratio of 2 : 1.',
          '`.main` loses 200px and `.aside` 100px, so they end at 400px and 200px.',
          'Give `.aside` `flex-shrink: 0` and only `.main` shrinks: it gets the 300px left over.',
        ],
      },
      {
        title: 'Wrapping cards and the lonely last item',
        goal: 'See how growing items behave on the last line.',
        code: css(`.cards {
  display: flex;
  flex-wrap: wrap;
  gap: 1rem;
  width: 40rem;
}

.cards > .card { flex: 1 1 14rem; }`),
        steps: [
          'Two cards need 14 + 1 + 14 = 29rem; three would need 44rem, which does not fit in 40rem. So each line holds two cards.',
          'On each full line, the two cards grow to share the 40rem: 19.5rem each.',
          'With five cards, the fifth is alone on the last line and grows to the full 40rem.',
          'Flexbox has no columns across lines. When cards must line up in a grid, use CSS grid (`repeat(auto-fill, minmax(14rem, 1fr))`).',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Mixing up the axes',
        text: '`justify-content: center` in a column container centers vertically, not horizontally. Before choosing a property, say out loud which way the main axis runs.',
      },
      {
        title: '`align-content` in a single line',
        text: '`align-content` positions lines inside a multi-line container. In a container that does not wrap there is one line that fills the whole cross size, so the property has no visible effect. Use `align-items` or `align-self`.',
      },
      {
        title: 'Setting `width` and expecting it to win',
        text: 'If an item has a `flex-basis` other than `auto` (including the `0%` from `flex: 1`), its `width` is not the starting size. Set the size you mean with `flex-basis`, or use `min-width`/`max-width` as limits, which flexbox respects.',
      },
      {
        title: 'Items that stretch unexpectedly',
        text: 'Items in a row stretch to the height of the line because `align-items` defaults to `stretch`. An image item gets distorted or a button grows tall. Set `align-items: flex-start` or `center` on the container, or `align-self` on the item.',
      },
      {
        title: 'Reordering with `order`',
        text: '`order` (and `row-reverse`) only change what is painted where. Tab order and screen readers still follow the DOM, so keyboard focus jumps around. Change the source order when the visual order carries meaning.',
      },
    ],
    api: [
      {
        name: 'flex-direction',
        signature: 'row | row-reverse | column | column-reverse',
        summary: 'Sets the main axis.',
      },
      {
        name: 'flex-wrap / flex-flow',
        signature: 'flex-wrap: wrap | flex-flow: row wrap',
        summary: 'Allows several lines; `flex-flow` sets direction and wrap together.',
      },
      {
        name: 'justify-content',
        signature: 'flex-start | center | flex-end | space-between | space-evenly',
        summary: 'Distributes free space on the main axis.',
      },
      {
        name: 'align-items / align-self',
        signature: 'stretch | flex-start | center | flex-end | baseline',
        summary: 'Aligns items on the cross axis, for all items or one.',
      },
      {
        name: 'align-content',
        summary: 'Distributes space between lines of a wrapping container.',
      },
      {
        name: 'flex',
        signature: 'flex: <grow> <shrink> <basis> | 1 | auto | none',
        summary: 'Sets how an item grows, shrinks and where it starts.',
      },
      { name: 'gap', signature: 'gap: 1rem | gap: 1rem 2rem', summary: 'Space between items.' },
    ],
    patterns: [
      {
        title: 'Toolbars and media objects',
        text: 'One-dimensional components are flexbox’s home: a toolbar of buttons with `gap`, a row where an avatar is `flex: none` and the text is `flex: 1`, a footer whose last link is pushed right with an auto margin.',
      },
      {
        title: 'Sticky footer in a column',
        text: 'A page shell with `display: flex; flex-direction: column; min-height: 100dvh` and `flex: 1` on the main element keeps the footer at the bottom of short pages, while longer pages push it down naturally.',
      },
    ],
    docs: [
      doc(
        'MDN: Basic concepts of flexbox',
        'https://developer.mozilla.org/en-US/docs/Web/CSS/CSS_flexible_box_layout/Basic_concepts_of_flexbox',
      ),
      doc(
        'MDN: Controlling ratios of flex items',
        'https://developer.mozilla.org/en-US/docs/Web/CSS/CSS_flexible_box_layout/Controlling_ratios_of_flex_items_along_the_main_axis',
      ),
      doc('W3C: CSS Flexible Box Layout Module Level 1', 'https://www.w3.org/TR/css-flexbox-1/'),
    ],
  },
  {
    skillId: 'css-grid',
    version: 1,
    versions: 'CSS Grid Layout Level 2 (including `subgrid`), as implemented by current browsers',
    summary:
      'CSS grid defines rows and columns on a container and places items into them, by line numbers, by named areas or automatically, which makes it the tool for two-dimensional layouts.',
    objectives: [
      'Define tracks with lengths, `fr`, `repeat()` and `minmax()`, and compute their sizes.',
      'Place items by line numbers, `span` and negative lines.',
      'Build a layout with `grid-template-areas` and `grid-area`.',
      'Predict auto-placement, implicit tracks and the effect of `dense`.',
      'Keep `fr` columns equal with `minmax(0, 1fr)`, and align nested content with `subgrid`.',
    ],
    introduction: [
      {
        kind: 'paragraph',
        text: 'Flexbox arranges items in one direction; grid arranges them in two at once. You describe the tracks (columns and rows) on the container, and the items fall into the cells, either where you place them or, by default, one per cell in reading order.',
      },
      {
        kind: 'code',
        caption: 'A dashboard layout described with named areas.',
        code: css(`.dashboard {
  display: grid;
  grid-template-columns: 14rem 1fr 18rem;
  grid-template-rows: auto 1fr auto;
  grid-template-areas:
    "top     top     top"
    "menu    content insights"
    "bottom  bottom  bottom";
  gap: 1rem;
  min-height: 100dvh;
}

.dashboard > header { grid-area: top; }
.dashboard > nav    { grid-area: menu; }
.dashboard > main   { grid-area: content; }
.dashboard > aside  { grid-area: insights; }
.dashboard > footer { grid-area: bottom; }`),
      },
      {
        kind: 'paragraph',
        text: 'Each string in `grid-template-areas` is a row and each word a cell; repeating a name across cells makes an area span them. The items opt into an area with `grid-area`. Items without a placement are put into the remaining free cells automatically.',
      },
      {
        kind: 'note',
        tone: 'tip',
        text: 'Browser developer tools can draw grid lines, line numbers and area names over the page. Turn the overlay on whenever placement surprises you.',
      },
    ],
    concepts: [
      {
        term: 'Tracks and the `fr` unit',
        text: '`grid-template-columns` and `grid-template-rows` list track sizes. `fr` is a share of the free space: the container’s size minus fixed tracks and gaps. `repeat(3, 1fr)` is shorthand for three equal tracks.',
      },
      {
        term: 'Gaps',
        text: '`gap` (or `row-gap` and `column-gap`) puts space between tracks, never around the outside of the grid. Gaps are subtracted before `fr` tracks share what is left.',
      },
      {
        term: 'Lines and placement',
        text: 'Grid lines are numbered from 1 at the start edge; negative numbers count from the end, so `-1` is the last line of the explicit grid. `grid-column: 2 / 4` runs from line 2 to line 4, covering columns 2 and 3. `grid-column: span 2` makes the item two columns wide wherever auto-placement puts it; `grid-column: 3` alone means "start at line 3, one column wide".',
      },
      {
        term: 'Named areas',
        text: 'Every name in `grid-template-areas` must form a rectangle, and every row string needs the same number of cells; otherwise the whole declaration is invalid and ignored. A dot (`.`) marks an empty cell.',
      },
      {
        term: 'Auto-placement and implicit tracks',
        text: 'Items without a position fill the grid row by row (with `grid-auto-flow: row`, the default). When they run out of explicit rows, the grid creates implicit rows sized by `grid-auto-rows` (`auto` unless you set it). In the default sparse mode the placement never goes back, so a wide item that does not fit leaves a hole; `grid-auto-flow: dense` fills holes with later items.',
      },
      {
        term: 'The minimum of `1fr`',
        text: '`1fr` means `minmax(auto, 1fr)`: a track is never narrower than the minimum content of its items. One long unbreakable word or URL makes its column wider than the others. `minmax(0, 1fr)` removes that floor and gives truly equal tracks.',
      },
    ],
    examples: [
      {
        title: 'Computing track sizes',
        goal: 'Work out the column widths of a grid with a fixed track, two `fr` tracks and a gap.',
        code: css(`.listing {
  display: grid;
  width: 960px;
  grid-template-columns: 160px 1fr 3fr;
  column-gap: 20px;
}`),
        steps: [
          'Three columns have two gaps: 40px.',
          'Free space for the `fr` tracks: 960 − 160 − 40 = 760px.',
          'There are 1 + 3 = 4 fractions, so one fraction is 190px.',
          'The columns are 160px, 190px and 570px (assuming their content fits).',
        ],
      },
      {
        title: 'Placing items by lines',
        goal: 'Make a featured item cover a block of cells and a notice span the full width.',
        code: css(`.gallery {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  grid-auto-rows: 10rem;
  gap: 0.75rem;
}

.gallery .notice   { grid-column: 1 / -1; }          /* every column */
.gallery .featured { grid-column: 2 / 4; grid-row: span 2; }`),
        steps: [
          '`1 / -1` runs from the first to the last explicit column line, so the notice spans all four columns, however many there are later.',
          '`2 / 4` covers columns 2 and 3: two columns, because the numbers are lines.',
          '`span 2` on the row axis makes the featured item two rows tall, starting wherever it lands.',
          'Every implicit row is 10rem tall because of `grid-auto-rows`; `minmax(10rem, auto)` would let rows grow when content needs it.',
        ],
      },
      {
        title: 'Auto-placement, sparse and dense',
        goal: 'Predict where items go when one is too wide for the space left in a row.',
        code: css(`.tiles {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
}

/* Seven tiles; only the third has a size. */
.tiles .wide { grid-column: span 3; }

/* Variant: .tiles { grid-auto-flow: dense; } */`),
        steps: [
          'Tiles 1 and 2 take row 1, columns 1 and 2.',
          'Tile 3 needs three columns, but only two are left in row 1, so it moves to row 2, columns 1 to 3. Row 1, columns 3 and 4 stay empty.',
          'Placement does not go back: tile 4 takes row 2, column 4, and tiles 5 to 7 fill row 3, columns 1 to 3.',
          'With `dense`, each tile searches from the start: tiles 4 and 5 fill the holes in row 1, tile 6 takes row 2, column 4, and tile 7 starts row 3. The visual order now differs from the DOM order, which matters for keyboard and screen-reader users.',
        ],
      },
      {
        title: 'Aligning parts across cards with subgrid',
        goal: 'Line up the titles, texts and buttons of cards in a row.',
        code: css(`.plans {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 1rem;
}

.plans .plan {
  display: grid;
  grid-row: span 3;               /* title, details, button */
  grid-template-rows: subgrid;    /* use the parent's three rows */
}`),
        steps: [
          'Each plan card takes three rows of the parent grid.',
          '`subgrid` makes the card’s own rows those parent rows, so all cards share one set of row tracks.',
          'Each shared row is as tall as its tallest content: a long title in one card makes the title row of every card taller, and the buttons line up at the bottom.',
          '`minmax(0, 1fr)` keeps the three columns equal even if a card contains a long word.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Reading line numbers as column numbers',
        text: '`grid-column: 1 / 3` covers two columns, not three, and `grid-column: 2` places an item in column 2 rather than making it two wide. Think in lines, and use `span n` for widths.',
      },
      {
        title: 'Non-rectangular areas',
        text: 'An area shaped like an L, or a row string with a different number of cells, invalidates the entire `grid-template-areas` value, and the layout silently falls back to auto-placement. Split the shape into two areas or use line placement.',
      },
      {
        title: 'Percentages plus gaps',
        text: 'Three columns of `33.33%` with a gap overflow the container, because gaps are added on top of percentage tracks. Use `repeat(3, 1fr)`: `fr` shares the space after the gaps.',
        wrong: fragment('css', `grid-template-columns: 33.33% 33.33% 33.33%; gap: 1rem;`),
        right: fragment('css', `grid-template-columns: repeat(3, 1fr); gap: 1rem;`),
      },
      {
        title: 'Expecting `1fr` columns to be equal',
        text: 'A long URL or a wide table inside one `1fr` column stretches it, because `1fr` will not go below its content’s minimum width. Use `minmax(0, 1fr)`, and give the wide content its own overflow handling.',
      },
      {
        title: 'Using `dense` where order matters',
        text: '`grid-auto-flow: dense` is fine for an image wall, but in a list of articles or form fields it makes the visual order differ from the tab and reading order.',
      },
    ],
    api: [
      {
        name: 'grid-template-columns / -rows',
        signature: 'repeat(3, 1fr) | 200px minmax(0, 1fr) | subgrid',
        summary: 'Defines the explicit tracks.',
      },
      {
        name: 'grid-template-areas',
        signature: '"a a" "b c"',
        summary: 'Names rectangular areas; `.` is an empty cell.',
      },
      {
        name: 'grid-column / grid-row',
        signature: 'grid-column: 1 / -1 | span 2 | 2 / 4',
        summary: 'Places an item by start and end lines or by span.',
      },
      {
        name: 'grid-area',
        signature: 'grid-area: name | 1 / 1',
        summary: 'Places an item into a named area, or by row and column lines.',
      },
      {
        name: 'grid-auto-rows / grid-auto-flow',
        signature: 'grid-auto-rows: minmax(8rem, auto) | grid-auto-flow: row dense',
        summary: 'Size of implicit tracks; direction and packing of auto-placement.',
      },
      {
        name: 'minmax()',
        signature: 'minmax(min, max)',
        summary: 'A track size with a lower and an upper limit.',
      },
      { name: 'gap', signature: 'gap: 1rem 2rem', summary: 'Space between rows and columns.' },
    ],
    patterns: [
      {
        title: 'Stacked layers in one cell',
        text: 'Giving an image and a caption the same `grid-area: 1 / 1` puts them in the same cell, overlapping, without absolute positioning. Later items paint on top, and alignment properties place the caption inside the cell.',
      },
      {
        title: 'Page shell plus flexbox inside',
        text: 'A common split: grid for the page and for card collections (two dimensions), flexbox inside each component for rows of buttons, tags or icons (one dimension).',
      },
    ],
    docs: [
      doc(
        'MDN: Basic concepts of grid layout',
        'https://developer.mozilla.org/en-US/docs/Web/CSS/CSS_grid_layout/Basic_concepts_of_grid_layout',
      ),
      doc(
        'MDN: Grid template areas',
        'https://developer.mozilla.org/en-US/docs/Web/CSS/CSS_grid_layout/Grid_template_areas',
      ),
      doc(
        'MDN: Subgrid',
        'https://developer.mozilla.org/en-US/docs/Web/CSS/CSS_grid_layout/Subgrid',
      ),
      doc('web.dev: Learn CSS grid', 'https://web.dev/learn/css/grid'),
    ],
  },
  {
    skillId: 'css-responsive',
    version: 1,
    versions:
      'Media Queries Level 4, CSS Values Level 4 and Container Queries, as implemented by current browsers',
    summary:
      'Layouts that adapt to any screen: relative units, mobile-first media queries, intrinsic grids with `auto-fit` and `minmax()`, fluid media and sizes, and container queries for components.',
    objectives: [
      'Choose between `rem`, `em`, `%`, viewport units and container units.',
      'Write mobile-first media queries and order them so the right rule wins.',
      'Compute how many columns `repeat(auto-fit, minmax(...))` produces, and when `auto-fill` differs.',
      'Keep images and text fluid with `max-width`, `clamp()` and dynamic viewport units.',
      'Make a component adapt to its container with `container-type` and `@container`.',
    ],
    introduction: [
      {
        kind: 'paragraph',
        text: 'A responsive page has one set of HTML and CSS that works from a narrow phone to a wide monitor. Most of that comes from layouts that are flexible by nature: percentages, `fr` tracks, wrapping and `minmax()`. Media queries and container queries handle the remaining points where the layout should change shape, called breakpoints.',
      },
      {
        kind: 'code',
        caption: 'Mobile first: the base rules are the small-screen layout; queries add to it.',
        code: css(`.catalog {
  display: grid;
  gap: 1rem;
  grid-template-columns: 1fr;               /* phones: one column */
}

@media (width >= 40rem) {
  .catalog { grid-template-columns: repeat(2, 1fr); }
}

@media (width >= 64rem) {
  .catalog { grid-template-columns: 16rem repeat(3, 1fr); }
}`),
      },
      {
        kind: 'paragraph',
        text: 'On an 800px-wide window (with the usual 16px default font size), `40rem` is 640px and `64rem` is 1024px, so only the first query matches and the catalog has two columns. At 1100px both match. Media queries add no specificity, so the rule that comes later in the style sheet wins, which is why mobile-first queries go from the smallest width to the largest.',
      },
      {
        kind: 'note',
        tone: 'warning',
        text: 'None of this works on phones without `<meta name="viewport" content="width=device-width, initial-scale=1">` in the page head; without it, mobile browsers lay the page out about 980px wide and scale it down.',
      },
    ],
    concepts: [
      {
        term: 'Relative units',
        text: '`rem` is the root element’s font size, the same everywhere on the page. `em` is the element’s own font size (in `font-size` itself, the parent’s), so `padding: 0.5em` grows with the text. `%` refers to the containing block. `vw` and `vh` are 1% of the viewport’s width and height.',
      },
      {
        term: 'Units inside media queries',
        text: '`em` and `rem` in a media query condition use the browser’s initial font size (16px unless the user changed it), not the page’s `html { font-size }`. That is a feature: breakpoints in `rem` follow the user’s font settings, but changing the root font size in CSS does not move them.',
      },
      {
        term: 'Range syntax',
        text: 'Media Queries Level 4 lets you write comparisons: `(width >= 40rem)` replaces `(min-width: 40rem)`, and `(40rem <= width < 64rem)` describes a band with an exclusive upper end, without the old `max-width: 63.99rem` trick.',
      },
      {
        term: 'Intrinsic grids',
        text: '`repeat(auto-fit, minmax(14rem, 1fr))` asks the grid to create as many columns as fit at their minimum width, gaps included, and then to stretch them with `1fr`. No media query is needed. `auto-fill` creates the same number of tracks, but keeps empty ones; `auto-fit` collapses empty tracks so the occupied ones share their space.',
      },
      {
        term: 'Viewport units on mobile',
        text: 'On phones, `100vh` is the height with the browser toolbars hidden, so a full-height panel is cut off while they are showing. `svh` uses the smallest viewport (toolbars shown), `lvh` the largest, and `dvh` follows the current one as toolbars appear and disappear.',
      },
      {
        term: 'Container queries',
        text: 'A component often lives in places of different widths on the same screen: a wide main column and a narrow sidebar. `container-type: inline-size` on an ancestor makes it a query container; `@container (width >= 30rem)` then tests that container’s width, and `cqi` units are 1% of its inline size. An element cannot query itself, only an ancestor.',
      },
    ],
    examples: [
      {
        title: 'How many columns fit?',
        goal: 'Work out the columns of an intrinsic grid with a gap.',
        code: css(`.recipes {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 16px;
}
/* The container is 1000px wide. */`),
        steps: [
          'n columns need n × 220px plus (n − 1) × 16px of gaps.',
          'Four columns need 880 + 48 = 928px, which fits; five need 1100 + 64 = 1164px, which does not.',
          'So there are four tracks, and `1fr` shares the remaining width: (1000 − 48) / 4 = 238px each.',
          'With only two recipes, `auto-fit` collapses the two empty tracks (and their gaps), so the two cards become (1000 − 16) / 2 = 492px wide. With `auto-fill` the empty tracks remain and the two cards stay 238px.',
        ],
      },
      {
        title: 'A card that adapts to its slot',
        goal: 'Show a card stacked in a narrow sidebar and side by side in a wide column.',
        code: css(`.card-slot {
  container-type: inline-size;
}

.product-card {
  display: grid;
  gap: 0.75rem;
}

@container (width >= 30rem) {
  .product-card {
    grid-template-columns: 10rem 1fr;
  }
}

.product-card h3 {
  font-size: clamp(1rem, 4cqi, 1.5rem);
}`),
        steps: [
          '`.card-slot` is the wrapper the page puts around each card; it becomes the query container.',
          'In a slot narrower than 30rem the card stays one column, whatever the viewport width.',
          'In a wider slot the image and the text sit side by side.',
          'The heading size follows the slot’s width through `cqi`, limited by `clamp()` to between 1rem and 1.5rem.',
        ],
      },
      {
        title: 'Fluid type with limits',
        goal: 'Scale a heading smoothly between a minimum and a maximum.',
        code: css(`h1 {
  font-size: clamp(1.25rem, 0.9rem + 1.5vw, 2rem);
}
/* 1.25rem = 20px, 0.9rem = 14.4px and 2rem = 32px
   with the default 16px root size. */`),
        steps: [
          '`clamp(min, preferred, max)` uses the preferred value, but never less than min or more than max.',
          'At a 1000px viewport: 14.4 + 15 = 29.4px, within the limits.',
          'At 320px: 14.4 + 4.8 = 19.2px, below the minimum, so the heading is 20px.',
          'At 1400px: 14.4 + 21 = 35.4px, above the maximum, so it is 32px.',
          'The `rem` part of the preferred value keeps the size responsive to the user’s font setting; a pure `vw` size would ignore zoom-by-font-size.',
        ],
      },
      {
        title: 'Images that never overflow',
        goal: 'Keep images inside narrow containers without distortion or layout shift.',
        code: css(`img,
video {
  max-width: 100%;
  height: auto;
}`),
        steps: [
          '`max-width: 100%` lets an image shrink to its container but never stretch beyond its natural size.',
          '`height: auto` keeps the aspect ratio when the width changes.',
          'With `width` and `height` attributes on each `<img>`, the browser knows the ratio before the file loads and reserves the space, so the page does not jump.',
          'Use `width: 100%` instead when images should always fill the column, even if that enlarges small ones.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Breakpoints in the wrong order',
        text: 'With `min-width` queries, a wide screen matches several of them. If the larger breakpoint comes first, the smaller one overrides it because it is later. Sort mobile-first queries from small to large (and desktop-first `max-width` queries from large to small).',
      },
      {
        title: '`width: 100vw` for full-width sections',
        text: 'On desktops with classic scroll bars, `100vw` includes the vertical scroll bar, so the element is wider than the page and causes a horizontal scroll. A block element is already full width; use `width: 100%` or nothing.',
      },
      {
        title: '`height: 100vh` on phones',
        text: 'Full-screen panels sized with `vh` hide their bottom edge behind the mobile toolbar. Use `100dvh` (or `min-height: 100svh` for content that must fit when toolbars are visible).',
      },
      {
        title: 'Expecting media query `em` to follow the root font size',
        text: 'A style sheet that sets `html { font-size: 62.5% }` makes `1rem` 10px inside rules, but `(width >= 48em)` still means 768px. Write breakpoints with that in mind, or in `px` if you prefer.',
      },
      {
        title: 'Viewport queries for reusable components',
        text: 'A card that switches layout at a viewport width breaks when the same card appears in a narrow sidebar on a wide screen. Components should respond to their container with `@container`; keep media queries for the page layout.',
      },
    ],
    api: [
      {
        name: '@media',
        signature: '@media (width >= 40rem) { … }',
        summary: 'Applies rules when the viewport matches; mobile first uses lower bounds.',
      },
      {
        name: 'repeat(auto-fit | auto-fill, …)',
        signature: 'repeat(auto-fit, minmax(14rem, 1fr))',
        summary: 'As many tracks as fit; `auto-fit` collapses empty ones.',
      },
      {
        name: 'clamp()',
        signature: 'clamp(min, preferred, max)',
        summary: 'A fluid value with a lower and an upper limit.',
      },
      {
        name: 'container-type / @container',
        signature: 'container-type: inline-size; @container (width >= 30rem) { … }',
        summary: 'Makes an ancestor a query container and tests its size.',
      },
      {
        name: 'Units',
        signature: 'rem em % vw vh dvh svh lvh cqi',
        summary: 'Root font, own font, containing block, viewport, dynamic viewport, container.',
      },
    ],
    patterns: [
      {
        title: 'Few breakpoints, intrinsic components',
        text: 'Modern style sheets use a handful of page-level breakpoints and let most components size themselves with `minmax()`, wrapping flex rows and container queries. Fewer breakpoints means fewer combinations to test.',
      },
      {
        title: 'Design tokens with `clamp()`',
        text: 'Type scales and spacing scales are often defined once as custom properties with `clamp()` values, such as a step that grows from 1rem to 1.5rem, so headings and section padding scale smoothly without any media query.',
      },
    ],
    docs: [
      doc(
        'MDN: Using media queries',
        'https://developer.mozilla.org/en-US/docs/Web/CSS/CSS_media_queries/Using_media_queries',
      ),
      doc(
        'MDN: Container queries',
        'https://developer.mozilla.org/en-US/docs/Web/CSS/CSS_containment/Container_queries',
      ),
      doc('MDN: clamp()', 'https://developer.mozilla.org/en-US/docs/Web/CSS/clamp'),
      doc('web.dev: Learn Responsive Design', 'https://web.dev/learn/design'),
    ],
  },
  {
    skillId: 'css-overflow',
    version: 1,
    versions: 'CSS Overflow Level 3 and 4, as implemented by current browsers',
    summary:
      'What happens to content that does not fit its box: letting it spill, clipping it, scrolling it or truncating it with an ellipsis, and why flex and grid items refuse to shrink until you let them.',
    objectives: [
      'Choose between `visible`, `hidden`, `clip`, `scroll` and `auto`.',
      'Build a working scroll container and a single-line ellipsis.',
      'Fix flex and grid items that overflow because of their automatic minimum size.',
      'Explain how clipping affects positioned descendants, outlines and sticky elements.',
      'Break long words and clamp text to several lines.',
    ],
    introduction: [
      {
        kind: 'paragraph',
        text: 'Content overflows when a box is smaller than what it contains: a fixed height with long text, a narrow column with a long URL, a row with too many items. CSS never resizes the content to fit by itself. The `overflow` property decides what happens to the part that sticks out, and it can be set per axis with `overflow-x` and `overflow-y`.',
      },
      {
        kind: 'list',
        items: [
          '`visible` (the default): the content is painted outside the box and may overlap what follows.',
          '`hidden`: clipped at the padding edge, no scroll bars, but still scrollable by script and by focusing into it.',
          '`clip`: clipped like `hidden`, but the box does not become a scroll container at all.',
          '`scroll`: a scroll container that always reserves scroll bars on systems that show them.',
          '`auto`: a scroll container whose scroll bars appear only when the content overflows.',
        ],
      },
      {
        kind: 'code',
        caption: 'A message list that scrolls inside a panel.',
        code: css(`.inbox {
  max-height: 28rem;          /* without a limit, it just grows */
  overflow-y: auto;
  overscroll-behavior: contain;   /* do not scroll the page at the end */
  scrollbar-gutter: stable;   /* reserve the scroll bar space up front */
}`),
      },
      {
        kind: 'note',
        tone: 'tip',
        text: 'A box only overflows if its size is limited. `height`, `max-height` or a parent that constrains it (a grid track, a flex container with a fixed height) must come first; `overflow` alone never makes anything scroll.',
      },
    ],
    concepts: [
      {
        term: 'Scroll containers',
        text: '`hidden`, `scroll` and `auto` make the box a scroll container. That has side effects: it becomes the box that sticky descendants stick within, it creates a new block formatting context (so it contains floats and child margins), and its automatic minimum size as a flex or grid item drops to zero.',
      },
      {
        term: 'Mixed axes',
        text: '`visible` cannot be combined with a scrolling value on the other axis. If one axis is `hidden`, `scroll` or `auto`, a `visible` on the other computes to `auto`. `clip` and `visible` can be combined, so `overflow-x: clip` clips sideways without touching vertical behavior.',
      },
      {
        term: 'Single-line ellipsis',
        text: '`text-overflow: ellipsis` draws "…" where text is clipped at the end of a line. It needs three things on a block or inline-block box with a limited width: `white-space: nowrap` so the text overflows instead of wrapping, `overflow: hidden` (or `clip`) so it is clipped, and the `text-overflow` itself.',
      },
      {
        term: 'Automatic minimum size',
        text: 'Flex and grid items have `min-width: auto` by default, which means "not narrower than my content’s minimum width". A long unwrapped title therefore stops its item from shrinking, and the row overflows instead of the text truncating. `min-width: 0` on the item removes that floor; an `overflow` value other than `visible` on the item has the same effect. In grids, `minmax(0, 1fr)` does it at the track level.',
      },
      {
        term: 'Clipping and positioned descendants',
        text: 'A clipping box cuts off everything inside it whose containing block is the box itself or one of its descendants. An absolutely positioned menu whose containing block is inside the card is clipped by the card; no `z-index` changes that. A fixed element (or one in the top layer) escapes.',
      },
      {
        term: 'Breaking long words',
        text: 'Text only wraps at break opportunities such as spaces. `overflow-wrap: anywhere` allows a break inside a word when it would otherwise overflow, and lets the word’s width stop counting toward the box’s minimum size; `break-word` breaks the same way but keeps that minimum.',
      },
    ],
    examples: [
      {
        title: 'An ellipsis inside a flex row',
        goal: 'Truncate a long file path in a row with a fixed icon and a size label.',
        code: css(`.file-row {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.file-row .icon { flex: none; }
.file-row .size { flex: none; }

.file-row .path {
  flex: 1;
  min-width: 0;               /* allow shrinking below the text width */
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}`),
        steps: [
          '`white-space: nowrap` keeps the path on one line, and `overflow: hidden` clips it.',
          'Without `min-width: 0`, the path item’s minimum width would be the whole unwrapped path, so it would push the size label off the screen.',
          'Because the item here clips its own content, its `overflow: hidden` alone already lowers the minimum to zero; `min-width: 0` makes the intent explicit.',
          'When the text sits in a child of the flex item, the item itself needs `min-width: 0` (or `overflow: hidden`), because the child’s nowrap text sets the item’s minimum width.',
        ],
      },
      {
        title: 'Code blocks inside a grid column',
        goal: 'Make a long line of code scroll inside its block instead of widening the page.',
        code: css(`.docs-layout {
  display: grid;
  grid-template-columns: 15rem minmax(0, 1fr);
}

.docs-layout pre {
  overflow-x: auto;
}`),
        steps: [
          'With a plain `1fr`, the content column’s minimum would be the width of the longest code line, so the whole page would scroll sideways.',
          '`minmax(0, 1fr)` lets the column be narrower than its content.',
          'The `<pre>` is now limited by the column, overflows it, and its `overflow-x: auto` turns that into a scroll bar on the code block only.',
        ],
      },
      {
        title: 'Clamping text to three lines',
        goal: 'Show at most three lines of a description, ending in an ellipsis.',
        code: css(`.teaser {
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 3;
  overflow: hidden;
}`),
        steps: [
          '`text-overflow` only handles a single line, so multi-line truncation needs line clamping.',
          'This prefixed combination is specified for compatibility and works in all current browsers; all four declarations are needed.',
          'The full text is still in the DOM, so screen readers read all of it. Offer a "Show more" control if sighted users need the rest.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'An ellipsis rule on an inline element',
        text: '`width` does not apply to inline boxes, and `overflow` applies to block containers, so the rule does nothing on a plain `<span>` or `<a>`. Add `display: block` or `inline-block` (or make it a flex item).',
      },
      {
        title: '`overflow: hidden` to hide a horizontal scroll bar',
        text: 'Hiding overflow on `body` or a page wrapper hides the symptom of an element that is too wide, and turns the wrapper into a scroll container that breaks `position: sticky` below it. Find the wide element (often a `100vw` block or a long word) and fix it, or use `overflow-x: clip`.',
      },
      {
        title: 'A dropdown cut off by its card',
        text: 'A card with `overflow: hidden` (for rounded image corners, say) clips an absolutely positioned menu inside it. Clip only the image (`overflow: clip` or `border-radius` on the image itself), or show the menu in the top layer with `popover`.',
      },
      {
        title: 'Focus outlines clipped at the edges',
        text: 'Outlines are drawn outside an element’s border and are clipped by an ancestor’s overflow like any other content. Give the clipping container a little padding, or use a negative `outline-offset` on the controls inside.',
      },
      {
        title: 'Setting `overflow-x: hidden` and getting a vertical scroll bar',
        text: 'The other axis silently becomes `auto`, so a box that was meant to overflow vertically now scrolls. Use `overflow-x: clip` when you only want to cut off one axis.',
      },
    ],
    api: [
      {
        name: 'overflow',
        signature: 'visible | hidden | clip | scroll | auto',
        summary: 'What happens to content outside the box; per axis with `overflow-x/-y`.',
      },
      {
        name: 'text-overflow',
        signature: 'text-overflow: ellipsis',
        summary: 'Marks clipped single-line text with "…".',
      },
      {
        name: 'white-space',
        signature: 'white-space: nowrap',
        summary: 'Prevents wrapping so text stays on one line.',
      },
      {
        name: 'overflow-wrap',
        signature: 'overflow-wrap: anywhere | break-word',
        summary: 'Allows breaks inside long words that would overflow.',
      },
      {
        name: '-webkit-line-clamp',
        signature: 'display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 3',
        summary: 'Limits text to a number of lines, with an ellipsis.',
      },
      {
        name: 'scrollbar-gutter',
        signature: 'scrollbar-gutter: stable',
        summary: 'Reserves the scroll bar’s space so content does not shift.',
      },
      {
        name: 'overscroll-behavior',
        signature: 'overscroll-behavior: contain',
        summary: 'Stops scrolling from chaining to the page at the edges.',
      },
    ],
    patterns: [
      {
        title: 'Scrolling regions in app layouts',
        text: 'App shells often fix the header and let only the content pane scroll: a full-height grid with `grid-template-rows: auto minmax(0, 1fr)` and `overflow-y: auto` on the second row. The `minmax(0, …)` is what lets the row be shorter than its content so it can scroll.',
      },
      {
        title: 'Wide tables on small screens',
        text: 'Data tables are wrapped in a container with `overflow-x: auto`, so only the table scrolls sideways. The rest of the page keeps its width, and the table keeps its structure.',
      },
    ],
    docs: [
      doc('MDN: overflow', 'https://developer.mozilla.org/en-US/docs/Web/CSS/overflow'),
      doc('MDN: text-overflow', 'https://developer.mozilla.org/en-US/docs/Web/CSS/text-overflow'),
      doc('MDN: overflow-wrap', 'https://developer.mozilla.org/en-US/docs/Web/CSS/overflow-wrap'),
    ],
  },
  {
    skillId: 'css-form-styling',
    version: 1,
    versions: 'CSS Selectors Level 4 and CSS UI Level 4, as implemented by current browsers',
    summary:
      'Styling form controls and their states (focus, validity, disabled, checked) with pseudo-classes, so forms look like the rest of the site and stay usable with a keyboard and in high-contrast modes.',
    objectives: [
      'Style focus with `:focus-visible`, and highlight a field’s group with `:focus-within` or `:has()`.',
      'Show validation styles only after the user has interacted, with `:user-invalid` and `:user-valid`.',
      'Use state pseudo-classes such as `:disabled`, `:checked` and `:placeholder-shown`, and know how they differ from attribute selectors.',
      'Adapt native controls with `font: inherit`, `accent-color` and `color-scheme`, and know what `appearance: none` hands over to you.',
      'Keep focus indicators visible in forced-colors mode.',
    ],
    introduction: [
      {
        kind: 'paragraph',
        text: 'Form controls come with browser styles of their own and with states that change as people use them: focused, checked, disabled, invalid. CSS exposes those states as pseudo-classes, so a style sheet can react to them without any script. The goal is a form that looks like the site and still tells every user where they are and what went wrong.',
      },
      {
        kind: 'code',
        caption: 'A small base for form controls.',
        code: css(`input,
select,
textarea,
button {
  font: inherit;                 /* controls do not inherit fonts by default */
}

:root {
  accent-color: #0f766e;         /* checkboxes, radios, range, progress */
  color-scheme: light dark;      /* native controls follow the color scheme */
}

:focus-visible {
  outline: 3px solid #7c3aed;
  outline-offset: 2px;
}`),
      },
      {
        kind: 'list',
        items: [
          'Browsers give controls their own `font`, which beats inheritance; `font: inherit` makes them use the page font and size.',
          '`accent-color` tints checkboxes, radio buttons, range sliders and progress bars while keeping their native behavior.',
          '`color-scheme` lets native controls and scroll bars switch to dark styling when the page supports it.',
          'One `:focus-visible` rule gives every focusable element a clear indicator when the browser decides one should show.',
        ],
      },
      {
        kind: 'note',
        tone: 'warning',
        text: 'Never remove the focus outline without putting something equally visible in its place. Focus still moves; keyboard users just can no longer see it.',
      },
    ],
    concepts: [
      {
        term: '`:focus` versus `:focus-visible`',
        text: '`:focus` matches the focused element however it got focus. `:focus-visible` matches when the browser thinks an indicator should be shown: after keyboard navigation, but usually not after clicking a button with the mouse. Text fields are an exception: they match `:focus-visible` even when clicked, because the indicator shows where typing will go.',
      },
      {
        term: 'Focus in groups',
        text: '`:focus-within` matches an element that has focus or contains the focused element, so a field wrapper can highlight while its input is focused. `:has(:focus-visible)` does the same but only for visible focus. The wrapper itself never matches `:focus`.',
      },
      {
        term: 'Validity pseudo-classes',
        text: '`:invalid` and `:valid` reflect the constraint checks at all times, so an empty required field is `:invalid` the moment the page loads. `:user-invalid` and `:user-valid` wait until the user has changed the field and left it, or tried to submit. An empty field without `required` is valid even if its type has a format, because format checks only run on non-empty values. A `<form>` and a `<fieldset>` match `:invalid` while any control inside is invalid.',
      },
      {
        term: 'State versus attribute',
        text: '`:disabled` matches the actual state, including controls disabled by a surrounding `<fieldset disabled>`; `[disabled]` only matches the attribute on the element itself. In the same way, `:checked` follows what the user did, while `[checked]` only reflects the initial markup.',
      },
      {
        term: '`:placeholder-shown`',
        text: 'Matches an input or textarea while its placeholder is visible, which in practice means while it is empty. It is the hook for floating-label designs. `:empty` is not an alternative: it checks for child nodes, which inputs never have.',
      },
      {
        term: '`appearance: none`',
        text: 'Removes the native drawing of a control such as a checkbox or select, but not its behavior: it is still a checkbox for the keyboard, forms and assistive technology. Every visual state (unchecked, checked, focus, disabled, invalid) then has to be drawn by your CSS.',
      },
    ],
    examples: [
      {
        title: 'Errors only after interaction',
        goal: 'Mark invalid fields and show their messages once the user has had a chance to fill them.',
        code: css(`.form-row input:user-invalid {
  border-color: #b91c1c;
}

.form-row .error-text {
  display: none;
  color: #b91c1c;
}

/* The message follows the input in the markup */
.form-row input:user-invalid + .error-text {
  display: block;
}

/* The label comes before the input, so select it through :has() */
.form-row:has(input:user-invalid) .row-label {
  color: #b91c1c;
}`),
        steps: [
          'Nothing is red on page load, even though empty required fields are already `:invalid`.',
          'After the user leaves a field with a bad value, or submits, the border, the message and the label change.',
          'The `+` combinator only looks forward, so it can reach a message after the input but never a label before it.',
          '`:has()` on the row selects it by its input’s state, which reaches any element in the row. Pair these styles with `aria-invalid` and `aria-describedby` in the markup so the error is announced, not only colored.',
        ],
      },
      {
        title: 'A custom checkbox',
        goal: 'Replace the native look of a checkbox while keeping every state visible.',
        code: css(`.check {
  appearance: none;
  width: 1.25rem;
  height: 1.25rem;
  border: 2px solid #475569;
  border-radius: 0.25rem;
  display: inline-grid;
  place-content: center;
}

.check::before {
  content: "";
  width: 0.65rem;
  height: 0.65rem;
  clip-path: polygon(14% 44%, 0 65%, 50% 100%, 100% 16%, 80% 0%, 43% 62%);
  background: currentColor;
  transform: scale(0);
}

.check:checked::before { transform: scale(1); }
.check:focus-visible   { outline: 3px solid #7c3aed; outline-offset: 2px; }
.check:disabled        { opacity: 0.5; cursor: not-allowed; }`),
        steps: [
          '`appearance: none` removes the native box; the element still toggles, submits and is announced as a checkbox.',
          'The check mark is a pseudo-element shown only in the `:checked` state.',
          'Focus and disabled states have to be drawn too, or keyboard users lose track of the control.',
          'Test the result in forced-colors mode as well (`@media (forced-colors: active)`), where author colors are replaced by system colors. If you only need a brand color, `accent-color` is far less work.',
        ],
      },
      {
        title: 'A floating label',
        goal: 'Show the label inside an empty field and move it up once the field has a value.',
        code: css(`/* <div class="float"><input placeholder=" " id="q"><label for="q">Search</label></div> */
.float { position: relative; }

.float label {
  position: absolute;
  left: 0.75rem;
  top: 0.75rem;
  transition: transform 150ms, font-size 150ms;
}

.float input:not(:placeholder-shown) + label,
.float input:focus + label {
  transform: translateY(-1.1rem);
  font-size: 0.75rem;
}`),
        steps: [
          'The input has a placeholder of a single space, so `:placeholder-shown` tells empty from filled.',
          'The label comes after the input in the markup so the `+` combinator can reach it; it is still a real label with `for`.',
          'When the field is focused or has a value, the label moves up and shrinks.',
          'Keep the moved label large enough and with enough contrast to read, since it is the only visible name of the field.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Removing outlines, or showing focus on hover only',
        text: '`outline: none` on `:focus` hides where keyboard users are, and `:hover` styles never reach keyboard or touch users. Style `:focus-visible` with a clearly visible outline instead.',
      },
      {
        title: 'Red fields before anyone typed',
        text: 'Styling `:invalid` paints every empty required field as an error on page load. Use `:user-invalid`, which waits for interaction or a submit attempt.',
      },
      {
        title: 'Focus rings made only of `box-shadow`',
        text: 'Forced-colors (high contrast) modes remove box shadows but keep outlines, recolored to the system palette. If you design the ring with a shadow, also set `outline: 2px solid transparent`, which becomes visible in that mode.',
        right: fragment(
          'css',
          `.btn:focus-visible {
  box-shadow: 0 0 0 4px #c4b5fd;
  outline: 2px solid transparent;
}`,
        ),
      },
      {
        title: 'Selecting disabled controls with `[disabled]`',
        text: 'Controls disabled by a `<fieldset disabled>` do not have the attribute themselves, so `input[disabled]` misses them. `:disabled` matches the real state.',
      },
      {
        title: 'Styling a label with a sibling combinator that looks backward',
        text: 'Labels usually come before their inputs, and `+` and `~` only select later siblings. Select the label with `label:has(+ input:checked)` or style a common wrapper with `:has()`.',
      },
    ],
    api: [
      {
        name: ':focus-visible',
        summary: 'Focused, and the browser decides an indicator should show.',
      },
      {
        name: ':focus-within',
        summary: 'The element or one of its descendants has focus.',
      },
      {
        name: ':user-invalid / :user-valid',
        summary: 'Validity, but only after the user interacted or tried to submit.',
      },
      {
        name: ':invalid / :valid',
        summary: 'Validity at all times; also on `<form>` and `<fieldset>`.',
      },
      {
        name: ':disabled / :checked / :required / :placeholder-shown',
        summary: 'Live states of controls.',
      },
      {
        name: 'accent-color',
        signature: 'accent-color: #0f766e',
        summary: 'Brand color for checkboxes, radios, range and progress.',
      },
      {
        name: 'appearance',
        signature: 'appearance: none',
        summary: 'Removes native drawing; behavior and semantics remain.',
      },
      {
        name: 'outline / outline-offset',
        signature: 'outline: 3px solid; outline-offset: 2px',
        summary: 'Focus ring that takes no space and survives forced colors.',
      },
    ],
    patterns: [
      {
        title: 'One focus style for the whole site',
        text: 'Design systems define a single focus ring (often as custom properties for color, width and offset) applied with `:focus-visible` on every interactive element, and only adjust the offset for elements inside tight or clipping containers.',
      },
      {
        title: 'Field components with `:has()`',
        text: 'A field wrapper containing a label, input, hint and error can style everything from its input’s state: `:has(:user-invalid)` for errors, `:has(:disabled)` for a dimmed row, `:has(:focus-visible)` for a highlighted group. The markup stays simple and no script has to toggle classes.',
      },
    ],
    docs: [
      doc('MDN: :focus-visible', 'https://developer.mozilla.org/en-US/docs/Web/CSS/:focus-visible'),
      doc('MDN: :user-invalid', 'https://developer.mozilla.org/en-US/docs/Web/CSS/:user-invalid'),
      doc('MDN: accent-color', 'https://developer.mozilla.org/en-US/docs/Web/CSS/accent-color'),
      doc('web.dev: Learn Forms', 'https://web.dev/learn/forms'),
    ],
  },
];
