import type { QuestionSource } from '@pracstack/content-model';
import { scenarioFamily } from '../angular/builders';
import { css, html } from '../helpers';

/**
 * Harder CSS questions (difficulty 4), so every skill has enough questions at
 * the top tiers to reach mastery without repeats. Same rules as questions.ts:
 * answer keys follow the CSS specifications as current browsers implement them.
 */

export const selectorsAdvanced: readonly QuestionSource[] = [
  ...scenarioFamily(
    'css-selectors-precise-matching',
    4,
    'Check exactly what each part of the selector tests, and against which siblings it counts.',
    [
      {
        key: 'nth-child-class',
        scenario: 'A feed mixes items and ads.',
        question: 'Which element does `.item:nth-child(2)` match?',
        code: html(
          '<ul>\n  <li class="item">A</li>\n  <li class="ad">Ad</li>\n  <li class="item">B</li>\n</ul>',
        ),
        correct: 'None: the second child is the ad, which is not an `.item`',
        wrong: ['"B", the second `.item`', '"Ad", the second child', '"A" and "B"'],
        why: '`:nth-child(2)` counts all siblings, then `.item` must also match. To count only items, write `:nth-child(2 of .item)`.',
      },
      {
        key: 'forgiving-is',
        scenario: 'The rule below contains a typo in its second selector.',
        question: 'Does a hovered link turn red?',
        code: css(':is(a:hover, a:hovr) {\n  color: red;\n}'),
        correct: 'Yes: `:is()` takes a forgiving list and simply ignores the invalid entry',
        wrong: [
          'No: one invalid selector drops the whole rule, as in any selector list',
          'No: `:is()` cannot contain pseudo-classes',
          'Yes, but every link turns red, hovered or not',
        ],
        why: 'Unlike a plain selector list, `:is()` and `:where()` skip invalid arguments. Written as `a:hover, a:hovr`, the whole rule would be dropped.',
      },
      {
        key: 'attribute-vs-class',
        scenario: 'A button is written as `<button class="btn primary">`.',
        question: 'Which of these selectors match it?',
        code: css('/* 1 */ [class="btn"] { }\n/* 2 */ .btn { }\n/* 3 */ [class~="btn"] { }'),
        correct: '2 and 3',
        wrong: ['Only 2', '1, 2 and 3', 'Only 1'],
        why: '`[class="btn"]` compares the whole attribute value, `"btn primary"`. `.btn` and `[class~="btn"]` match one word in a space-separated list.',
      },
    ],
  ),
];

export const cascadeAdvanced: readonly QuestionSource[] = [
  ...scenarioFamily(
    'css-cascade-value-resets',
    4,
    'Shorthands and keywords such as `initial` set values you did not write.',
    [
      {
        key: 'shorthand-reset',
        scenario: 'A card has these two rules, in this order.',
        question: 'Is the background image shown?',
        code: css('.card { background-image: url(pattern.png); }\n\n.card { background: white; }'),
        correct: 'No: the `background` shorthand resets `background-image` to `none`',
        wrong: [
          'Yes: the shorthand only changes the color',
          'Yes: `background-image` is more specific than `background`',
          'Only if the image finishes loading before the second rule applies',
        ],
        why: 'A shorthand sets every sub-property it covers; ones you leave out get their initial values. Use `background-color: white` to change only the color.',
      },
      {
        key: 'initial-vs-inherit',
        scenario: 'A paragraph is inside `<div style="color: red">`.',
        question: 'What color is the paragraph?',
        code: css('p { color: initial; }'),
        correct: 'The initial value of `color` (normally black), not red',
        wrong: [
          'Red: `initial` means "use the parent’s value"',
          'Transparent: `initial` removes the color',
          'Red: `initial` is ignored for inherited properties',
        ],
        why: '`initial` sets the property’s initial value from the specification. `inherit` (or `unset`, for inherited properties) would take the parent’s red.',
      },
    ],
  ),
];

export const boxModelAdvanced: readonly QuestionSource[] = [
  ...scenarioFamily(
    'css-box-layout-surprises',
    4,
    'Work out the used width and the adjoining margins before guessing.',
    [
      {
        key: 'auto-margins-no-width',
        scenario: 'A block should be centered in its container, but it stays full width.',
        question: 'Why does `margin: 0 auto` not center it?',
        code: css('.panel {\n  margin: 0 auto;\n  padding: 16px;\n}'),
        correct:
          'Its `width` is `auto`, so it fills the container and there is no space left to share',
        wrong: [
          '`margin: auto` only works inside flex containers',
          'The padding cancels the auto margins',
          'Auto margins only center vertically',
        ],
        why: 'Auto margins split the leftover horizontal space. Give the block a `width` or `max-width` smaller than the container.',
      },
      {
        key: 'empty-block',
        scenario:
          'An empty `<div class="spacer">` (no height, padding or border) sits between two paragraphs in normal flow.',
        question: 'How big is the gap between the paragraphs?',
        code: css('p       { margin: 10px 0; }\n.spacer { margin: 20px 0 30px; }'),
        correct: '30px',
        wrong: ['60px', '70px', '50px'],
        why: 'An empty block’s top and bottom margins collapse through it and with the paragraphs’ margins; all adjoining margins become one, the largest: 30px.',
      },
    ],
  ),
];

export const positioningAdvanced: readonly QuestionSource[] = [
  ...scenarioFamily(
    'css-position-absolute-sizing',
    4,
    'An absolutely positioned box sizes itself from its offsets and its content.',
    [
      {
        key: 'shrink-to-fit',
        scenario:
          'A toast becomes `position: absolute; bottom: 16px; left: 16px;` inside a wide container and is suddenly only as wide as its text.',
        question: 'How do you make it span the container with 16px on each side?',
        correct: 'Also set `right: 16px`, so both horizontal offsets define its width',
        wrong: [
          'Set `display: block`, because absolute elements become inline',
          'Set `width: 100%`, which leaves 16px on each side',
          'Set `position: relative` on the toast itself',
        ],
        why: 'With `width: auto` and only one horizontal offset, an absolute box shrinks to fit its content. With `left` and `right` set, the width fills the space between them. (`width: 100%` plus `left: 16px` would overflow by 16px.)',
      },
      {
        key: 'center',
        scenario: 'A spinner inside a `position: relative` panel uses this rule.',
        question: 'Where does the spinner appear?',
        code: css(
          '.spinner {\n  position: absolute;\n  inset: 0;\n  margin: auto;\n  width: 48px;\n  height: 48px;\n}',
        ),
        correct: 'Centered in the panel, horizontally and vertically',
        wrong: [
          'At the top-left corner, because `inset: 0` puts it there',
          'Stretched over the whole panel, ignoring the width and height',
          'Centered horizontally only, at the top',
        ],
        why: 'With all four offsets 0 and a fixed size, the leftover space goes to the `auto` margins, which split it equally on both axes.',
      },
    ],
  ),
];

export const flexboxAdvanced: readonly QuestionSource[] = [
  ...scenarioFamily(
    'css-flex-real-layouts',
    4,
    'Flexbox lays out one line at a time and knows nothing about columns across lines.',
    [
      {
        key: 'last-row',
        scenario:
          'A wrapping card list uses `display: flex; flex-wrap: wrap; justify-content: space-between;` with three 30%-wide cards per row. The last row has two cards.',
        question: 'Where do the two cards of the last row appear?',
        correct: 'At the far left and the far right, with an empty space between them',
        wrong: [
          'In the first two columns, aligned with the rows above',
          'Centered in the row',
          'Stretched to 50% each',
        ],
        why: 'Each flex line distributes its own free space. To keep cards in columns, use grid (or `gap` with `justify-content: flex-start`).',
      },
      {
        key: 'order',
        scenario:
          'A "Buy" button is placed first visually with `order: -1`, but it comes last in the HTML.',
        question: 'What happens when a keyboard user presses Tab through the row?',
        correct: 'The button is reached last, in DOM order, although it is shown first',
        wrong: [
          'The button is reached first, because `order` also changes the tab order',
          'The button is skipped, because `order` removes it from the tab order',
          'The browser reorders the DOM to match',
        ],
        why: '`order` only changes the visual order. Focus and screen readers follow the DOM, so change the markup when the order matters.',
      },
      {
        key: 'align-content-single-line',
        scenario:
          'A 300px tall flex container with the default `flex-wrap: nowrap` has `align-content: center`, but its items stay at the top (they have `align-self: flex-start`).',
        question: 'Why does `align-content` have no effect?',
        correct:
          'It aligns flex lines, and a single-line container has one line that fills the whole height',
        wrong: [
          '`align-content` only works in grid layouts',
          'It needs `justify-content` to be set first',
          '`align-self` always overrides `align-content`',
        ],
        why: 'Only multi-line (wrapping) flex containers have lines to distribute. In a single-line container, use `align-items` or `align-self`.',
      },
    ],
  ),
];

export const gridAdvanced: readonly QuestionSource[] = [
  ...scenarioFamily(
    'css-grid-real-layouts',
    4,
    'Think about track sizing, explicit placement and nested grids.',
    [
      {
        key: 'auto-rows-minmax',
        scenario: 'A card grid uses `grid-auto-rows: minmax(150px, auto)`.',
        question: 'How tall are the rows?',
        correct: 'At least 150px, and taller when a card’s content needs more',
        wrong: [
          'Exactly 150px, with longer content overflowing',
          'As tall as the content, ignoring the 150px',
          'At most 150px',
        ],
        why: '`minmax(150px, auto)` sets a minimum and lets the track grow up to its content size.',
      },
      {
        key: 'overlap',
        scenario: 'A hero banner places an image and a caption in the same cell.',
        question: 'What is displayed?',
        code: css('.hero { display: grid; }\n.hero img,\n.hero .caption { grid-area: 1 / 1; }'),
        correct: 'Both overlap in one cell; the caption, later in the DOM, is painted on top',
        wrong: [
          'The caption is moved to the next row automatically',
          'Only the image is shown; the caption is hidden',
          'The declaration is invalid, because two items cannot share a cell',
        ],
        why: 'Explicitly placed items may overlap. Without `z-index`, later items in the DOM are painted above earlier ones.',
      },
      {
        key: 'subgrid',
        scenario:
          'Cards in a row each have a title, a body and a footer. Titles have different lengths, and the footers should line up across cards.',
        question: 'Which approach aligns the parts across cards?',
        correct:
          'Make each card span three rows of the parent grid with `grid-template-rows: subgrid`',
        wrong: [
          'Give each card `display: flex; flex-direction: column`',
          'Set `align-items: stretch` on the parent grid',
          'Use `grid-auto-flow: dense` on the parent grid',
        ],
        why: 'With `grid-row: span 3; display: grid; grid-template-rows: subgrid;` the cards share the parent’s row tracks, so each row is as tall as the tallest title or body in it.',
      },
    ],
  ),
];

export const responsiveAdvanced: readonly QuestionSource[] = [
  ...scenarioFamily(
    'css-responsive-modern-tools',
    4,
    'Read the values as a minimum, a preferred value and a maximum, or as a range.',
    [
      {
        key: 'clamp',
        scenario: 'A page title uses this rule.',
        question: 'What does it do?',
        code: css('h1 {\n  font-size: clamp(1.5rem, 4vw, 3rem);\n}'),
        correct: 'The size follows 4vw, but never goes below 1.5rem or above 3rem',
        wrong: [
          'It picks a random size between 1.5rem and 3rem',
          'It uses 1.5rem on phones and 3rem on desktops, with nothing in between',
          'It always uses the largest of the three values',
        ],
        why: '`clamp(min, preferred, max)` is `max(min, min(preferred, max))`, giving fluid sizes with limits.',
      },
      {
        key: 'vw-scrollbar',
        scenario:
          'A full-width banner has `width: 100vw`. On desktops with visible scroll bars, the page now scrolls sideways a little.',
        question: 'Why?',
        correct:
          '`100vw` includes the width of the vertical scroll bar, so the banner is wider than the page',
        wrong: [
          '`vw` is based on the screen resolution, not the window',
          'The banner’s margin is added to `100vw` twice',
          '`100vw` is always 1px wider than the viewport',
        ],
        why: 'Viewport units ignore classic scroll bars. Use `width: 100%` (of the container) for full-width blocks.',
      },
      {
        key: 'range-syntax',
        scenario: 'A style sheet uses the range syntax for media queries.',
        question: 'At which viewport widths does the rule apply?',
        code: css('@media (600px <= width < 900px) {\n  .sidebar { display: none; }\n}'),
        correct: 'From 600px up to, but not including, 900px',
        wrong: [
          'Below 600px and from 900px up',
          'From 601px up to and including 900px',
          'Never: comparison operators are not allowed in media queries',
        ],
        why: 'Media Queries Level 4 allows `<`, `<=`, `>` and `>=`; this is the same as `(min-width: 600px) and (max-width: 899.98px)`, without the rounding trick.',
      },
    ],
  ),
];

export const overflowAdvanced: readonly QuestionSource[] = [
  ...scenarioFamily(
    'css-overflow-real-cases',
    4,
    'Clipping affects everything drawn outside the box, and scroll bars take space.',
    [
      {
        key: 'clipped-outline',
        scenario:
          'Buttons sit flush against the edges of a toolbar that has `overflow: hidden`. Their focus outlines are cut off on the outer sides.',
        question: 'Why?',
        correct:
          'The outline is drawn outside the button, and the toolbar clips anything outside its padding box',
        wrong: [
          'Outlines are never drawn on elements inside a toolbar',
          '`overflow: hidden` disables `:focus-visible`',
          'Outlines are drawn inside the border, so the button is too small',
        ],
        why: 'Outlines do not take up space but are still clipped by an ancestor’s overflow. Add padding to the toolbar or use a negative `outline-offset`.',
      },
      {
        key: 'line-clamp',
        scenario: 'Product descriptions should show at most three lines, ending in "…".',
        question: 'Which rule does this in current browsers?',
        correct:
          '`display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 3; overflow: hidden;`',
        wrong: [
          '`white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-lines: 3;`',
          '`height: 3em; text-overflow: ellipsis;`',
          '`overflow: hidden; text-overflow: ellipsis(3);`',
        ],
        why: '`text-overflow` only truncates a single line. The prefixed `-webkit-line-clamp` combination is the standardized, cross-browser way to clamp several lines.',
      },
      {
        key: 'scrollbar-gutter',
        scenario:
          'A side panel with `overflow-y: auto` shifts its content sideways whenever its list gets long enough to show a scroll bar.',
        question: 'Which property reserves the space so the layout does not jump?',
        correct: '`scrollbar-gutter: stable`',
        wrong: [
          '`overflow-anchor: none`',
          '`scroll-behavior: smooth`',
          '`overscroll-behavior: contain`',
        ],
        why: '`scrollbar-gutter: stable` keeps space for a classic scroll bar even when the content fits. Overlay scroll bars (as on phones) take no space anyway.',
      },
    ],
  ),
];

export const formStylingAdvanced: readonly QuestionSource[] = [
  ...scenarioFamily(
    'css-forms-real-cases',
    4,
    'Check sibling order for combinators, and what you take on when you remove native styling.',
    [
      {
        key: 'label-before-input',
        scenario:
          'The label should turn gray when its input is disabled, but this rule never applies.',
        question: 'Why, and what works?',
        code: html(
          '<style>\n  input:disabled + label { color: gray; }\n</style>\n<label for="city">City</label>\n<input id="city" disabled>',
        ),
        correct:
          '`+` selects the element after the input, but the label comes before it; use `label:has(+ input:disabled)`',
        wrong: [
          '`:disabled` does not match inputs disabled with the attribute; use `[disabled]`',
          'Labels cannot be styled based on their input',
          'The rule needs `!important` to beat the label’s default color',
        ],
        why: 'Sibling combinators only look forward. `:has(+ …)` lets you select an element by its next sibling.',
      },
      {
        key: 'appearance-none',
        scenario:
          'A designer wants custom checkboxes, so a developer adds `input[type="checkbox"] { appearance: none; }`.',
        question: 'What is now the developer’s job?',
        correct:
          'Draw the box and its checked, focus and disabled states, for example with `:checked`, `:focus-visible` and `:disabled`',
        wrong: [
          'Re-implement toggling with JavaScript, because the checkbox no longer changes state',
          'Add `role="checkbox"`, because the element loses its role',
          'Nothing: the browser keeps drawing the check mark',
        ],
        why: '`appearance: none` removes only the native look. The element is still a checkbox for the keyboard, forms and screen readers, but every visual state must now be styled.',
      },
      {
        key: 'field-error-label',
        scenario: 'Each field is wrapped in `<div class="field">` with a label and an input.',
        question:
          'Which selector colors the label red only after the user has entered an invalid value?',
        correct: '`.field:has(input:user-invalid) label`',
        wrong: [
          '`.field:invalid label`',
          '`input:user-invalid ~ label`, with the label before the input',
          '`.field label:user-invalid`',
        ],
        why: '`:has()` selects the wrapper by the state of its input. A `div` never matches `:invalid`, a label is not validated, and `~` only selects later siblings.',
      },
    ],
  ),
];
