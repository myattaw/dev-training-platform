import type { QuestionSource } from '@pracstack/content-model';
import { choiceFamilyFor, multiSelectFamily, scenarioFamily } from '../angular/builders';
import { css, html } from '../helpers';

/**
 * CSS layout foundations for application development. Nothing here is
 * executed: every answer key follows the CSS specifications (Selectors 4,
 * Cascade 5, Box Model, Flexbox, Grid, Positioning, Overflow) as current
 * browsers implement them. Code assumes no other styles apply unless stated.
 */

// ---------------------------------------------------------------- selectors

export const selectorsQuestions: readonly QuestionSource[] = [
  ...choiceFamilyFor(
    'css-selectors-basic',
    1,
    'A `.` means class, a `#` means id, a bare name means element type.',
    [
      {
        key: 'class',
        question: 'What does the selector `.card` match?',
        correct: 'Every element whose `class` attribute contains `card`',
        wrong: [
          'Every `<card>` element',
          'The element with `id="card"`',
          'Only the first element with the class `card`',
        ],
        why: 'A class selector matches every element that has that class, among any others it has.',
      },
      {
        key: 'id',
        question: 'What does the selector `#main` match?',
        correct: 'The element with `id="main"`',
        wrong: [
          'Every `<main>` element',
          'Every element with the class `main`',
          'Every element with `name="main"`',
        ],
        why: '`#` selects by `id`; `main` alone would select `<main>` elements.',
      },
      {
        key: 'list',
        question: 'What does `h1, h2 { margin: 0; }` apply to?',
        correct: 'All `<h1>` elements and all `<h2>` elements',
        wrong: [
          'Only `<h2>` elements inside an `<h1>`',
          'Only an `<h2>` directly after an `<h1>`',
          'Only elements that are both `<h1>` and `<h2>`',
        ],
        why: 'A comma makes a selector list: the rule applies to elements matching any of the selectors.',
      },
    ],
  ),
  ...scenarioFamily(
    'css-selectors-combinators',
    2,
    'A space means anywhere inside, `>` direct child, `+` the next sibling, `~` any later sibling.',
    [
      {
        key: 'adjacent',
        scenario: 'Look at the style and the markup.',
        question: 'Which paragraphs are red?',
        code: html(
          '<style>\n  h2 + p { color: red; }\n</style>\n<h2>Title</h2>\n<p>One</p>\n<p>Two</p>\n<div><p>Three</p></div>',
        ),
        correct: 'Only "One"',
        wrong: ['"One" and "Two"', '"One", "Two" and "Three"', 'None of them'],
        why: '`h2 + p` matches a `p` that immediately follows an `h2` with the same parent. "Two" follows a `p`, and "Three" is inside a `div`.',
      },
      {
        key: 'general-sibling',
        scenario: 'Look at the style and the markup.',
        question: 'Which paragraphs are red?',
        code: html(
          '<style>\n  h2 ~ p { color: red; }\n</style>\n<h2>Title</h2>\n<p>One</p>\n<p>Two</p>\n<div><p>Three</p></div>',
        ),
        correct: '"One" and "Two"',
        wrong: ['Only "One"', '"One", "Two" and "Three"', 'Only "Three"'],
        why: '`~` matches every later sibling `p` of the `h2`. "Three" is a child of the `div`, not a sibling of the `h2`.',
      },
      {
        key: 'child',
        scenario: 'Look at the style and the markup.',
        question: 'Which links are bold?',
        code: html(
          '<style>\n  .menu > a { font-weight: bold; }\n</style>\n<nav class="menu">\n  <a href="/">Home</a>\n  <span><a href="/help">Help</a></span>\n</nav>',
        ),
        correct: 'Only "Home"',
        wrong: ['Only "Help"', 'Both links', 'Neither link'],
        why: '`>` matches direct children only; "Help" is inside a `span`.',
      },
      {
        key: 'descendant',
        scenario: 'Look at the style and the markup.',
        question: 'Which links are bold?',
        code: html(
          '<style>\n  .menu a { font-weight: bold; }\n</style>\n<nav class="menu">\n  <a href="/">Home</a>\n  <span><a href="/help">Help</a></span>\n</nav>\n<a href="/about">About</a>',
        ),
        correct: '"Home" and "Help"',
        wrong: ['Only "Home"', 'All three links', 'Only "About"'],
        why: 'A space is the descendant combinator: any `a` at any depth inside `.menu`. "About" is outside it.',
      },
    ],
  ),
  ...choiceFamilyFor(
    'css-selectors-attribute',
    2,
    'Square brackets test attributes: presence, exact value or part of the value.',
    [
      {
        key: 'exists',
        question: 'What does `button[disabled]` match?',
        correct: 'Buttons that have a `disabled` attribute, whatever its value',
        wrong: [
          'Buttons whose `disabled` attribute is `"true"`',
          'Buttons that are not disabled',
          'Buttons inside a disabled form',
        ],
        why: 'A bare `[attr]` only checks that the attribute is present.',
      },
      {
        key: 'exact',
        question: 'Which selector matches only checkboxes?',
        correct: '`input[type="checkbox"]`',
        wrong: ['`input.checkbox`', '`input:checkbox`', '`checkbox[input]`'],
        why: 'An attribute selector `[type="checkbox"]` matches elements whose `type` attribute is exactly `checkbox`. `input.checkbox` would need a class, `input:checkbox` is jQuery syntax rather than CSS, and `checkbox[input]` looks for a `<checkbox>` element.',
      },
      {
        key: 'prefix',
        question: 'What does `a[href^="https:"]` match?',
        correct: 'Links whose `href` starts with `https:`',
        wrong: [
          'Links whose `href` contains `https:` anywhere',
          'Links whose `href` ends with `https:`',
          'Links that are not secure',
        ],
        why: '`^=` means "starts with"; `$=` is "ends with" and `*=` is "contains".',
      },
    ],
  ),
  ...scenarioFamily(
    'css-selectors-structural',
    3,
    '`:first-child` looks at all siblings; `:first-of-type` only at siblings of the same element type.',
    [
      {
        key: 'first-child',
        scenario: 'Look at the style and the markup.',
        question: 'Which paragraphs are red?',
        code: html(
          '<style>\n  .list p:first-child { color: red; }\n</style>\n<div class="list">\n  <h3>Tasks</h3>\n  <p>A</p>\n  <p>B</p>\n</div>',
        ),
        correct: 'None of them',
        wrong: ['Only "A"', '"A" and "B"', 'Only "B"'],
        why: 'The first child of `.list` is the `h3`, so no `p` is a first child.',
      },
      {
        key: 'first-of-type',
        scenario: 'Look at the style and the markup.',
        question: 'Which paragraphs are red?',
        code: html(
          '<style>\n  .list p:first-of-type { color: red; }\n</style>\n<div class="list">\n  <h3>Tasks</h3>\n  <p>A</p>\n  <p>B</p>\n</div>',
        ),
        correct: 'Only "A"',
        wrong: ['None of them', '"A" and "B"', 'Only "B"'],
        why: '`:first-of-type` ignores siblings of other types, so "A" is the first `p`.',
      },
      {
        key: 'nth-child',
        scenario: 'A list has five items and this style.',
        question: 'Which items get the background?',
        code: css('li:nth-child(2n + 1) {\n  background: #eee;\n}'),
        correct: 'Items 1, 3 and 5',
        wrong: ['Items 2 and 4', 'Items 1 and 2', 'Only item 1'],
        why: '`2n + 1` gives 1, 3, 5, … for n = 0, 1, 2; it is the same as `:nth-child(odd)`.',
      },
    ],
  ),
  ...multiSelectFamily(
    'css-selectors-not-has',
    4,
    '`:not()` excludes matches; `:has()` matches an element by what it contains.',
    [
      {
        key: 'not',
        question: 'Which of these buttons does `button:not(.primary)` match?',
        options: [
          '`<button>Cancel</button>`',
          '`<button class="link">Details</button>`',
          '`<button class="primary">Save</button>`',
          '`<button class="primary large">Pay</button>`',
        ],
        correct: ['`<button>Cancel</button>`', '`<button class="link">Details</button>`'],
        why: 'Any button that does not have the class `primary` matches, including ones with no class. Extra classes do not help a `primary` button escape.',
      },
      {
        key: 'has',
        question: 'Which elements does `.field:has(input:invalid)` match?',
        options: [
          'A `.field` whose direct child input is invalid',
          'A `.field` with an invalid input nested inside a `<div>` within it',
          'A `.field` whose only input is valid',
          'The invalid `input` itself',
        ],
        correct: [
          'A `.field` whose direct child input is invalid',
          'A `.field` with an invalid input nested inside a `<div>` within it',
        ],
        why: '`:has(input:invalid)` matches the `.field` when any descendant matches; the input itself is not selected. Use `:has(> input:invalid)` for direct children only.',
      },
    ],
  ),
  ...choiceFamilyFor(
    'css-selectors-edge-cases',
    5,
    'Some selector rules make a whole rule disappear, or a box never appear.',
    [
      {
        key: 'before-content',
        question:
          'Why does `.badge::before { color: red; width: 8px; height: 8px; }` show nothing?',
        correct:
          'A `::before` box is only generated when `content` is set, for example `content: ""`',
        wrong: [
          'Pseudo-elements need a single colon, `:before`',
          '`::before` only works on `<img>` elements',
          'Pseudo-elements cannot have a width',
        ],
        why: 'Without `content` the pseudo-element is not created at all. (Both `::before` and the legacy `:before` work.)',
      },
      {
        key: 'invalid-list',
        question:
          'A style sheet has `a:hover, a:hovr { color: red; }` (a typo in the second selector). What happens when you hover a link?',
        correct: 'It does not turn red: one invalid selector in a list drops the whole rule',
        wrong: [
          'It turns red: the invalid selector is skipped and `a:hover` still works',
          'All links turn red, hovered or not',
          'The browser stops applying the rest of the style sheet',
        ],
        why: 'A selector list is invalid as a whole if any part is invalid. Only `:is()` and `:where()` take forgiving lists that skip invalid entries.',
      },
    ],
  ),
];

// ---------------------------------------------------------------- cascade

export const cascadeQuestions: readonly QuestionSource[] = [
  ...choiceFamilyFor(
    'css-cascade-order',
    1,
    'When rules tie, the one that comes later wins; some properties are passed down to children.',
    [
      {
        key: 'later-wins',
        question:
          'A style sheet has `p { color: red; }` and, further down, `p { color: blue; }`. What color are paragraphs?',
        correct: 'Blue',
        wrong: ['Red', 'Purple, a mix of both', 'The browser default, because the rules conflict'],
        why: 'With equal importance and specificity, the declaration that appears last wins.',
      },
      {
        key: 'inherited',
        question: 'You set one of these properties on `<body>`. Which one do paragraphs inherit?',
        correct: '`color`',
        wrong: ['`border`', '`padding`', '`margin`'],
        why: 'Text properties such as `color`, `font-family` and `line-height` are inherited; box properties such as `border`, `padding` and `margin` are not.',
      },
    ],
  ),
  ...choiceFamilyFor(
    'css-cascade-specificity',
    2,
    'Compare ids first, then classes (and attributes and pseudo-classes), then element types.',
    [
      {
        key: 'id-vs-class',
        question:
          '`#nav a { color: red; }` comes first and `.menu a { color: blue; }` comes later; both match the same link. What color is it?',
        correct: 'Red, because an id selector is more specific than a class selector',
        wrong: [
          'Blue, because the later rule wins',
          'Blue, because classes are more specific than ids',
          'The browser default, because the rules conflict',
        ],
        why: 'Specificity is compared before order: `#nav a` is (1, 0, 1), `.menu a` is (0, 1, 1).',
      },
      {
        key: 'count',
        question: 'What is the specificity of `.card .title span`?',
        correct: '(0, 2, 1): two classes and one element type',
        wrong: ['(0, 1, 2)', '(0, 0, 3)', '(1, 2, 1)'],
        why: 'Count ids, then classes / attributes / pseudo-classes, then types / pseudo-elements: 0 ids, 2 classes, 1 type.',
      },
      {
        key: 'many-types',
        question: 'Which selector wins for the same element: `div div div p` or `.note`?',
        correct: '`.note`, because one class beats any number of element types',
        wrong: [
          '`div div div p`, because it has four parts',
          'Whichever comes last in the style sheet',
          '`div div div p`, because longer selectors are more specific',
        ],
        why: 'Specificity compares columns, not totals: (0, 1, 0) beats (0, 0, 4).',
      },
    ],
  ),
  ...scenarioFamily(
    'css-cascade-debug',
    3,
    'Work out each rule’s specificity before thinking about order.',
    [
      {
        key: 'override-fails',
        scenario:
          'A button inside `#toolbar` stays gray, although `.btn-primary` is defined later.',
        question: 'Why, and what is the cleanest fix?',
        code: css('#toolbar .btn { background: gray; }\n\n.btn-primary { background: blue; }'),
        correct:
          'The id makes the first rule more specific; lower its specificity (for example use a class instead of `#toolbar`)',
        wrong: [
          'The first rule loads first and is locked; add `!important` to `.btn-primary`',
          '`background` cannot be overridden once set; use `background-color`',
          'Class selectors are applied before id selectors; move `.btn-primary` above',
        ],
        why: '(1, 1, 0) beats (0, 1, 0) regardless of order. `!important` would "work" but starts an escalation; keeping selectors flat is the maintainable fix.',
      },
      {
        key: 'inline',
        scenario:
          'An element is written as `<p class="note" style="color: green">` and the style sheet has `.note { color: red; }`.',
        question: 'What color is the text?',
        correct: 'Green: inline styles beat style-sheet rules that are not `!important`',
        wrong: [
          'Red: style sheets are applied after inline styles',
          'Red: class selectors are more specific than the `style` attribute',
          'Green only until the style sheet finishes loading',
        ],
        why: 'Declarations in the `style` attribute win over any selector-based normal declaration.',
      },
      {
        key: 'order-across-files',
        scenario:
          'The page loads `theme.css` and then `app.css`. Both contain a rule with the selector `.card` setting `padding`.',
        question: 'Which value applies?',
        correct: 'The one in `app.css`, because it comes later in the cascade',
        wrong: [
          'The one in `theme.css`, because it was loaded first',
          'The larger of the two values',
          'Neither: conflicting rules in different files cancel out',
        ],
        why: 'Order of appearance spans all style sheets in the order they are linked, so the later file wins ties.',
      },
    ],
  ),
  ...choiceFamilyFor(
    'css-cascade-important',
    3,
    '`!important` declarations form their own, stronger group in the cascade.',
    [
      {
        key: 'vs-inline',
        question:
          'The style sheet has `p { color: red !important; }` and the element has `style="color: blue"`. What color is it?',
        correct: 'Red: an `!important` declaration beats a normal inline style',
        wrong: [
          'Blue: inline styles always win',
          'Blue: `!important` only works inside `@media` rules',
          'Black: the conflict resets the color',
        ],
        why: 'Importance is compared before specificity, so `!important` in a style sheet beats a normal inline declaration (but not an inline `!important`).',
      },
      {
        key: 'both-important',
        question:
          '`#title { color: red !important; }` and `h1 { color: blue !important; }` both match the same heading. What color is it?',
        correct: 'Red: among `!important` declarations, specificity decides as usual',
        wrong: [
          'Blue: the later `!important` always wins',
          'Blue: element selectors win among important declarations',
          'Neither: two `!important` declarations cancel each other out',
        ],
        why: 'When both are important, the normal comparison resumes: (1, 0, 0) beats (0, 0, 1).',
      },
    ],
  ),
  ...choiceFamilyFor(
    'css-cascade-is-where',
    4,
    '`:where()` always counts zero; `:is()` counts like its most specific argument.',
    [
      {
        key: 'where-zero',
        question: 'What is the specificity of `:where(.card) h2`?',
        correct: '(0, 0, 1)',
        wrong: ['(0, 1, 1)', '(0, 1, 0)', '(0, 0, 2)'],
        why: '`:where()` and everything inside it contribute nothing; only `h2` counts.',
      },
      {
        key: 'is-max',
        question: 'What is the specificity of `:is(#main, .card) h2`?',
        correct: '(1, 0, 1), even for an `h2` matched through `.card`',
        wrong: ['(0, 1, 1)', '(1, 1, 1)', '(0, 0, 1)'],
        why: '`:is()` takes the specificity of its most specific argument (`#main`), whichever argument actually matched.',
      },
      {
        key: 'library-defaults',
        question: 'Why do component libraries and resets often wrap their selectors in `:where()`?',
        correct: 'So their defaults have zero specificity and any app rule overrides them',
        wrong: [
          'So their rules apply before the page is rendered',
          'So their rules are only applied inside shadow DOM',
          'So their rules are faster for the browser to match',
        ],
        why: 'With zero specificity, a simple `.btn` or even `button` in the app wins without `!important`.',
      },
    ],
  ),
  ...scenarioFamily(
    'css-cascade-advanced',
    5,
    'Inheritance and cascade layers are decided before specificity is even looked at.',
    [
      {
        key: 'inherit-vs-direct',
        scenario: 'A paragraph is inside `<div id="app">`.',
        question: 'What color is the paragraph?',
        code: css('#app { color: red; }\n\np { color: blue; }'),
        correct: 'Blue: an inherited value loses to any rule that targets the element itself',
        wrong: [
          'Red: the id selector is more specific',
          'Red: the parent’s color always wins over the child’s',
          'Blue only if `p` comes after `#app` in the HTML',
        ],
        why: 'Specificity only compares rules that match the element. `#app` matches the div; the paragraph just inherits, and any matching declaration beats inheritance.',
      },
      {
        key: 'layers',
        scenario: 'A style sheet uses cascade layers.',
        question: 'What color is a `<button class="btn">`?',
        code: css('@layer components {\n  .btn { color: red; }\n}\n\nbutton { color: blue; }'),
        correct: 'Blue: normal styles outside any layer beat styles inside layers',
        wrong: [
          'Red: `.btn` is more specific than `button`',
          'Red: layered styles always win over unlayered ones',
          'Blue only because the unlayered rule comes later',
        ],
        why: 'Layer order is compared before specificity, and unlayered normal declarations sit above all layers. (For `!important` declarations the order is reversed.)',
      },
    ],
  ),
];

// ---------------------------------------------------------------- box model

export const boxModelQuestions: readonly QuestionSource[] = [
  ...choiceFamilyFor('css-box-layers', 1, 'Picture the box from the inside out.', [
    {
      key: 'order',
      question: 'What are the layers of a CSS box, from the inside out?',
      correct: 'Content, padding, border, margin',
      wrong: [
        'Content, border, padding, margin',
        'Padding, content, border, margin',
        'Content, margin, border, padding',
      ],
      why: 'Padding is the space inside the border; margin is the space outside it.',
    },
    {
      key: 'padding-vs-margin',
      question:
        'You want more space between a card’s border and its text. Which property do you change?',
      correct: '`padding`',
      wrong: ['`margin`', '`gap`', '`border-spacing`'],
      why: 'Padding is inside the border; margin would push the card away from its neighbors instead.',
    },
    {
      key: 'background',
      question: 'By default, which areas does an element’s `background-color` cover?',
      correct: 'The content, padding and border areas, but not the margin',
      wrong: [
        'Only the content area',
        'The content and padding areas only',
        'All areas including the margin',
      ],
      why: 'The default `background-clip` is `border-box`, so the background shows under the border (visible with dashed borders). Margins are always transparent.',
    },
  ]),
  ...scenarioFamily(
    'css-box-width-calc',
    2,
    'Check `box-sizing` to know which parts `width` includes.',
    [
      {
        key: 'content-box',
        scenario: 'The box uses the default `box-sizing`.',
        question: 'How wide is the box from border edge to border edge?',
        code: css('.box {\n  width: 200px;\n  padding: 20px;\n  border: 2px solid;\n}'),
        correct: '244px',
        wrong: ['200px', '240px', '222px'],
        why: 'With `content-box`, `width` is the content only: 200 + 2 × 20 padding + 2 × 2 border = 244px.',
      },
      {
        key: 'border-box',
        scenario: 'The same box now uses `box-sizing: border-box`.',
        question: 'How wide is the box from border edge to border edge?',
        code: css(
          '.box {\n  box-sizing: border-box;\n  width: 200px;\n  padding: 20px;\n  border: 2px solid;\n}',
        ),
        correct: '200px',
        wrong: ['244px', '156px', '240px'],
        why: 'With `border-box`, padding and border are inside the 200px; the content area shrinks to 156px.',
      },
      {
        key: 'with-margin',
        scenario: 'The box uses the default `box-sizing`.',
        question: 'How much horizontal space does it take in its row, margins included?',
        code: css(
          '.box {\n  width: 200px;\n  padding: 20px;\n  border: 2px solid;\n  margin: 10px;\n}',
        ),
        correct: '264px',
        wrong: ['244px', '220px', '254px'],
        why: '244px for the border box plus 10px of margin on each side.',
      },
    ],
  ),
  ...choiceFamilyFor(
    'css-box-sizing',
    2,
    'Think about what happens when you add padding to an element with a fixed or full width.',
    [
      {
        key: 'why-border-box',
        question:
          'Why do many projects start with `*, *::before, *::after { box-sizing: border-box; }`?',
        correct:
          'Widths then include padding and border, so adding padding does not make elements wider',
        wrong: [
          'It makes margins collapse in every direction',
          'It is required for flexbox and grid to work',
          'It removes the default margins of all elements',
        ],
        why: 'With `border-box` a `width: 50%` column stays 50% however much padding it gets, which makes layouts predictable.',
      },
      {
        key: 'full-width-padding',
        question:
          'With the default `box-sizing`, an input has `width: 100%; padding: 0 16px;`. What happens?',
        correct: 'It is 32px wider than its container and overflows it',
        wrong: [
          'It fits exactly; padding is taken from the content',
          'The padding is ignored because the width is 100%',
          'It becomes 32px narrower than its container',
        ],
        why: '100% is the content width; the padding is added on top. `box-sizing: border-box` fixes it.',
      },
    ],
  ),
  ...scenarioFamily(
    'css-box-margin-collapse',
    3,
    'Vertical margins between blocks can merge instead of adding up.',
    [
      {
        key: 'siblings',
        scenario: 'Two paragraphs follow each other in a normal block container.',
        question: 'How big is the gap between them?',
        code: css('.first  { margin-bottom: 20px; }\n.second { margin-top: 30px; }'),
        correct: '30px',
        wrong: ['50px', '20px', '25px'],
        why: 'Adjacent vertical margins collapse into one margin the size of the larger: max(20, 30) = 30px.',
      },
      {
        key: 'parent-child',
        scenario:
          'A `<div class="card">` with no border or padding contains an `<h2>` with `margin-top: 40px` as its first child. The card has a background color.',
        question: 'Where does the 40px of space appear?',
        correct: 'Above the card: the heading’s margin collapses through the card’s top edge',
        wrong: [
          'Inside the card, between its top edge and the heading',
          'Nowhere: margins on the first child are ignored',
          'Half inside and half outside the card',
        ],
        why: 'With nothing separating them (no border, padding or new formatting context), the child’s top margin collapses with the parent’s. Padding, a border or `display: flow-root` on the card stops it.',
      },
      {
        key: 'flex-column',
        scenario:
          'The same two paragraphs (`margin-bottom: 20px` and `margin-top: 30px`) are now items of a container with `display: flex; flex-direction: column`.',
        question: 'How big is the gap between them?',
        correct: '50px',
        wrong: ['30px', '20px', '0px'],
        why: 'Margins of flex items (and grid items) never collapse, so both apply: 20 + 30 = 50px.',
      },
    ],
  ),
  ...choiceFamilyFor(
    'css-box-display',
    4,
    'Inline boxes follow the text; block and inline-block boxes have a size of their own.',
    [
      {
        key: 'inline-width',
        question: 'Why does `span.tag { width: 100px; height: 24px; }` have no effect?',
        correct: '`width` and `height` do not apply to inline boxes such as a `<span>`',
        wrong: [
          'A `<span>` needs `box-sizing: border-box` first',
          'Pixel sizes are ignored on text elements',
          'The values need `!important` to override the browser',
        ],
        why: 'A non-replaced inline box is sized by its text. Use `display: inline-block` (or `inline-flex`) to give it a size and keep it in the line.',
      },
      {
        key: 'inline-vertical-margin',
        question: 'A link inside a paragraph gets `margin: 20px`. What happens?',
        correct:
          'Only the left and right margins push content away; the lines above and below do not move',
        wrong: [
          'All four margins push content away, as for a block',
          'All margins are ignored on inline elements',
          'The link starts a new line with 20px of space around it',
        ],
        why: 'Vertical margins on inline boxes do not affect line height. Horizontal margins do add space in the line.',
      },
      {
        key: 'inline-block',
        question: 'What does `display: inline-block` give an element?',
        correct: 'It sits in the line like text but accepts width, height and vertical margins',
        wrong: [
          'It starts on a new line and fills the full width',
          'It becomes a flex container laid out in a row',
          'It is removed from the flow and placed on top of the text',
        ],
        why: 'An inline-block is a block box on the outside of an inline box: it flows with text but has its own size.',
      },
    ],
  ),
  ...choiceFamilyFor(
    'css-box-percentages',
    5,
    'Percentages are resolved against the containing block, and not always against the dimension you expect.',
    [
      {
        key: 'padding-percent',
        question:
          'An element inside a 400px wide, 100px tall container has `padding-top: 50%`. How much top padding does it get?',
        correct: '200px, because vertical padding percentages refer to the container’s width',
        wrong: [
          '50px, half the container’s height',
          '0, because percentage padding is not allowed',
          'Half of the element’s own height',
        ],
        why: 'All padding and margin percentages are relative to the containing block’s inline size (its width in horizontal writing), on every side.',
      },
      {
        key: 'height-percent',
        question:
          'A child has `height: 50%`, and its parent is an ordinary block whose height is `auto` (it grows with its content). What height does the child get?',
        correct: 'Its content height: the percentage behaves like `auto`',
        wrong: [
          'Half the viewport height',
          'Half the parent’s final content height',
          'Zero, so it disappears',
        ],
        why: 'A percentage height needs a containing block with a definite height; otherwise it computes to `auto`. Give the parent a height, or use flexbox or grid.',
      },
    ],
  ),
];

// ---------------------------------------------------------------- flexbox

export const flexboxQuestions: readonly QuestionSource[] = [
  ...choiceFamilyFor(
    'css-flex-axes',
    1,
    'Flexbox has a main axis (along `flex-direction`) and a cross axis.',
    [
      {
        key: 'default-direction',
        question: 'How are the children of `display: flex` laid out by default?',
        correct: 'In a single row, side by side',
        wrong: [
          'In a column, one below the other',
          'In a grid that wraps',
          'Stacked on top of each other',
        ],
        why: 'The default `flex-direction` is `row` and `flex-wrap` is `nowrap`.',
      },
      {
        key: 'justify',
        question:
          'In a row flex container, which property spreads items horizontally (for example `space-between`)?',
        correct: '`justify-content`',
        wrong: ['`align-items`', '`align-content`', '`text-align`'],
        why: '`justify-content` distributes space along the main axis, which is horizontal for a row.',
      },
      {
        key: 'align',
        question: 'In a row flex container, which property aligns items vertically?',
        correct: '`align-items`',
        wrong: ['`justify-content`', '`vertical-align`', '`justify-items`'],
        why: '`align-items` works on the cross axis. `vertical-align` does not affect flex items.',
      },
    ],
  ),
  ...scenarioFamily('css-flex-alignment', 2, 'Decide which axis is the main axis first.', [
    {
      key: 'center',
      scenario: 'A 300px tall panel must show a spinner in its exact center.',
      question: 'Which rule on the panel does it?',
      correct: '`display: flex; justify-content: center; align-items: center;`',
      wrong: [
        '`display: flex; text-align: center; vertical-align: middle;`',
        '`display: flex; align-content: center;`',
        '`display: block; margin: auto;`',
      ],
      why: '`justify-content` centers on the main axis and `align-items` on the cross axis.',
    },
    {
      key: 'column',
      scenario:
        'A container has `display: flex; flex-direction: column; height: 400px; justify-content: center;`.',
      question: 'How are its items placed?',
      correct: 'Vertically centered in the 400px',
      wrong: [
        'Horizontally centered, at the top',
        'Centered in both directions',
        'At the top left, because `justify-content` only works in rows',
      ],
      why: 'In a column the main axis is vertical, so `justify-content` now works vertically and `align-items` horizontally.',
    },
    {
      key: 'gap',
      scenario:
        'A toolbar row needs 8px between its buttons, but no space before the first or after the last.',
      question: 'What is the simplest rule on the toolbar?',
      correct: '`display: flex; gap: 8px;`',
      wrong: [
        '`display: flex; justify-content: space-around;`',
        '`display: flex; padding: 0 8px;`',
        '`display: flex; margin: 8px;`',
      ],
      why: '`gap` adds space only between items. `space-around` puts space at the ends too, and it depends on the container width.',
    },
  ]),
  ...choiceFamilyFor(
    'css-flex-shorthand',
    2,
    'The `flex` shorthand sets grow, shrink and basis together.',
    [
      {
        key: 'flex-1',
        question: 'Three items in a row all have `flex: 1`. How do they share the row?',
        correct: 'Equally, whatever their content, because the basis is `0`',
        wrong: [
          'In proportion to their content widths',
          'Only the first item grows',
          'They keep their content width and do not grow',
        ],
        why: '`flex: 1` means `1 1 0%`: every item starts from zero and gets an equal share of the space.',
      },
      {
        key: 'flex-none',
        question: 'What does `flex: none` do to an item?',
        correct: 'It keeps its natural size: it neither grows nor shrinks',
        wrong: [
          'It hides the item',
          'It removes the item from the flex layout',
          'It makes the item take all remaining space',
        ],
        why: '`flex: none` is `0 0 auto`. It is useful for icons or avatars that must not be squeezed.',
      },
      {
        key: 'flex-auto',
        question: 'Items with `flex: auto` and different content widths share a row. What happens?',
        correct:
          'Each starts at its content width and the free space is shared, so they stay unequal',
        wrong: [
          'They all become exactly the same width',
          'They keep their content width and leave the rest empty',
          'The widest item takes all the free space',
        ],
        why: '`flex: auto` is `1 1 auto`: the extra space is split equally, but on top of different starting sizes.',
      },
    ],
  ),
  ...scenarioFamily(
    'css-flex-sizing',
    3,
    'Free space = container size − the sum of the bases; it is shared in proportion to `flex-grow`.',
    [
      {
        key: 'grow-ratio',
        scenario: 'A 600px wide flex container (no padding, no gap) has two empty items.',
        question: 'How wide are they?',
        code: css('.a { flex: 1; }\n.b { flex: 2; }'),
        correct: '`.a` 200px, `.b` 400px',
        wrong: ['`.a` 300px, `.b` 300px', '`.a` 100px, `.b` 500px', '`.a` 200px, `.b` 300px'],
        why: 'Both bases are 0, so the whole 600px is shared 1 : 2.',
      },
      {
        key: 'basis-and-grow',
        scenario: 'A 500px wide flex container (no padding, no gap) has two empty items.',
        question: 'How wide are they?',
        code: css('.a { flex: 1 1 100px; }\n.b { flex: 3 1 100px; }'),
        correct: '`.a` 175px, `.b` 325px',
        wrong: ['`.a` 125px, `.b` 375px', '`.a` 250px, `.b` 250px', '`.a` 100px, `.b` 400px'],
        why: 'The free space is 500 − 200 = 300px, shared 1 : 3, so 100 + 75 and 100 + 225.',
      },
      {
        key: 'shrink',
        scenario: 'A 300px wide flex container (no padding, no gap) has two items with short text.',
        question: 'How wide are they?',
        code: css('.a, .b { width: 200px; }'),
        correct: '150px each',
        wrong: ['200px each, overflowing by 100px', '`.a` 200px, `.b` 100px', '100px each'],
        why: 'Items shrink by default (`flex-shrink: 1`); with equal widths they lose the 100px overflow equally.',
      },
    ],
  ),
  ...multiSelectFamily(
    'css-flex-wrap-push',
    4,
    'Look for properties that act on the main axis of a flex container or its items.',
    [
      {
        key: 'wrap',
        question:
          'A row of cards is squeezed into one line on narrow screens. Which changes let the cards move onto new lines?',
        options: [
          '`flex-wrap: wrap` on the container',
          '`flex-flow: row wrap` on the container',
          '`align-content: center` on the container',
          '`justify-content: space-between` on the container',
          '`flex-shrink: 0` on the cards',
        ],
        correct: ['`flex-wrap: wrap` on the container', '`flex-flow: row wrap` on the container'],
        why: 'Wrapping is off by default; `flex-flow` is the shorthand for direction and wrap. `flex-shrink: 0` stops the squeezing but makes the cards overflow instead.',
      },
      {
        key: 'push-right',
        question:
          'In a row flex navbar, the last item ("Log out") must sit at the far right. Which of these do it?',
        options: [
          '`margin-left: auto` on the last item',
          '`flex-grow: 1` on the item just before it',
          '`justify-self: end` on the last item',
          '`float: right` on the last item',
          '`align-self: flex-end` on the last item',
        ],
        correct: [
          '`margin-left: auto` on the last item',
          '`flex-grow: 1` on the item just before it',
        ],
        why: 'An `auto` margin takes all free space on that side; a growing previous item also fills it. `justify-self` and `float` are ignored for flex items, and `align-self` works on the cross axis.',
      },
    ],
  ),
  ...choiceFamilyFor(
    'css-flex-edge-cases',
    5,
    'Check which sizing property the flex algorithm actually uses.',
    [
      {
        key: 'basis-over-width',
        question:
          'A flex item in a wide row has `width: 100px; flex-basis: 200px; flex-grow: 0`. How wide is it?',
        correct: '200px: a `flex-basis` other than `auto` overrides `width`',
        wrong: [
          '100px: `width` always wins',
          '150px: the browser averages the two',
          'As wide as its content, because the values conflict',
        ],
        why: 'The basis is the starting main size; `width` is only used when `flex-basis` is `auto`.',
      },
      {
        key: 'stretch',
        question:
          'Cards in a row flex container all become as tall as the tallest one, although none sets a height. Why?',
        correct: 'The default `align-items` stretches items to the height of the line',
        wrong: [
          'Flex containers copy the first item’s height to the others',
          'Flex items always get `height: 100%`',
          'The browser averages the heights of the items',
        ],
        why: 'Items without a cross size stretch by default. Set `align-items: flex-start` (or `align-self`) to keep their own height.',
      },
    ],
  ),
];

// ---------------------------------------------------------------- grid

export const gridQuestions: readonly QuestionSource[] = [
  ...choiceFamilyFor(
    'css-grid-basics',
    1,
    'Grid defines columns and rows on the container; items are placed into cells.',
    [
      {
        key: 'three-columns',
        question: 'What does `grid-template-columns: 1fr 1fr 1fr;` create?',
        correct: 'Three columns that share the available width equally',
        wrong: ['Three rows of equal height', 'One column 3fr wide', 'Three columns of 1px each'],
        why: '`fr` is a fraction of the free space; three equal fractions make three equal columns.',
      },
      {
        key: 'gap',
        question: 'Which property sets the space between grid rows and columns?',
        correct: '`gap`',
        wrong: ['`margin`', '`padding`', '`border-spacing`'],
        why: '`gap` (or `row-gap` / `column-gap`) adds space between tracks only, not around the grid.',
      },
      {
        key: 'fr',
        question: 'What does the `fr` unit stand for?',
        correct: 'A fraction of the free space in the grid container',
        wrong: [
          'A fixed number of pixels',
          'A percentage of the viewport',
          'The font size of the grid',
        ],
        why: 'After fixed tracks and gaps are subtracted, the rest is divided among the `fr` tracks.',
      },
    ],
  ),
  ...scenarioFamily(
    'css-grid-track-sizes',
    2,
    'Subtract fixed tracks and gaps first; share the rest among the `fr` tracks.',
    [
      {
        key: 'fr-px',
        scenario: 'An 800px wide grid container with no gap and empty items.',
        question: 'How wide are the columns?',
        code: css('.grid {\n  display: grid;\n  grid-template-columns: 200px 1fr 2fr;\n}'),
        correct: '200px, 200px, 400px',
        wrong: ['200px, 300px, 300px', '200px, 266px, 533px', '160px, 213px, 426px'],
        why: '800 − 200 = 600px of free space, shared 1 : 2.',
      },
      {
        key: 'fr-gap',
        scenario: 'An 820px wide grid container with empty items.',
        question: 'How wide is each column?',
        code: css('.grid {\n  display: grid;\n  grid-template-columns: 1fr 1fr;\n  gap: 20px;\n}'),
        correct: '400px',
        wrong: ['410px', '390px', '380px'],
        why: 'The gap is subtracted first: (820 − 20) / 2 = 400px.',
      },
      {
        key: 'repeat',
        scenario: 'A product grid uses this rule.',
        question: 'How many columns does it have?',
        code: css('.grid {\n  display: grid;\n  grid-template-columns: repeat(4, 1fr);\n}'),
        correct: 'Four equal columns',
        wrong: [
          'One column repeated four times vertically',
          'Four rows',
          'As many columns as there are items',
        ],
        why: '`repeat(4, 1fr)` is the same as `1fr 1fr 1fr 1fr`.',
      },
    ],
  ),
  ...choiceFamilyFor(
    'css-grid-placement',
    2,
    'Grid lines are numbered from 1; negative numbers count from the end.',
    [
      {
        key: 'span',
        question: 'Which declaration makes a grid item two columns wide, wherever it is placed?',
        correct: '`grid-column: span 2;`',
        wrong: ['`grid-column: 2;`', '`grid-columns: 2;`', '`column-span: 2;`'],
        why: '`span 2` covers two tracks from the auto-placed start. `grid-column: 2` places the item in column 2.',
      },
      {
        key: 'lines',
        question: 'Which columns does `grid-column: 1 / 3;` cover?',
        correct: 'Columns 1 and 2',
        wrong: ['Columns 1, 2 and 3', 'Columns 1 and 3', 'Only column 3'],
        why: 'The values are lines: from line 1 to line 3, which encloses the first two columns.',
      },
      {
        key: 'full-width',
        question:
          'Which declaration makes an item span all explicit columns, however many there are?',
        correct: '`grid-column: 1 / -1;`',
        wrong: ['`grid-column: 1 / 100%;`', '`grid-column: all;`', '`grid-column: span -1;`'],
        why: '`-1` is the last line of the explicit grid, so `1 / -1` goes from the first to the last line.',
      },
    ],
  ),
  ...scenarioFamily(
    'css-grid-areas',
    3,
    'Each name in `grid-template-areas` marks the cells of one area.',
    [
      {
        key: 'assign',
        scenario: 'A page layout is defined like this.',
        question: 'Which rule puts the `<aside>` into the left column?',
        code: css(
          '.page {\n  display: grid;\n  grid-template-columns: 200px 1fr;\n  grid-template-areas:\n    "header header"\n    "sidebar main";\n}',
        ),
        correct: '`aside { grid-area: sidebar; }`',
        wrong: [
          '`aside { grid-template-areas: sidebar; }`',
          '`aside { grid-column: sidebar-start; }`',
          '`aside { area: sidebar; }`',
        ],
        why: '`grid-area` with a name places the item into the area of that name.',
      },
      {
        key: 'auto-placement',
        scenario:
          'A grid has `grid-template-columns: repeat(3, 1fr)` and five items with no placement.',
        question: 'Where does the fifth item go?',
        correct: 'Row 2, column 2',
        wrong: ['Row 2, column 1', 'Row 1, column 3', 'Row 3, column 1'],
        why: 'Auto-placement fills rows left to right: items 1–3 in row 1, items 4 and 5 in row 2.',
      },
    ],
  ),
  ...choiceFamilyFor(
    'css-grid-implicit',
    4,
    'Rows and columns you did not define are created automatically.',
    [
      {
        key: 'implicit-rows',
        question:
          'A grid defines only `grid-template-columns: repeat(3, 1fr)`. Ten items are added. What happens to the rows?',
        correct: 'Rows are created as needed, sized by `grid-auto-rows` (`auto` by default)',
        wrong: [
          'Only one row is shown and the other items are hidden',
          'The items overflow into a single, very tall row',
          'The grid switches to four columns to fit them',
        ],
        why: 'Items placed outside the explicit grid get implicit tracks; `grid-auto-rows: 120px` would give them a fixed height.',
      },
      {
        key: 'dense',
        question: 'What does `grid-auto-flow: dense` do?',
        correct:
          'Fills earlier gaps with later items that fit, so the visual order can differ from the DOM order',
        wrong: [
          'Removes the gap between rows',
          'Shrinks items so that more fit in a row',
          'Places every item in the first column',
        ],
        why: 'Dense packing changes the visual order, which can confuse keyboard and screen-reader users who follow the DOM.',
      },
    ],
  ),
  ...choiceFamilyFor(
    'css-grid-edge-cases',
    5,
    'Look at the minimum each track or area is allowed to have.',
    [
      {
        key: 'fr-min-content',
        question:
          'Columns are `1fr 1fr`, but a long unbreakable URL in the first column makes it wider than the second. Why, and what keeps them equal?',
        correct: '`1fr` has an automatic minimum of the content size; `minmax(0, 1fr)` removes it',
        wrong: [
          '`fr` tracks ignore content; the URL has `position: absolute`',
          'Grid always sizes the first column to its content; use `grid-auto-flow: column`',
          'The gap is added to the first column; set `gap: 0`',
        ],
        why: '`1fr` means `minmax(auto, 1fr)`, and `auto` as a minimum is the content’s minimum size. `repeat(2, minmax(0, 1fr))` gives truly equal columns.',
      },
      {
        key: 'invalid-areas',
        question:
          'A layout uses `grid-template-areas: "a a" "a b" "c c";` where area `a` forms an L shape. What happens?',
        correct: 'The declaration is invalid and ignored, because every area must be a rectangle',
        wrong: [
          'Area `a` covers the L shape as written',
          'Area `a` is stretched to the bounding rectangle',
          'Only the first row of the template is used',
        ],
        why: 'Named areas must be rectangular; otherwise the whole `grid-template-areas` value is invalid.',
      },
    ],
  ),
];

// ---------------------------------------------------------------- responsive layouts

export const responsiveQuestions: readonly QuestionSource[] = [
  ...choiceFamilyFor(
    'css-responsive-units',
    1,
    'Relative units are resolved against something else: the root font, the element font, the parent or the viewport.',
    [
      {
        key: 'rem',
        question: 'What is `1rem` relative to?',
        correct: 'The font size of the root `<html>` element',
        wrong: [
          'The font size of the parent element',
          'The width of the viewport',
          'The width of the parent element',
        ],
        why: '`rem` is "root em": it is the same everywhere on the page, which makes it predictable for spacing and type.',
      },
      {
        key: 'em',
        question: 'For `padding: 1em`, what is `1em` relative to?',
        correct: 'The element’s own font size',
        wrong: ['The root font size', 'The parent element’s width', 'The viewport height'],
        why: 'In properties other than `font-size`, `em` is the element’s computed font size, so padding grows with the text.',
      },
      {
        key: 'vw',
        question: 'What is `50vw`?',
        correct: 'Half the width of the viewport',
        wrong: [
          'Half the width of the parent element',
          '50 pixels',
          'Half the width of the page content',
        ],
        why: '`vw` is 1% of the viewport width, independent of the element’s container.',
      },
    ],
  ),
  ...choiceFamilyFor(
    'css-responsive-mobile-first',
    2,
    'Mobile first means the base styles are the small-screen styles.',
    [
      {
        key: 'min-width',
        question: 'What does a mobile-first style sheet look like?',
        correct:
          'Base styles for small screens, then `@media (min-width: …)` blocks that add layout for wider screens',
        wrong: [
          'Desktop styles first, then `@media (max-width: …)` blocks that undo them',
          'A separate style sheet per device model',
          'Only percentage widths, with no media queries',
        ],
        why: 'Small screens get the simplest styles without overrides; wider screens progressively add columns.',
      },
      {
        key: 'order',
        question:
          'With mobile-first `min-width` queries, in which order should the breakpoints appear?',
        correct: 'From the smallest to the largest width',
        wrong: [
          'From the largest to the smallest width',
          'The order does not matter',
          'Alphabetically by breakpoint name',
        ],
        why: 'On a wide screen several `min-width` queries match at once; the later (larger) one must win, so it comes last.',
      },
    ],
  ),
  ...scenarioFamily(
    'css-responsive-media-queries',
    2,
    'List every query that matches the width, then apply the cascade.',
    [
      {
        key: 'matches',
        scenario: 'The viewport is 1000px wide.',
        question: 'How many columns does `.grid` have?',
        code: css(
          '.grid { grid-template-columns: 1fr; }\n\n@media (min-width: 600px) {\n  .grid { grid-template-columns: 1fr 1fr; }\n}\n\n@media (min-width: 900px) {\n  .grid { grid-template-columns: 1fr 1fr 1fr; }\n}',
        ),
        correct: 'Three',
        wrong: ['Two', 'One', 'Five'],
        why: 'Both queries match at 1000px; the rules have equal specificity, so the later one (three columns) wins.',
      },
      {
        key: 'middle',
        scenario: 'With the same style sheet, the viewport is 700px wide.',
        question: 'How many columns does `.grid` have?',
        code: css(
          '.grid { grid-template-columns: 1fr; }\n\n@media (min-width: 600px) {\n  .grid { grid-template-columns: 1fr 1fr; }\n}\n\n@media (min-width: 900px) {\n  .grid { grid-template-columns: 1fr 1fr 1fr; }\n}',
        ),
        correct: 'Two',
        wrong: ['One', 'Three', 'It depends on the number of items'],
        why: 'Only the 600px query matches, overriding the base rule.',
      },
      {
        key: 'wrong-order',
        scenario: 'The queries were written in the wrong order. The viewport is 1000px wide.',
        question: 'How many columns does `.grid` have?',
        code: css(
          '.grid { grid-template-columns: 1fr; }\n\n@media (min-width: 900px) {\n  .grid { grid-template-columns: 1fr 1fr 1fr; }\n}\n\n@media (min-width: 600px) {\n  .grid { grid-template-columns: 1fr 1fr; }\n}',
        ),
        correct: 'Two',
        wrong: ['Three', 'One', 'Five'],
        why: 'Media queries add no specificity. Both match, so the later 600px rule overrides the 900px one.',
      },
    ],
  ),
  ...scenarioFamily(
    'css-responsive-auto-fit',
    3,
    'Fit as many minimum-width tracks (plus gaps) as the container allows.',
    [
      {
        key: 'count',
        scenario: 'The container is 700px wide and there are many items.',
        question: 'How many columns are there?',
        code: css(
          '.cards {\n  display: grid;\n  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));\n}',
        ),
        correct: 'Three, each about 233px wide',
        wrong: [
          'Three, each exactly 200px wide',
          'Four, the last one 100px wide',
          'Two, each 350px wide',
        ],
        why: 'Three 200px tracks fit in 700px, four do not; `1fr` then shares the leftover 100px.',
      },
      {
        key: 'with-gap',
        scenario: 'The container is 600px wide and there are many items.',
        question: 'How many columns are there?',
        code: css(
          '.cards {\n  display: grid;\n  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));\n  gap: 20px;\n}',
        ),
        correct: 'Two',
        wrong: ['Three', 'One', 'Four'],
        why: 'Three columns would need 3 × 200 + 2 × 20 = 640px, which does not fit in 600px.',
      },
      {
        key: 'fit-vs-fill',
        scenario:
          'A 1000px wide container holds only two items, with `repeat(auto-fit, minmax(200px, 1fr))`. A colleague suggests `auto-fill` instead.',
        question: 'What is the difference here?',
        correct:
          '`auto-fit` collapses the empty tracks so the two items grow to 500px; `auto-fill` keeps them, so the items stay 200px',
        wrong: [
          'None: both create exactly as many tracks as there are items',
          '`auto-fill` makes the two items 500px; `auto-fit` keeps them at 200px',
          '`auto-fill` wraps the second item onto a new row',
        ],
        why: 'Both create five 200px tracks; `auto-fit` then collapses the three empty ones, letting the `1fr` tracks with items absorb the space.',
      },
    ],
  ),
  ...multiSelectFamily(
    'css-responsive-techniques',
    4,
    'Some techniques respond to the viewport, others to the container or the content.',
    [
      {
        key: 'fluid-image',
        question:
          'Which rules keep an image from overflowing a narrow container while keeping its aspect ratio?',
        options: [
          '`max-width: 100%; height: auto;`',
          '`width: 100%; height: auto;`',
          '`width: 100vw;`',
          '`min-width: 100%;`',
          '`overflow-x: hidden` on `<body>`',
        ],
        correct: ['`max-width: 100%; height: auto;`', '`width: 100%; height: auto;`'],
        why: 'Both limit the image to the container width and let the height follow the ratio (`max-width` also never scales it up). `100vw` ignores the container, and hiding overflow only hides the problem.',
      },
      {
        key: 'container',
        question: 'Which respond to the width of a component’s container rather than the viewport?',
        options: [
          '`@container (min-width: 400px) { … }` with `container-type: inline-size` on an ancestor',
          '`cqi` units inside such a container',
          '`@media (min-width: 400px) { … }`',
          '`vw` units',
        ],
        correct: [
          '`@container (min-width: 400px) { … }` with `container-type: inline-size` on an ancestor',
          '`cqi` units inside such a container',
        ],
        why: 'Container queries and container units let a component adapt to where it is placed, such as a narrow sidebar on a wide screen.',
      },
    ],
  ),
  ...choiceFamilyFor(
    'css-responsive-edge-cases',
    5,
    'Some units are not relative to what they seem.',
    [
      {
        key: 'media-em',
        question:
          'A site sets `html { font-size: 10px; }`. At what width does `@media (min-width: 40em)` start to match (with the usual 16px browser default)?',
        correct: '640px: `em` in media queries uses the initial font size, not the root style',
        wrong: [
          '400px, because the root font size is 10px',
          'It never matches, because `em` is not allowed in media queries',
          'It depends on the font size of the element being styled',
        ],
        why: 'Media queries are evaluated outside the page’s styles, so relative units use the browser’s default font size.',
      },
      {
        key: 'dvh',
        question:
          'On phones, a full-screen panel with `height: 100vh` is cut off at the bottom when the browser toolbar is visible. What helps?',
        correct: '`height: 100dvh`, which follows the currently visible viewport height',
        wrong: ['`height: 100%` on the panel alone', '`height: 100vw`', '`min-height: 100em`'],
        why: 'On mobile, `vh` is based on the largest viewport (toolbars hidden). `dvh` (dynamic) changes as the toolbars appear, and `svh` uses the smallest.',
      },
    ],
  ),
];

// ---------------------------------------------------------------- positioning

export const positioningQuestions: readonly QuestionSource[] = [
  ...choiceFamilyFor(
    'css-position-values',
    1,
    'Each `position` value changes what the offsets (`top`, `left`, …) are measured from.',
    [
      {
        key: 'static',
        question: 'What is the default `position` of an element?',
        correct: '`static`: in normal flow, and `top`/`left` have no effect',
        wrong: ['`relative`', '`absolute`', '`fixed`'],
        why: 'Static elements ignore the offset properties; any other value makes the element "positioned".',
      },
      {
        key: 'relative',
        question: 'What does `position: relative; top: 10px;` do?',
        correct: 'Moves the element 10px down from where it would be, keeping its original space',
        wrong: [
          'Moves the element 10px from the top of the page',
          'Moves the element 10px up from its normal position',
          'Removes the element from the flow and moves it 10px down',
        ],
        why: 'A relative offset only shifts the painted box; the layout still reserves its normal place.',
      },
      {
        key: 'fixed',
        question:
          'A "Back to top" button must stay in the bottom-right corner of the screen while the page scrolls. Which value fits?',
        correct: '`position: fixed`',
        wrong: ['`position: absolute`', '`position: relative`', '`position: static`'],
        why: 'Fixed elements are positioned relative to the viewport, so they do not move when the page scrolls.',
      },
    ],
  ),
  ...choiceFamilyFor(
    'css-position-absolute',
    2,
    'An absolute element looks up the tree for its containing block.',
    [
      {
        key: 'containing-block',
        question:
          'An element has `position: absolute; top: 0; right: 0;`. What is it positioned relative to?',
        correct:
          'Its nearest ancestor whose `position` is not `static` (or the initial containing block if there is none)',
        wrong: ['Always its parent element', 'Always the viewport', 'The previous sibling element'],
        why: 'The nearest positioned ancestor forms the containing block; with none, it is the initial containing block (the size of the viewport, at the top of the document).',
      },
      {
        key: 'out-of-flow',
        question: 'What happens to the content after an element that gets `position: absolute`?',
        correct:
          'It moves up into the space, because the absolute element is taken out of the flow',
        wrong: [
          'It stays where it was; the space is kept',
          'It is pushed below the absolute element',
          'It is hidden behind the absolute element',
        ],
        why: 'Absolutely positioned elements do not take up space in the layout of their siblings.',
      },
      {
        key: 'badge',
        question:
          'A notification badge must sit at the top-right corner of a card. What is the usual pattern?',
        correct:
          'The card gets `position: relative`; the badge gets `position: absolute; top: 0; right: 0;`',
        wrong: [
          'The badge gets `position: relative; top: 0; right: 0;`',
          'The card gets `position: absolute`; the badge gets `position: relative`',
          'The badge gets `position: fixed; top: 0; right: 0;`',
        ],
        why: '`position: relative` with no offsets does not move the card but makes it the containing block for the badge.',
      },
    ],
  ),
  ...multiSelectFamily(
    'css-position-flow',
    2,
    'Separate values that keep the element in the flow from those that take it out.',
    [
      {
        key: 'keeps-space',
        question: 'Which `position` values keep the element’s space in the normal flow?',
        options: ['`static`', '`relative`', '`sticky`', '`absolute`', '`fixed`'],
        correct: ['`static`', '`relative`', '`sticky`'],
        why: 'Relative and sticky elements are laid out normally and then shifted; absolute and fixed ones are removed from the flow.',
      },
      {
        key: 'containing-block',
        question:
          'Which `position` values make an element the containing block for its absolutely positioned descendants?',
        options: ['`relative`', '`absolute`', '`fixed`', '`sticky`', '`static`'],
        correct: ['`relative`', '`absolute`', '`fixed`', '`sticky`'],
        why: 'Any positioned element (not `static`) is the containing block for absolute descendants.',
      },
    ],
  ),
  ...scenarioFamily(
    'css-position-sticky',
    3,
    'A sticky element sticks within its nearest scrolling ancestor and its own parent.',
    [
      {
        key: 'no-offset',
        scenario:
          'A table header row has `position: sticky;` and nothing else, and it scrolls away with the page.',
        question: 'What is missing?',
        correct: 'An offset such as `top: 0`, which says where it should stick',
        wrong: [
          'A `z-index` greater than 0',
          '`display: block` on the header',
          'A fixed height on the header',
        ],
        why: 'Without an offset, a sticky element behaves like a relative one.',
      },
      {
        key: 'overflow-ancestor',
        scenario:
          'A sidebar heading has `position: sticky; top: 0;`. A wrapper around the whole layout has `overflow: hidden`, and the heading no longer sticks when the page scrolls.',
        question: 'Why?',
        correct:
          'The wrapper becomes the heading’s scroll container, so it sticks within the wrapper, which does not scroll',
        wrong: [
          'Sticky elements never work inside elements with a background',
          '`overflow: hidden` disables `position` on all descendants',
          'Sticky only works when the heading is a direct child of `<body>`',
        ],
        why: '`overflow: hidden`, `auto` or `scroll` makes an element a scroll container, and sticky positioning is relative to the nearest one. `overflow: clip` does not have this effect.',
      },
      {
        key: 'parent-bounds',
        scenario: 'Each section of a long page has a sticky `h2` with `top: 0`.',
        question: 'What happens when the user scrolls past the end of a section?',
        correct: 'The heading scrolls away with its section, because it cannot leave its parent',
        wrong: [
          'All headings stack at the top of the screen',
          'The heading stays at the top until the end of the page',
          'The heading jumps to the bottom of the screen',
        ],
        why: 'A sticky element is constrained by its containing block; when the section ends, the next section’s heading takes over.',
      },
    ],
  ),
  ...scenarioFamily(
    'css-position-z-index',
    4,
    '`z-index` only compares elements within the same stacking context.',
    [
      {
        key: 'static',
        scenario:
          'A `<div>` in normal block flow (not a flex or grid item) has `z-index: 10`, but it is still painted below a positioned sibling.',
        question: 'Why?',
        correct:
          '`z-index` has no effect on a non-positioned block; it needs a `position` other than `static`',
        wrong: [
          '`z-index` values below 100 are ignored',
          'The sibling is painted above because it comes first in the DOM',
          '`z-index` only works with `display: inline-block`',
        ],
        why: 'For ordinary boxes, `z-index` only applies to positioned elements. (Flex and grid items are the exception: they accept `z-index` without `position`.)',
      },
      {
        key: 'stacking-context',
        scenario: 'A modal has `z-index: 9999`, but the site header still covers it.',
        question: 'What is the cause?',
        code: html(
          '<header style="position: sticky; top: 0; z-index: 2">…</header>\n<main style="position: relative; z-index: 1">\n  <div class="modal" style="position: fixed; z-index: 9999">…</div>\n</main>',
        ),
        correct:
          '`main` forms a stacking context at level 1, so everything inside it stays below the header at level 2',
        wrong: [
          '`position: fixed` elements are always painted below sticky ones',
          'z-index values above 999 are clamped to 1',
          'The header comes first in the DOM, so it wins',
        ],
        why: 'The modal’s 9999 only counts inside `main`’s stacking context. Move the modal out (for example to the end of `<body>`) or remove `main`’s z-index.',
      },
      {
        key: 'creates-context',
        scenario:
          'A dropdown stopped appearing above the content after a style change on its parent.',
        question:
          'Which of these declarations on the parent creates a new stacking context by itself?',
        correct: '`transform: translateX(0)`',
        wrong: ['`position: relative` with no `z-index`', '`display: block`', '`margin: 0 auto`'],
        why: 'Any `transform` (also `opacity` below 1, `filter`, or `z-index` on a positioned element) creates a stacking context that traps its children’s `z-index`.',
      },
    ],
  ),
  ...choiceFamilyFor(
    'css-position-edge-cases',
    5,
    'The containing block of fixed and absolute elements is not always what it seems.',
    [
      {
        key: 'fixed-in-transform',
        question:
          'A `position: fixed` overlay is inside a card that has `transform: scale(1)`. Where is the overlay positioned?',
        correct:
          'Relative to the card, and it scrolls with it, because a transform makes the card its containing block',
        wrong: [
          'Relative to the viewport, as always for fixed elements',
          'Relative to the `<body>` element',
          'It is not displayed at all',
        ],
        why: 'A transformed ancestor (also `filter` or `contain: paint`) becomes the containing block of fixed descendants. Render overlays outside such elements.',
      },
      {
        key: 'no-offsets',
        question:
          'An element gets `position: absolute` with no `top`, `right`, `bottom` or `left`. Where does it appear?',
        correct:
          'Roughly where it would have been in the flow (its static position), but without taking up space',
        wrong: [
          'At the top-left corner of its containing block',
          'At the top-left corner of the viewport',
          'Centered in its containing block',
        ],
        why: 'With all offsets `auto`, the box is placed at its static position; only setting an offset moves it relative to the containing block.',
      },
    ],
  ),
];

// ---------------------------------------------------------------- overflow

export const overflowQuestions: readonly QuestionSource[] = [
  ...choiceFamilyFor(
    'css-overflow-values',
    1,
    'Overflow decides what happens to content that does not fit its box.',
    [
      {
        key: 'default',
        question:
          'A box with a fixed height has more text than fits. With the default `overflow`, what happens?',
        correct: 'The text spills out of the box and is still visible',
        wrong: [
          'The text is cut off at the edge',
          'A scroll bar appears',
          'The box grows to fit the text',
        ],
        why: 'The default is `overflow: visible`: content is drawn outside the box and may overlap what follows.',
      },
      {
        key: 'auto',
        question: 'Which value shows a scroll bar only when the content does not fit?',
        correct: '`overflow: auto`',
        wrong: ['`overflow: scroll`', '`overflow: hidden`', '`overflow: visible`'],
        why: '`scroll` always reserves scroll bars (on systems that show them); `auto` only adds them when needed.',
      },
      {
        key: 'hidden',
        question: 'What does `overflow: hidden` do?',
        correct: 'Clips the content at the padding edge, with no scroll bars',
        wrong: [
          'Hides the whole element',
          'Hides the element’s border',
          'Shrinks the content until it fits',
        ],
        why: 'The overflowing part is cut off. (The element can still be scrolled by script.)',
      },
    ],
  ),
  ...scenarioFamily(
    'css-overflow-ellipsis',
    2,
    '`text-overflow: ellipsis` needs a single line, clipping and a box with a limited width.',
    [
      {
        key: 'missing-nowrap',
        scenario: 'Long titles should end in "…", but they wrap onto several lines instead.',
        question: 'What is missing?',
        code: css('.title {\n  width: 200px;\n  overflow: hidden;\n  text-overflow: ellipsis;\n}'),
        correct: '`white-space: nowrap`',
        wrong: ['`display: inline`', '`overflow-wrap: anywhere`', '`text-align: left`'],
        why: 'Wrapping text never overflows horizontally, so there is nothing to truncate.',
      },
      {
        key: 'missing-overflow',
        scenario: 'Long titles stay on one line but run past the 200px box without an ellipsis.',
        question: 'What is missing?',
        code: css(
          '.title {\n  width: 200px;\n  white-space: nowrap;\n  text-overflow: ellipsis;\n}',
        ),
        correct: '`overflow: hidden`',
        wrong: ['`max-width: 100%`', '`display: flex`', '`line-height: 1`'],
        why: 'The ellipsis is only drawn where the content is clipped; with `overflow: visible` the text just spills out.',
      },
      {
        key: 'inline',
        scenario:
          'A `<span class="title">` with the complete ellipsis rule shows the whole long title and pushes the layout wider.',
        question: 'Why does the ellipsis not appear?',
        code: css(
          '.title {\n  width: 200px;\n  white-space: nowrap;\n  overflow: hidden;\n  text-overflow: ellipsis;\n}',
        ),
        correct:
          'A `<span>` is inline, so `width` and `overflow` do not apply; it needs `display: block` or `inline-block`',
        wrong: [
          '`text-overflow` only works on `<p>` elements',
          'The ellipsis needs `direction: rtl` on spans',
          'Spans cannot contain more than 200px of text',
        ],
        why: '`overflow` and `text-overflow` apply to block containers, and `width` does not apply to inline boxes.',
      },
    ],
  ),
  ...scenarioFamily(
    'css-overflow-min-width',
    3,
    'Flex and grid items do not shrink below their content size unless you allow it.',
    [
      {
        key: 'flex-item',
        scenario:
          'In a chat list row, a long name should end in "…", but it pushes the row wider than the screen instead.',
        question: 'Which fix makes the ellipsis work?',
        code: css(
          '.row { display: flex; }\n.avatar { width: 40px; flex: none; }\n.info { flex: 1; }\n.name {\n  white-space: nowrap;\n  overflow: hidden;\n  text-overflow: ellipsis;\n}',
        ),
        correct: 'Add `min-width: 0` to `.info`',
        wrong: [
          'Add `min-width: 0` to `.avatar`',
          'Add `flex-shrink: 1` to `.name`',
          'Change `.info` to `flex: 1 1 auto`',
        ],
        why: 'A flex item’s default `min-width: auto` is its content’s minimum size, here the whole unwrapped name, so `.info` cannot shrink. `min-width: 0` allows it, and `.name` can then clip.',
      },
      {
        key: 'overflow-alternative',
        scenario: 'In the same chat row, a colleague fixes it differently and it also works.',
        question: 'Which other change on `.info` has the same effect as `min-width: 0`?',
        correct: '`overflow: hidden`',
        wrong: ['`white-space: normal`', '`flex-basis: auto`', '`position: relative`'],
        why: 'For a scroll container (any `overflow` other than `visible` or `clip`) the automatic minimum size is 0.',
      },
      {
        key: 'grid-item',
        scenario:
          'A layout uses `grid-template-columns: 250px 1fr`. The second column holds an `<article>` containing a `<pre>` (with `overflow: auto`) with a long line of code. The page scrolls sideways instead of the `<pre>`.',
        question: 'What is the fix?',
        correct: 'Use `250px minmax(0, 1fr)` (or give the `<article>` `min-width: 0`)',
        wrong: [
          'Use `250px auto` for the columns',
          'Add `white-space: pre` to the `<pre>`',
          'Add `overflow: visible` to the grid container',
        ],
        why: 'The `<article>` grid item has `min-width: auto`, so the `1fr` column grows to the long line. Removing that minimum lets the `<pre>` scroll.',
      },
    ],
  ),
  ...choiceFamilyFor(
    'css-overflow-scroll-containers',
    3,
    'A box only scrolls when its size is limited.',
    [
      {
        key: 'needs-height',
        question:
          'A list has `overflow-y: auto` but never scrolls; it just grows with its items. What is missing?',
        correct: 'A limit on its height, such as `height` or `max-height`',
        wrong: ['`overflow-x: auto` as well', '`position: relative`', '`display: block`'],
        why: 'A box with `height: auto` grows to fit its content, so nothing overflows.',
      },
      {
        key: 'max-height',
        question:
          'A dropdown has `max-height: 300px; overflow-y: auto;`. What happens with 5 short options and with 50?',
        correct: 'With 5 it is as tall as its content; with 50 it stops at 300px and scrolls',
        wrong: [
          'It is always 300px tall and scrolls with 50',
          'It is always as tall as its content and never scrolls',
          'With 50 the options shrink to fit in 300px',
        ],
        why: '`max-height` only limits the height; below the limit the box is sized by its content.',
      },
    ],
  ),
  ...choiceFamilyFor(
    'css-overflow-clipping',
    4,
    'Clipping applies to everything inside a box, unless the containing block is outside it.',
    [
      {
        key: 'dropdown-cut',
        question:
          'A dropdown menu (`position: absolute`) inside a card with `overflow: hidden` and `position: relative` is cut off at the card’s edge. Why?',
        correct: 'The card clips its overflow, and the menu’s containing block is inside the card',
        wrong: [
          'Absolutely positioned elements are always clipped by their parent',
          'The menu needs a higher `z-index`',
          '`overflow: hidden` turns the menu into a static element',
        ],
        why: 'A higher `z-index` cannot escape clipping. Remove the clipping, or render the menu outside the card (for example in an overlay at the end of `<body>`).',
      },
      {
        key: 'one-axis',
        question:
          'A box has `overflow-x: hidden` and leaves `overflow-y` at its default. What is `overflow-y` actually?',
        correct: '`auto`: `visible` cannot be combined with a clipping value on the other axis',
        wrong: [
          '`visible`, as specified',
          '`hidden`, copied from the other axis',
          '`clip`, because the other axis clips',
        ],
        why: 'If one axis is `hidden`, `scroll` or `auto`, a `visible` on the other axis computes to `auto`, which can add an unexpected vertical scroll bar.',
      },
    ],
  ),
  ...choiceFamilyFor(
    'css-overflow-edge-cases',
    5,
    'Clipping and scrolling are different things, and so are wrapping and breaking words.',
    [
      {
        key: 'clip',
        question: 'How does `overflow: clip` differ from `overflow: hidden`?',
        correct:
          '`clip` cuts off the content without making the box a scroll container, so it cannot be scrolled even by script',
        wrong: [
          '`clip` hides the whole element, `hidden` only the overflow',
          '`clip` adds scroll bars, `hidden` does not',
          'There is no difference; `clip` is an alias',
        ],
        why: 'Because no scroll container is created, sticky descendants keep sticking to the page and `scrollTop` stays 0.',
      },
      {
        key: 'long-url',
        question:
          'A long URL with no spaces overflows a narrow comment column. Which property lets it break onto several lines?',
        correct: '`overflow-wrap: anywhere`',
        wrong: ['`white-space: nowrap`', '`text-overflow: clip`', '`word-spacing: 0`'],
        why: '`overflow-wrap: anywhere` (or `break-word`) allows breaks inside a word when nothing else fits; `anywhere` also lets the column shrink below the word’s width.',
      },
    ],
  ),
];

// ---------------------------------------------------------------- form styling

export const formStylingQuestions: readonly QuestionSource[] = [
  ...choiceFamilyFor('css-forms-focus-basics', 1, 'Keyboard users need to see where they are.', [
    {
      key: 'outline-none',
      question: 'Why should you not write `button:focus { outline: none; }` without another style?',
      correct: 'Keyboard users can no longer see which element has focus',
      wrong: [
        'The button can no longer receive focus',
        'Screen readers stop announcing the button',
        'The button no longer reacts to clicks',
      ],
      why: 'Focus still moves; it just becomes invisible. Replace the outline with a visible style rather than removing it.',
    },
    {
      key: 'focus',
      question: 'What does the `:focus` pseudo-class match?',
      correct: 'The element that currently has keyboard focus',
      wrong: [
        'The element under the mouse pointer',
        'Every element that can receive focus',
        'The element that was clicked last, even after focus moved',
      ],
      why: '`:focus` matches only the focused element; `:hover` is for the pointer.',
    },
    {
      key: 'hover-only',
      question: 'Why is a `:hover` style alone not enough to show the active form field?',
      correct: 'Keyboard and touch users do not hover, so they never see it',
      wrong: [
        '`:hover` does not work on inputs',
        '`:hover` styles are removed while typing',
        'Browsers ignore `:hover` inside forms',
      ],
      why: 'Hover depends on a mouse. Focus styles work for every way of reaching a field.',
    },
  ]),
  ...choiceFamilyFor(
    'css-forms-focus-visible',
    2,
    '`:focus-visible` matches when the browser thinks a focus indicator should be shown.',
    [
      {
        key: 'difference',
        question: 'How does `button:focus-visible` differ from `button:focus`?',
        correct:
          'It matches when focus should be visible, such as after Tab, but usually not after a mouse click',
        wrong: [
          'It only matches buttons that are on screen',
          'It matches buttons that have never been focused',
          'It is the same, but only in Chromium browsers',
        ],
        why: 'Browsers use heuristics: keyboard focus shows the indicator, a mouse click on a button usually does not.',
      },
      {
        key: 'pattern',
        question: 'Which is a good way to style the focus ring of buttons for keyboard users?',
        correct: '`button:focus-visible { outline: 2px solid #1a56db; outline-offset: 2px; }`',
        wrong: [
          '`button:focus { outline: none; }`',
          '`button:hover { outline: 2px solid #1a56db; }`',
          '`button:active { outline: 2px solid #1a56db; }`',
        ],
        why: 'A clear outline shown on `:focus-visible` helps keyboard users without showing rings after mouse clicks.',
      },
    ],
  ),
  ...choiceFamilyFor(
    'css-forms-native-controls',
    2,
    'Form controls come with their own browser styles.',
    [
      {
        key: 'accent-color',
        question:
          'What is the simplest way to give checkboxes and radio buttons your brand color while keeping their native behavior?',
        correct: '`accent-color: #1a56db;`',
        wrong: ['`color: #1a56db;`', '`background-color: #1a56db;`', '`border-color: #1a56db;`'],
        why: '`accent-color` tints checkboxes, radios, range sliders and progress bars without rebuilding them.',
      },
      {
        key: 'font-inherit',
        question:
          'Text in inputs and buttons uses a different font than the page, although `body` sets `font-family`. Why?',
        correct:
          'Form controls get their own font from the browser style sheet; `font: inherit` on them fixes it',
        wrong: [
          'Inputs can only use system fonts',
          'The `font-family` needs `!important` on `body`',
          'Inputs inherit from `<html>`, not from `<body>`',
        ],
        why: 'Browsers set a font on `input`, `button`, `select` and `textarea`, which beats inheritance; many resets add `font: inherit` to them.',
      },
      {
        key: 'disabled',
        question: 'Which selector matches inputs disabled by a surrounding `<fieldset disabled>`?',
        correct: '`input:disabled`',
        wrong: ['`input[disabled]`', '`fieldset > input[disabled]`', '`input:indeterminate`'],
        why: '`:disabled` matches the actual state, including controls disabled by their fieldset; `[disabled]` only checks for the attribute on the input itself.',
      },
    ],
  ),
  ...scenarioFamily(
    'css-forms-validation-states',
    3,
    'Compare when each validity pseudo-class starts matching.',
    [
      {
        key: 'invalid-on-load',
        scenario:
          'A sign-up form shows every required field with a red border before the user has typed anything.',
        question:
          'Which change shows the red border only after the user has interacted with a field?',
        code: css('input:invalid {\n  border-color: #c81e1e;\n}'),
        correct: 'Use `input:user-invalid` instead of `input:invalid`',
        wrong: [
          'Use `input:focus:invalid` instead',
          'Use `input[required]` instead',
          'Use `input:invalid:not(:placeholder-shown)` only on email fields',
        ],
        why: '`:invalid` matches immediately (an empty required field is invalid). `:user-invalid` waits until the user has changed the field or tried to submit.',
      },
      {
        key: 'form-invalid',
        scenario: 'A style sheet contains this rule.',
        question: 'What does it do?',
        code: css('form:invalid button[type="submit"] {\n  opacity: 0.5;\n}'),
        correct: 'It dims the submit button while any control in the form is invalid',
        wrong: [
          'It dims the button only after a failed submit',
          'Nothing: `:invalid` only matches form controls',
          'It disables the button so it cannot be clicked',
        ],
        why: 'A `<form>` matches `:invalid` when any of its controls is invalid. The rule only changes the look; the button still works.',
      },
      {
        key: 'empty-optional',
        scenario: 'An `<input type="email" name="backup">` without `required` is left empty.',
        question: 'Does `input:invalid` match it?',
        correct: 'No: an empty optional field is valid; only a badly formatted value is invalid',
        wrong: [
          'Yes: an empty value is not an email address',
          'Yes, until the user focuses the field',
          'Only in browsers that support `:user-invalid`',
        ],
        why: 'Type checks such as the email format only apply to non-empty values; only `required` makes an empty field invalid.',
      },
    ],
  ),
  ...multiSelectFamily(
    'css-forms-accessible-focus',
    4,
    'A focus indicator must be visible to everyone, in every color mode.',
    [
      {
        key: 'good-indicator',
        question: 'Which properties make a focus indicator accessible?',
        options: [
          'It contrasts clearly with the colors around it',
          'It is thick enough to notice, for example a 2px outline',
          'It uses `outline` (or keeps a transparent outline next to a `box-shadow`), so it still shows in forced-colors mode',
          'It only appears on hover',
          'It is a subtle color change of the text only',
        ],
        correct: [
          'It contrasts clearly with the colors around it',
          'It is thick enough to notice, for example a 2px outline',
          'It uses `outline` (or keeps a transparent outline next to a `box-shadow`), so it still shows in forced-colors mode',
        ],
        why: 'Visibility depends on contrast and size. In forced-colors (high contrast) modes box shadows are removed, but outlines are kept and recolored.',
      },
      {
        key: 'focus-within',
        question: 'Which selectors match a `.field` wrapper while the input inside it has focus?',
        options: [
          '`.field:focus-within`',
          '`.field:has(:focus)`',
          '`.field:focus`',
          '`.field:active`',
        ],
        correct: ['`.field:focus-within`', '`.field:has(:focus)`'],
        why: '`:focus-within` matches an element that has focus or contains it; `:has(:focus)` matches when a descendant has focus. The wrapper itself is never `:focus`.',
      },
    ],
  ),
  ...choiceFamilyFor(
    'css-forms-edge-cases',
    5,
    'Browsers decide differently for fields you type into.',
    [
      {
        key: 'text-input-focus-visible',
        question:
          'A user clicks into a text input with the mouse. Does `input:focus-visible` match?',
        correct:
          'Yes: browsers treat fields that accept typing as always needing a visible focus indicator',
        wrong: [
          'No: `:focus-visible` never matches after a mouse click',
          'No: `:focus-visible` only applies to buttons and links',
          'Only after the user has typed a character',
        ],
        why: 'The heuristic hides the indicator for clicked buttons, but a text field shows where typing will go, so it matches on click too.',
      },
      {
        key: 'placeholder-shown',
        question:
          'A "floating label" design moves the label up once the field has a value. Which selector matches the input while it is still empty (it has a `placeholder`)?',
        correct: '`input:placeholder-shown`',
        wrong: ['`input:empty`', '`input::placeholder`', '`input[value=""]`'],
        why: '`:placeholder-shown` matches while the placeholder is visible, so while the value is empty. `:empty` checks for child nodes, which inputs never have, so it matches every input; `::placeholder` styles the placeholder text itself; `[value=""]` only sees the initial `value` attribute, not what the user typed.',
      },
    ],
  ),
];
