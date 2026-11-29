import type { QuestionSource } from '@pracstack/content-model';
import { scenarioFamily } from '../angular/builders';
import { html } from '../helpers';

/**
 * Harder HTML questions (difficulty 4), so every skill has enough questions at
 * the top tiers to reach mastery without repeats. Same rules as questions.ts:
 * answer keys follow the HTML Living Standard and HTML-AAM.
 */

export const documentStructureAdvanced: readonly QuestionSource[] = [
  ...scenarioFamily(
    'html-doc-script-loading',
    4,
    'A classic script stops the parser where it appears in the document.',
    [
      {
        key: 'blocking-head',
        scenario:
          'A script in `<head>` runs `document.querySelector("#app")` and gets `null`, although `<div id="app">` is in the body.',
        question: 'Why, and what is the usual fix?',
        code: html(
          '<head>\n  <script src="main.js"></script>\n</head>\n<body>\n  <div id="app"></div>\n</body>',
        ),
        correct: 'The script runs before the body is parsed; add `defer` (or use `type="module"`)',
        wrong: [
          'External scripts cannot access the DOM; inline the script',
          '`querySelector` does not work on ids; use `getElementsByName`',
          'The `<div>` needs content before it can be found',
        ],
        why: 'A plain `<script src>` blocks parsing and runs immediately, when the body does not exist yet. Deferred and module scripts run after the document has been parsed.',
      },
      {
        key: 'defer-vs-async',
        scenario: '`plugin.js` uses a global defined by `library.js`. Both are loaded in `<head>`.',
        question: 'Which attribute on both scripts keeps their order and runs them after parsing?',
        code: html('<script ??? src="library.js"></script>\n<script ??? src="plugin.js"></script>'),
        correct: '`defer`',
        wrong: ['`async`', '`lazy`', '`preload`'],
        why: 'Deferred scripts run in document order once parsing is done. `async` scripts run as soon as each one is downloaded, in any order, so `plugin.js` could run first.',
      },
    ],
  ),
];

export const semanticElementsAdvanced: readonly QuestionSource[] = [
  ...scenarioFamily(
    'html-semantic-named-landmarks',
    4,
    'Landmarks are listed by role and name; a name is what tells two of the same kind apart.',
    [
      {
        key: 'section-region',
        scenario: 'A dashboard has these two sections.',
        question: 'Which one is exposed as a `region` landmark?',
        code: html(
          '<section>\n  <h2>Recent orders</h2>\n</section>\n<section aria-labelledby="stats-title">\n  <h2 id="stats-title">Statistics</h2>\n</section>',
        ),
        correct: 'Only the second, because it has an accessible name from `aria-labelledby`',
        wrong: [
          'Both, because every `<section>` with a heading is a region',
          'Neither: only `<main>`, `<nav>` and `<aside>` are landmarks',
          'Only the first, because it comes first',
        ],
        why: 'A `<section>` maps to `region` only when it has an accessible name. A heading inside does not name it automatically; `aria-labelledby` pointing to the heading does.',
      },
      {
        key: 'two-navs',
        scenario:
          'A page has a main menu and a breadcrumb trail, both in `<nav>`. Screen-reader users hear "navigation" twice in the landmarks list and cannot tell them apart.',
        question: 'What is the right fix?',
        correct:
          'Give each `<nav>` a distinct name, for example `aria-label="Main"` and `aria-label="Breadcrumb"`',
        wrong: [
          'Change the breadcrumb `<nav>` into a `<div role="navigation">`',
          'Keep only one `<nav>` per page; the other must become a `<section>`',
          'Add `role="menu"` to the main navigation',
        ],
        why: 'Several landmarks of the same type are fine if each has a name. `role="menu"` is for application-style menus and would require menu keyboard behavior.',
      },
    ],
  ),
];

export const tablesAdvanced: readonly QuestionSource[] = [
  ...scenarioFamily(
    'html-tables-complex',
    4,
    'Think about what assistive technology can associate with what.',
    [
      {
        key: 'headers-attribute',
        scenario: 'A sales table has a header row for quarters and a header column for regions.',
        question: 'What does the `headers` attribute on this cell do?',
        code: html(
          '<th id="q1">Q1</th>\n…\n<th id="north">North</th>\n<td headers="north q1">1200</td>',
        ),
        correct:
          'It links the cell to the header cells with ids `north` and `q1`, which are announced with it',
        wrong: [
          'It shows "north q1" as a tooltip on the cell',
          'It makes the cell a header for the cells `north` and `q1`',
          'It sorts the table by the `north` and `q1` columns',
        ],
        why: '`headers` lists the ids of a cell’s header cells explicitly. It is for tables where `scope` cannot express the relationships.',
      },
      {
        key: 'caption-vs-heading',
        scenario:
          'A table is introduced by an `<h2>Open invoices</h2>` right above it, but no caption.',
        question: 'What does a `<caption>` add that the heading does not?',
        correct:
          'It is programmatically tied to the table, so it is announced as the table’s name when users reach it',
        wrong: [
          'Nothing: assistive technology always uses the previous heading',
          'It makes the table sortable',
          'It is required for the table to render',
        ],
        why: 'The heading is only nearby text. A caption (or `aria-labelledby` pointing to the heading) gives the table its accessible name.',
      },
      {
        key: 'sortable-header',
        scenario: 'Clicking a column header sorts the table by that column.',
        question:
          'What is the accessible markup for the header that is currently sorted ascending?',
        correct: '`<th aria-sort="ascending"><button type="button">Price</button></th>`',
        wrong: [
          '`<th onclick="sort()" aria-sort="ascending">Price</th>`',
          '`<th><a href="#" aria-pressed="true">Price</a></th>`',
          '`<th role="button" aria-sort="ascending">Price</th>`',
        ],
        why: 'The button inside the header makes it reachable and operable by keyboard while the cell stays a column header; `aria-sort` on the `th` exposes the sort state.',
      },
    ],
  ),
];

export const formsAdvanced: readonly QuestionSource[] = [
  ...scenarioFamily(
    'html-forms-field-details',
    4,
    'Some attributes have defaults that only show up with real data.',
    [
      {
        key: 'number-step',
        scenario:
          'A user types `9.99` into this price field and the browser refuses to submit the form.',
        question: 'Why, and what fixes it?',
        code: html('<input type="number" name="price" min="0">'),
        correct:
          'The default `step` is `1`, so decimals are invalid; add `step="0.01"` (or `step="any"`)',
        wrong: [
          '`type="number"` never accepts decimals; use `type="decimal"`',
          '`min="0"` only allows whole numbers; remove it',
          'The value needs a comma instead of a dot in every locale',
        ],
        why: 'Number inputs check `step` (default 1, counted from `min`): 9.99 is a `stepMismatch`. Set the step to the precision you need.',
      },
      {
        key: 'autocomplete',
        scenario:
          'On a sign-up form, the browser offers the user’s saved password for the new-password field instead of suggesting a strong new one.',
        question: 'Which attribute tells the browser what the field is for?',
        code: html('<input type="password" name="password">'),
        correct: '`autocomplete="new-password"`',
        wrong: ['`autocomplete="off"`', '`type="new-password"`', '`inputmode="password"`'],
        why: '`autocomplete` tokens such as `new-password`, `current-password`, `email` and `one-time-code` let browsers and password managers fill the right data.',
      },
    ],
  ),
];

export const accessibilityAdvanced: readonly QuestionSource[] = [
  ...scenarioFamily(
    'html-a11y-hiding-and-dialogs',
    4,
    'Distinguish hidden from everyone, hidden visually, and hidden behind a modal.',
    [
      {
        key: 'show-modal',
        scenario: 'A confirmation uses the native `<dialog>` element.',
        question: 'What does opening it with `showModal()` give you that `show()` does not?',
        code: html(
          '<dialog id="confirm">\n  <p>Delete this file?</p>\n  <button>Delete</button>\n</dialog>',
        ),
        correct:
          'The rest of the page becomes inert, the dialog is placed on top, and Escape closes it',
        wrong: [
          'Nothing: the two methods only differ in animation',
          'The dialog is announced but not shown visually',
          'The dialog is opened in a separate browser window',
        ],
        why: '`showModal()` puts the dialog in the top layer, makes everything else inert (not focusable or clickable), and adds a `::backdrop`. `show()` opens it without any of that.',
      },
      {
        key: 'visually-hidden',
        scenario:
          'An icon link needs the text "Open cart" for screen readers only. The developer wraps the text in a `<span>` with `display: none`.',
        question: 'What happens, and what works instead?',
        correct:
          'The text is hidden from screen readers too; use a "visually hidden" class that clips it without `display: none`',
        wrong: [
          'It works: `display: none` only hides content visually',
          'It works, but only in Chromium browsers',
          'The link becomes unfocusable; add `tabindex="0"`',
        ],
        why: '`display: none` (and `hidden`) remove content from the accessibility tree. A visually hidden class (1px size, `clip-path`, `overflow: hidden`) keeps it available, or use `aria-label` on the link.',
      },
    ],
  ),
];
