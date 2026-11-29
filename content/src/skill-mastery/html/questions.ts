import type { QuestionSource } from '@pracstack/content-model';
import { choiceFamilyFor, multiSelectFamily, scenarioFamily } from '../angular/builders';
import { html } from '../helpers';

/**
 * HTML foundations. Nothing here is executed: every answer key follows the
 * HTML Living Standard (parsing, forms, tables) and HTML-AAM / accname (roles,
 * accessible names) as current browsers implement them.
 */

// ---------------------------------------------------------------- document structure

export const documentStructureQuestions: readonly QuestionSource[] = [
  ...choiceFamilyFor(
    'html-doc-doctype',
    1,
    'Think about how browsers decide which layout rules to follow.',
    [
      {
        key: 'purpose',
        question: 'What does `<!DOCTYPE html>` at the top of a page do?',
        correct: 'It makes the browser render the page in standards mode',
        wrong: [
          'It loads the HTML5 parser as a separate download',
          'It tells the server to send the file as HTML',
          'It is required before any JavaScript can run',
        ],
        why: 'The doctype only switches the browser into standards mode. Without it the page is rendered in quirks mode, which emulates old browser layout bugs.',
      },
      {
        key: 'position',
        question: 'Where does `<!DOCTYPE html>` belong?',
        correct: 'At the very beginning of the document, before the `<html>` element',
        wrong: [
          'Inside `<head>`, before the `<title>`',
          'As the first child of `<body>`',
          'After the closing `</html>` tag',
        ],
        why: 'The doctype must come first (only whitespace or comments may precede it); anywhere else it is a parse error and has no effect.',
      },
      {
        key: 'missing',
        question: 'A page has no doctype. What happens?',
        correct: 'The browser renders it in quirks mode, emulating old layout behavior',
        wrong: [
          'The browser refuses to display the page',
          'The page is parsed as XML instead of HTML',
          'Scripts and style sheets on the page are ignored',
        ],
        why: 'Browsers still show the page, but quirks mode changes details such as how box sizes and table heights are computed, so CSS can behave unexpectedly.',
      },
    ],
  ),
  ...choiceFamilyFor(
    'html-doc-head-body',
    1,
    '`<head>` describes the document; `<body>` holds what users see.',
    [
      {
        key: 'head-content',
        question: 'Which element belongs in `<head>`?',
        correct: '`<title>`',
        wrong: ['`<h1>`', '`<nav>`', '`<p>`'],
        why: '`<head>` holds metadata: the title, `<meta>`, `<link>`, `<style>` and scripts. Visible content such as headings and paragraphs goes in `<body>`.',
      },
      {
        key: 'body-content',
        question: 'Where does the content users see on the page go?',
        correct: 'In `<body>`',
        wrong: ['In `<head>`', 'In `<meta>`', 'Directly in `<html>`, after `<body>`'],
        why: '`<body>` is the container for the document content; `<head>` is for metadata about the document.',
      },
      {
        key: 'title',
        question: 'What is the `<title>` element used for?',
        correct: 'The page name shown in the browser tab, in bookmarks and in search results',
        wrong: [
          'The main visible heading at the top of the page',
          'A tooltip that appears when hovering over the page',
          'The text of the first `<h1>` for search engines',
        ],
        why: 'The title is metadata: it is not rendered in the page itself. The visible main heading is an `<h1>` in the body.',
      },
    ],
  ),
  ...choiceFamilyFor(
    'html-doc-meta-charset',
    2,
    'The browser receives bytes and must know how to turn them into characters.',
    [
      {
        key: 'why',
        question: 'Why does a page declare `<meta charset="utf-8">`?',
        correct:
          'So the browser decodes the bytes as UTF-8 and characters like é or € display correctly',
        wrong: [
          'So the page loads faster over slow connections',
          'So the browser translates the page into the user’s language',
          'So form fields only accept ASCII characters',
        ],
        why: 'The declaration tells the browser which encoding the file uses. If it guesses wrong, non-ASCII characters show up as garbage.',
      },
      {
        key: 'position',
        question: 'Where should `<meta charset="utf-8">` be placed?',
        correct: 'Early in `<head>`, within the first 1024 bytes of the document',
        wrong: [
          'Anywhere in `<head>`, as long as it comes before `</head>`',
          'At the end of `<body>`, after the scripts',
          'In the CSS file, with `@charset`',
        ],
        why: 'Browsers look for the encoding declaration in the first 1024 bytes; it is usually the first element in `<head>`, before the title.',
      },
      {
        key: 'mojibake',
        question: 'A page shows "Ã©" where it should show "é". What is the most likely cause?',
        correct:
          'UTF-8 bytes are decoded with another encoding because the charset is missing or wrong',
        wrong: [
          'The font installed on the computer does not contain "é"',
          'The `lang` attribute on `<html>` is missing',
          'The browser cache holds an older copy of the page',
        ],
        why: '"é" is two bytes in UTF-8; read as Windows-1252 they become "Ã©". Declaring the right encoding (and serving the file as UTF-8) fixes it.',
      },
    ],
  ),
  ...choiceFamilyFor(
    'html-doc-viewport',
    2,
    'Mobile browsers pretend to be wider than the screen unless told otherwise.',
    [
      {
        key: 'purpose',
        question:
          'What does `<meta name="viewport" content="width=device-width, initial-scale=1">` do?',
        correct:
          'Mobile browsers lay out the page at the device width instead of a wide desktop-sized viewport',
        wrong: [
          'It prevents the page from scrolling horizontally on any device',
          'It makes desktop browsers resize the window to fit the page',
          'It loads a separate mobile style sheet automatically',
        ],
        why: 'Without it, mobile browsers lay out pages in a virtual viewport of about 980px and zoom out, so responsive CSS never sees the real width.',
      },
      {
        key: 'missing',
        question:
          'On phones, a responsive page looks like a tiny zoomed-out desktop page, and its `@media (max-width: 600px)` rules never apply. What is missing?',
        correct: 'The viewport `<meta>` tag with `width=device-width`',
        wrong: [
          'The `<!DOCTYPE html>` declaration',
          'A `lang` attribute on the `<html>` element',
          'The `<meta charset="utf-8">` declaration',
        ],
        why: 'With no viewport tag the layout viewport stays around 980px wide, so a `max-width: 600px` query never matches.',
      },
      {
        key: 'zoom',
        question: 'Why should you not add `maximum-scale=1, user-scalable=no` to the viewport tag?',
        correct: 'It stops users from zooming in, which people with low vision rely on',
        wrong: [
          'It makes the page render in quirks mode',
          'It disables media queries on mobile devices',
          'It prevents the page from being indexed by search engines',
        ],
        why: 'Blocking pinch zoom is an accessibility failure: users must be able to enlarge text. Design the layout to fit instead.',
      },
    ],
  ),
  ...choiceFamilyFor(
    'html-doc-lang',
    3,
    'Software reading the page needs to know which language the text is in.',
    [
      {
        key: 'purpose',
        question: 'Why add `lang="en"` to the `<html>` element?',
        correct:
          'Screen readers pick the right pronunciation, and browsers use it for hyphenation, translation and spell checking',
        wrong: [
          'It sets the language of the server’s error messages',
          'It is required for style sheets to load',
          'It makes the browser translate the page into English',
        ],
        why: 'The `lang` attribute declares the language of the content. Assistive technology and browser features depend on it; it changes nothing on the server.',
      },
      {
        key: 'part',
        question:
          'An English page contains one quoted sentence in French. How do you mark it up correctly?',
        correct: 'Put `lang="fr"` on the element that contains the French sentence',
        wrong: [
          'Change the root element to `<html lang="en fr">`',
          'Add `<meta lang="fr">` to the `<head>`',
          'Wrap the sentence in a `<translate>` element',
        ],
        why: '`lang` can be set on any element and applies to its content, so a screen reader switches to French pronunciation for that part only.',
      },
      {
        key: 'value',
        question: 'Which is a valid value for the `lang` attribute?',
        correct: '`en-US`',
        wrong: ['`english`', '`en_US`', '`English (US)`'],
        why: '`lang` takes a BCP 47 language tag: a language subtag (`en`) optionally followed by a hyphen and a region (`US`). Underscores and plain names are not valid.',
      },
    ],
  ),
  ...multiSelectFamily(
    'html-doc-element-kinds',
    4,
    'Some elements can never have content, and `<head>` only accepts metadata.',
    [
      {
        key: 'valid-in-head',
        question: 'Which elements are allowed inside `<head>`?',
        options: ['`<meta>`', '`<link>`', '`<script>`', '`<style>`', '`<div>`', '`<img>`'],
        correct: ['`<meta>`', '`<link>`', '`<script>`', '`<style>`'],
        why: '`<head>` takes metadata content: `<title>`, `<meta>`, `<link>`, `<style>`, `<script>`, `<base>`, `<noscript>` and `<template>`. A `<div>` or `<img>` there makes the parser end the head and start the body.',
      },
      {
        key: 'void',
        question: 'Which are void elements, which have no content and no end tag?',
        options: ['`<meta>`', '`<link>`', '`<img>`', '`<input>`', '`<script>`', '`<textarea>`'],
        correct: ['`<meta>`', '`<link>`', '`<img>`', '`<input>`'],
        why: 'Void elements such as `<meta>`, `<link>`, `<img>`, `<input>` and `<br>` cannot have children. `<script>` and `<textarea>` hold text content and always need an end tag.',
      },
    ],
  ),
  ...scenarioFamily(
    'html-doc-parsing',
    5,
    'The HTML parser repairs markup by following fixed rules rather than rejecting it.',
    [
      {
        key: 'implicit-elements',
        scenario:
          'A file contains only the markup below, with no `<html>`, `<head>` or `<body>` tags.',
        question: 'What document does the browser build?',
        code: html('<!DOCTYPE html>\n<title>Shop</title>\n<p>Welcome</p>'),
        correct:
          'An `html` element with a `head` holding the title and a `body` holding the paragraph',
        wrong: [
          'A document with no `head` or `body`, just the two elements under `html`',
          'Nothing: the page fails to load because `<html>` is required',
          'A `body` holding both the title and the paragraph',
        ],
        why: 'The `<html>`, `<head>` and `<body>` tags are optional: the parser always creates those elements and puts metadata in the head and content in the body.',
      },
      {
        key: 'div-in-p',
        scenario: 'A developer wraps a box inside a paragraph.',
        question: 'How does the browser parse it?',
        code: html('<p>Intro <div class="box">Note</div> end</p>'),
        correct:
          'The `<div>` start tag closes the paragraph, so the `div` becomes its sibling, not its child',
        wrong: [
          'The `div` is kept inside the paragraph, exactly as written',
          'The `div` is dropped and only its text is kept in the paragraph',
          'The whole paragraph is discarded as invalid markup',
        ],
        why: 'A `<p>` cannot contain block-level elements like `<div>`; the parser closes the open `p` first. The stray `</p>` then even creates an extra empty paragraph.',
      },
      {
        key: 'self-closing',
        scenario: 'A developer used to JSX writes a self-closing `div`.',
        question: 'Where does the text `Done` end up?',
        code: html('<div class="spinner" />\n<span>Done</span>'),
        correct:
          'Inside the `div`: the `/` is ignored on non-void elements, so the `div` stays open',
        wrong: [
          'After the `div`, because `/>` closes it immediately',
          'Nowhere: the parser drops the invalid `div` and its content',
          'In a new `div`, because the parser duplicates the element',
        ],
        why: 'In HTML, `/>` only means something on void elements (where it is optional) and in SVG or MathML. A `<div />` is just an open `<div>`.',
      },
    ],
  ),
];

// ---------------------------------------------------------------- semantic elements

export const semanticElementsQuestions: readonly QuestionSource[] = [
  ...choiceFamilyFor(
    'html-semantic-landmarks-basic',
    1,
    'Pick the element whose name describes the role of the content.',
    [
      {
        key: 'main',
        question: 'Which element wraps the dominant content of a page, the part unique to it?',
        correct: '`<main>`',
        wrong: ['`<section>`', '`<article>`', '`<div id="content">`'],
        why: '`<main>` marks the main content and exposes the `main` landmark, so screen-reader users can jump straight to it.',
      },
      {
        key: 'nav',
        question: 'Which element is meant for a block of major navigation links?',
        correct: '`<nav>`',
        wrong: ['`<menu>`', '`<aside>`', '`<header>`'],
        why: '`<nav>` marks major navigation such as the site menu or a table of contents and exposes the `navigation` landmark.',
      },
      {
        key: 'footer',
        question:
          'Which element fits the area at the bottom of a page with copyright, contact and legal links?',
        correct: '`<footer>`',
        wrong: ['`<aside>`', '`<address>`', '`<section>`'],
        why: 'A `<footer>` holds information about its section or page, such as copyright and related links; at page level it becomes the `contentinfo` landmark.',
      },
    ],
  ),
  ...choiceFamilyFor(
    'html-semantic-article-section',
    2,
    'Ask whether the content makes sense on its own, belongs to a themed group, or is only there for styling.',
    [
      {
        key: 'article',
        question:
          'A blog index shows post previews; each could be shared or shown on its own. Which element fits one preview?',
        correct: '`<article>`',
        wrong: ['`<section>`', '`<aside>`', '`<div>`'],
        why: '`<article>` is for self-contained content that could be distributed independently: posts, comments, product cards.',
      },
      {
        key: 'section',
        question:
          'A settings page has groups "Profile" and "Security", each starting with a heading. Which element fits one group?',
        correct: '`<section>`',
        wrong: ['`<article>`', '`<nav>`', '`<main>`'],
        why: 'A `<section>` is a thematic part of a document, normally introduced by a heading. The groups are parts of one page, not standalone content.',
      },
      {
        key: 'div',
        question:
          'You need a wrapper only to apply a flex layout to two buttons. Which element fits?',
        correct: '`<div>`',
        wrong: ['`<section>`', '`<article>`', '`<aside>`'],
        why: '`<div>` has no meaning, which is exactly right for a wrapper that exists only for styling. Semantic elements would add structure that is not there.',
      },
    ],
  ),
  ...choiceFamilyFor(
    'html-semantic-headings',
    2,
    'Heading levels describe structure; CSS describes size.',
    [
      {
        key: 'skip',
        question:
          'Why not jump from `<h2>` straight to `<h5>` because `<h5>` looks the right size?',
        correct:
          'Levels describe the outline; skipped levels suggest missing sections to users who navigate by heading',
        wrong: [
          'Browsers refuse to render an `<h5>` without an `<h4>` before it',
          '`<h5>` is deprecated in current HTML',
          'Search engines ignore all headings below `<h3>`',
        ],
        why: 'Screen-reader users list and jump between headings by level. Pick the level that fits the structure and set the size with CSS.',
      },
      {
        key: 'size',
        question:
          'A designer wants a section heading to look smaller than usual. What should you do?',
        correct: 'Keep the heading level that fits the structure and change its size with CSS',
        wrong: [
          'Use a lower level, such as `<h4>`, that is smaller by default',
          'Replace the heading with a bold `<p>`',
          'Use `<small>` inside the heading instead of CSS',
        ],
        why: 'Visual size and document structure are independent. Changing the level to change the look breaks the outline.',
      },
      {
        key: 'styled-div',
        question:
          'Section titles are written as `<div class="title">`, styled big and bold. What is the problem?',
        correct:
          'Assistive technology does not see them as headings, so users cannot jump between sections',
        wrong: [
          'Divs cannot be styled with a large font size',
          'There is no problem as long as the text looks like a heading',
          'The page will fail to validate because divs need an `id`',
        ],
        why: 'Headings carry meaning only when they are `<h1>`–`<h6>` elements (or have `role="heading"`). Styling alone does not create structure.',
      },
    ],
  ),
  ...scenarioFamily(
    'html-semantic-outline',
    3,
    'Each nesting level of content should be one heading level deeper.',
    [
      {
        key: 'skipped',
        scenario: 'A page is structured like this.',
        question: 'What is wrong with the heading structure?',
        code: html(
          '<h1>Account</h1>\n<section>\n  <h3>Profile</h3>\n  <p>…</p>\n</section>\n<section>\n  <h3>Security</h3>\n  <p>…</p>\n</section>',
        ),
        correct: 'The level jumps from `<h1>` to `<h3>`; the section headings should be `<h2>`',
        wrong: [
          'A `<section>` may not contain a heading',
          'Each `<section>` must start with its own `<h1>`',
          'Nothing: `<section>` resets the heading levels automatically',
        ],
        why: 'Heading levels alone define the structure (the old "sectioning outline" was removed from the standard), so subsections of the `<h1>` need `<h2>`.',
      },
      {
        key: 'nested',
        scenario: 'A news page lists articles inside a section.',
        question: 'Which heading element should `<h?>` be?',
        code: html(
          '<h1>City Times</h1>\n<section>\n  <h2>Latest news</h2>\n  <article>\n    <h?>Bridge reopens</h?>\n    <p>…</p>\n  </article>\n</section>',
        ),
        correct: '`<h3>`',
        wrong: ['`<h1>`', '`<h2>`', '`<h4>`'],
        why: 'The articles belong to "Latest news" (`<h2>`), so their headings are one level deeper. Browsers do not adjust levels based on nesting.',
      },
    ],
  ),
  ...multiSelectFamily(
    'html-semantic-landmark-roles',
    4,
    'Some elements are landmarks only in certain places, or only when they have a name.',
    [
      {
        key: 'landmarks',
        question: 'Which elements are exposed as landmarks to assistive technology by default?',
        options: [
          '`<main>`',
          '`<nav>`',
          '`<aside>` directly inside `<body>`',
          '`<header>` directly inside `<body>`',
          '`<section>` without a heading or label',
          '`<div>`',
        ],
        correct: [
          '`<main>`',
          '`<nav>`',
          '`<aside>` directly inside `<body>`',
          '`<header>` directly inside `<body>`',
        ],
        why: '`main`, `nav`, a page-level `aside` (complementary) and a page-level `header` (banner) are landmarks. A `<section>` becomes a `region` landmark only when it has an accessible name; a `<div>` never is one.',
      },
      {
        key: 'header-footer',
        question: 'Which of these are the page `banner` or `contentinfo` landmark?',
        options: [
          '`<header>` directly inside `<body>`',
          '`<footer>` directly inside `<body>`',
          '`<header>` inside an `<article>`',
          '`<footer>` inside a `<section>`',
          '`<header>` inside `<main>`',
        ],
        correct: ['`<header>` directly inside `<body>`', '`<footer>` directly inside `<body>`'],
        why: 'A `<header>` or `<footer>` is the page banner or contentinfo only when it is not inside `article`, `aside`, `main`, `nav` or `section`; there it just belongs to that section.',
      },
    ],
  ),
  ...choiceFamilyFor(
    'html-semantic-rules',
    5,
    'The standard has precise rules for where some elements may appear.',
    [
      {
        key: 'main-count',
        question: 'How many `<main>` elements may a document have?',
        correct: 'One visible `<main>`; any others must have the `hidden` attribute',
        wrong: [
          'One per `<section>`',
          'Any number, as long as each has an `id`',
          'Exactly one, and it may never be hidden',
        ],
        why: 'A document must not have more than one `<main>` without `hidden`. Single-page apps may keep several in the DOM and hide all but the current one.',
      },
      {
        key: 'main-placement',
        question: 'Which placement of `<main>` is not allowed?',
        correct: 'Inside an `<article>`',
        wrong: [
          'Directly inside `<body>`',
          'Inside a wrapper `<div>` in `<body>`',
          'Inside `<app-root>`, the host element of an Angular root component',
        ],
        why: '`<main>` may only be inside `html`, `body`, `div`, an unnamed `form`, or an autonomous custom element such as `<app-root>`; never inside `article`, `aside`, `header`, `footer` or `nav`.',
      },
      {
        key: 'address',
        question: 'What does the `<address>` element mean?',
        correct: 'Contact information for the nearest `<article>` or for the whole document',
        wrong: [
          'Any postal address mentioned in the text',
          'A URL that the browser should make clickable',
          'The location of the server that sent the page',
        ],
        why: '`<address>` is for contact details of the author or owner of its article or page, not for arbitrary addresses (use a `<p>` for those).',
      },
    ],
  ),
];

// ---------------------------------------------------------------- forms and inputs

export const formsQuestions: readonly QuestionSource[] = [
  ...choiceFamilyFor(
    'html-forms-input-types',
    1,
    'The `type` attribute changes the keyboard, the validation and the widget.',
    [
      {
        key: 'email',
        question:
          'Which input gives an email keyboard on phones and checks that the value looks like an email address?',
        correct: '`<input type="email">`',
        wrong: ['`<input type="text" email>`', '`<input type="mail">`', '`<input type="address">`'],
        why: '`type="email"` validates the format and shows a keyboard with `@` on mobile devices. `mail` and `address` are not input types.',
      },
      {
        key: 'tel',
        question: 'Which input type fits a phone number such as `+1 (555) 010-0199`?',
        correct: '`tel`',
        wrong: ['`number`', '`text` with `inputmode="decimal"`', '`phone`'],
        why: '`type="tel"` shows a phone keypad but accepts any characters. `number` would reject `+`, spaces and parentheses and drop leading zeros.',
      },
      {
        key: 'checkbox',
        question:
          'Users may choose any number of toppings from a short list. Which input type fits each topping?',
        correct: '`checkbox`',
        wrong: ['`radio`', '`select`', '`option`'],
        why: 'Checkboxes are independent on/off choices. Radio buttons in a group allow only one choice; `select` and `option` are elements, not input types.',
      },
    ],
  ),
  ...choiceFamilyFor(
    'html-forms-name',
    1,
    'The submitted data is built from each control’s `name` and value.',
    [
      {
        key: 'no-name',
        question:
          'A text input inside a form has no `name` attribute. What happens when the form is submitted?',
        correct: 'Its value is not included in the submitted data',
        wrong: [
          'It is submitted under its `id` instead',
          'It is submitted under the key `input`',
          'The browser blocks the submission',
        ],
        why: 'Only controls with a `name` contribute to the form data set. The `id` is for labels, CSS and scripts.',
      },
      {
        key: 'radio-group',
        question: 'How do several radio buttons become one group where only one can be selected?',
        correct: 'They share the same `name` within the form',
        wrong: [
          'They share the same `id`',
          'They are placed next to each other in the markup',
          'They share the same `value`',
        ],
        why: 'Radio buttons with the same `name` in the same form form a group; checking one unchecks the others. Ids must be unique anyway.',
      },
    ],
  ),
  ...scenarioFamily(
    'html-forms-button-type',
    2,
    'Check what a `<button>` does inside a form when no `type` is given.',
    [
      {
        key: 'default-submit',
        scenario: 'Clicking "Add row" adds a row, then the page immediately reloads.',
        question: 'Why does the page reload?',
        code: html(
          '<form action="/orders">\n  <input name="item">\n  <button onclick="addRow()">Add row</button>\n  <button type="submit">Save</button>\n</form>',
        ),
        correct:
          'A `<button>` without a `type` in a form is a submit button, so it also submits the form',
        wrong: [
          'An `onclick` handler always reloads the page when it finishes',
          'Forms submit automatically whenever their content changes',
          'Only the last button of a form may have a click handler',
        ],
        why: 'The default `type` of `<button>` is `submit`. Give buttons that are not meant to submit `type="button"`.',
      },
      {
        key: 'fix',
        scenario: 'A "Show password" button inside a login form submits the form when clicked.',
        question: 'Which change stops it from submitting?',
        correct: 'Add `type="button"` to it',
        wrong: [
          'Add `type="reset"` to it',
          'Move the `onclick` handler to the `<form>` element',
          'Add `formnovalidate` to it',
        ],
        why: '`type="button"` makes a button that does nothing by default. `reset` would clear the form, and `formnovalidate` still submits (it only skips validation).',
      },
      {
        key: 'reset',
        scenario:
          'A form has `<button type="reset">Clear</button>` and its fields were pre-filled with `value` attributes.',
        question: 'What happens when the user edits some fields and clicks "Clear"?',
        correct: 'Every control goes back to its initial value from the markup',
        wrong: [
          'Every control is emptied, including the pre-filled ones',
          'The form is submitted with empty values',
          'Only the field that currently has focus is cleared',
        ],
        why: 'Reset restores the default values (the `value` attributes, `checked`, `selected`), not empty values. That surprises users, so reset buttons are rarely a good idea.',
      },
    ],
  ),
  ...choiceFamilyFor(
    'html-forms-validation-attrs',
    2,
    'Constraint attributes are checked when the form is submitted.',
    [
      {
        key: 'required',
        question:
          'An input has `required` and the user submits the form with it empty. What happens?',
        correct: 'The browser blocks the submission and shows a message on the field',
        wrong: [
          'The form is submitted and the server receives an error flag',
          'The field is filled with its placeholder text',
          'Nothing: `required` only adds an asterisk to the label',
        ],
        why: 'Built-in validation runs on submit: the first invalid field gets focus and a message, and the form is not sent (unless the form has `novalidate`).',
      },
      {
        key: 'pattern',
        question: 'An input has `pattern="[0-9]{5}"` and the user types `123456`. Is it valid?',
        correct: 'No: the pattern must match the whole value, which has six digits',
        wrong: [
          'Yes: the value contains five digits in a row',
          'Yes: `pattern` is only checked for `type="number"`',
          'No: `pattern` only allows letters',
        ],
        why: 'The pattern is anchored to the entire value, as if written `^(?:[0-9]{5})$`.',
      },
      {
        key: 'min-max',
        question:
          'An `<input type="number" min="1" max="10">` contains `12`, typed by the user. What happens?',
        correct: 'The value stays, but the field is invalid and blocks submission',
        wrong: [
          'The browser changes the value to `10` automatically',
          'The browser prevents typing the second digit',
          'The value is valid because `max` only limits the spinner arrows',
        ],
        why: 'Users can type any number; `min` and `max` make an out-of-range value invalid (`rangeOverflow`), which is reported on submit.',
      },
    ],
  ),
  ...scenarioFamily(
    'html-forms-submission',
    3,
    'Only successful controls are sent: they need a name, must not be disabled, and checkboxes must be checked.',
    [
      {
        key: 'checkbox-on',
        scenario: 'The form below is submitted with the checkbox checked.',
        question: 'What does the form data contain for it?',
        code: html(
          '<form action="/signup">\n  <input type="checkbox" name="newsletter" checked>\n  <button>Sign up</button>\n</form>',
        ),
        correct: '`newsletter=on`',
        wrong: ['`newsletter=true`', '`newsletter=checked`', '`newsletter=1`'],
        why: 'A checked checkbox without a `value` attribute submits the value `on`. Set `value` to send something else.',
      },
      {
        key: 'unchecked',
        scenario: 'The same signup form is submitted with the checkbox unchecked.',
        question: 'What does the form data contain for the checkbox?',
        code: html('<input type="checkbox" name="newsletter" value="yes">'),
        correct: 'Nothing: unchecked checkboxes are not sent at all',
        wrong: ['`newsletter=no`', '`newsletter=` (an empty value)', '`newsletter=off`'],
        why: 'Unchecked checkboxes are left out of the form data, so the server must treat a missing key as "unchecked".',
      },
      {
        key: 'disabled-readonly',
        scenario: 'A form contains these two fields and is submitted.',
        question: 'Which values are sent?',
        code: html('<input name="a" value="1" disabled>\n<input name="b" value="2" readonly>'),
        correct: 'Only `b=2`',
        wrong: ['Only `a=1`', 'Both `a=1` and `b=2`', 'Neither of them'],
        why: 'Disabled controls are not submitted; read-only ones are (the user just cannot edit them).',
      },
      {
        key: 'select-value',
        scenario: 'The user picks "Medium" and submits the form.',
        question: 'What is sent?',
        code: html(
          '<select name="size">\n  <option value="s">Small</option>\n  <option value="m">Medium</option>\n</select>',
        ),
        correct: '`size=m`',
        wrong: ['`size=Medium`', '`size=1`', '`m=Medium`'],
        why: 'An option submits its `value` attribute; its text is used only when there is no `value`.',
      },
    ],
  ),
  ...multiSelectFamily(
    'html-forms-controls',
    4,
    'Some form controls do not follow the rules of `<input>`.',
    [
      {
        key: 'textarea',
        question: 'Which statements about `<textarea>` are true?',
        options: [
          'Its initial value is its text content, not a `value` attribute',
          'It needs a closing `</textarea>` tag',
          'It supports `maxlength` and `required`',
          'It supports the `pattern` attribute',
          'It is a void element like `<input>`',
        ],
        correct: [
          'Its initial value is its text content, not a `value` attribute',
          'It needs a closing `</textarea>` tag',
          'It supports `maxlength` and `required`',
        ],
        why: 'A textarea’s default value is the text between its tags, so it is not void. `maxlength`, `minlength` and `required` apply; `pattern` does not.',
      },
      {
        key: 'skip-validation',
        question:
          'A form has a required field that is empty. Which of these let the user still submit the form?',
        options: [
          '`novalidate` on the `<form>`',
          '`formnovalidate` on the submit button that is clicked',
          '`autocomplete="off"` on the `<form>`',
          '`inputmode="none"` on the field',
          '`method="post"` on the `<form>`',
        ],
        correct: [
          '`novalidate` on the `<form>`',
          '`formnovalidate` on the submit button that is clicked',
        ],
        why: '`novalidate` turns off validation for the whole form; `formnovalidate` does it for one submit button, for example "Save draft". The others do not affect validation.',
      },
    ],
  ),
  ...scenarioFamily(
    'html-forms-advanced',
    5,
    'Look at which control submits and how it is connected to the form.',
    [
      {
        key: 'enter-submit',
        scenario:
          'A search form has one text input and no button. The user types and presses Enter.',
        question: 'What happens?',
        code: html('<form action="/search">\n  <input type="search" name="q">\n</form>'),
        correct: 'The form is submitted',
        wrong: [
          'Nothing, because the form has no submit button',
          'A line break is inserted into the field',
          'The browser shows an error that the form has no button',
        ],
        why: 'Implicit submission: with no submit button, pressing Enter still submits a form that has only one field of this kind. With two or more text fields and no button, Enter does nothing.',
      },
      {
        key: 'form-attribute',
        scenario:
          'A dialog shows a form in its body and the "Pay" button in its footer, outside the `<form>` element.',
        question: 'How do you make the button submit that form without moving it?',
        code: html(
          '<form id="checkout" action="/pay">…</form>\n<footer>\n  <button ???>Pay</button>\n</footer>',
        ),
        correct: 'Add `form="checkout"` to the button',
        wrong: [
          'Add `for="checkout"` to the button',
          'Add `target="checkout"` to the button',
          'It is impossible; a button must be inside its form',
        ],
        why: 'The `form` attribute associates a control or button with a form by `id`, wherever it is in the document.',
      },
      {
        key: 'submitter',
        scenario: 'The user clicks "Publish".',
        question: 'What does the form data contain for the buttons?',
        code: html(
          '<form action="/posts">\n  <input name="title">\n  <button name="action" value="save">Save</button>\n  <button name="action" value="publish">Publish</button>\n</form>',
        ),
        correct: 'Only `action=publish`',
        wrong: [
          'Both `action=save` and `action=publish`',
          'Nothing: buttons are never part of the form data',
          'Only `action=save`, because it comes first',
        ],
        why: 'Only the button that submitted the form (the submitter) adds its `name` and `value`, which lets one form offer several actions.',
      },
    ],
  ),
];

// ---------------------------------------------------------------- labels

export const labelsQuestions: readonly QuestionSource[] = [
  ...choiceFamilyFor(
    'html-labels-basics',
    1,
    'A label is both what a screen reader announces and a bigger click target.',
    [
      {
        key: 'why',
        question: 'Why should every form field have a `<label>`?',
        correct:
          'It gives the field its accessible name, and clicking it focuses or toggles the field',
        wrong: [
          'Browsers do not submit fields that have no label',
          'Labels are required for `required` validation to work',
          'It makes the field’s value bold when it is submitted',
        ],
        why: 'Screen readers announce the label when the field gets focus, and the label text becomes part of the clickable area.',
      },
      {
        key: 'placeholder',
        question: 'Why is a `placeholder` not a replacement for a label?',
        correct:
          'It disappears as soon as the user types, so the field’s purpose is no longer visible',
        wrong: [
          'Placeholders are not supported on `type="email"`',
          'Placeholder text is submitted along with the value',
          'Placeholders are hidden from all users by default',
        ],
        why: 'Once a field has a value the hint is gone, which hurts memory and review of the form. Placeholders also tend to have low contrast.',
      },
      {
        key: 'for',
        question: 'What does the `for` attribute of `<label for="email">` refer to?',
        correct: 'The `id` of the form control',
        wrong: [
          'The `name` of the form control',
          'The `type` of the form control',
          'The `id` of the form',
        ],
        why: '`for` must match the `id` of a labelable element in the same document.',
      },
    ],
  ),
  ...scenarioFamily(
    'html-labels-for-id',
    2,
    'Compare the label’s `for` with the control’s `id` exactly.',
    [
      {
        key: 'name-not-id',
        scenario:
          'Clicking the label text does not focus the input, and a screen reader announces it without a name.',
        question: 'Why?',
        code: html('<label for="email">Email</label>\n<input type="email" name="email">'),
        correct: '`for` refers to an `id`, and the input has only a `name`',
        wrong: [
          'The label must come after the input',
          '`for` does not work with `type="email"`',
          'Labels only work when wrapped in a `<fieldset>`',
        ],
        why: 'Add `id="email"` to the input (or wrap it in the label). The `name` is only used for submission.',
      },
      {
        key: 'typo',
        scenario: 'Clicking the label does nothing.',
        question: 'What is the cause?',
        code: html(
          '<label for="e-mail">Email</label>\n<input type="email" id="email" name="email">',
        ),
        correct: 'The `for` value `e-mail` does not match the `id` `email`',
        wrong: [
          'The input needs a `label` attribute pointing back',
          'Ids may not contain hyphens',
          'A label cannot be used with an input that has a `name`',
        ],
        why: 'The match is exact and case-sensitive; any difference breaks the association.',
      },
      {
        key: 'duplicate-id',
        scenario:
          'A reusable address component is shown twice on a page (billing and shipping). Clicking the "Street" label of the shipping address focuses the billing street input.',
        question: 'What is the cause?',
        code: html('<label for="street">Street</label>\n<input id="street" name="street">'),
        correct:
          'Both copies use `id="street"`, and the label points to the first element with that id',
        wrong: [
          'Labels always focus the first input on the page',
          'The two inputs share a `name`, so the browser merges them',
          'A label may only be used once per document',
        ],
        why: 'Ids must be unique in the document. Generate a unique id per component instance, or wrap the input in its label.',
      },
    ],
  ),
  ...choiceFamilyFor(
    'html-labels-implicit',
    2,
    'A label can also contain its control instead of pointing to it.',
    [
      {
        key: 'wrap',
        question: 'Is `<label>Email <input type="email"></label>` a correctly labeled field?',
        correct: 'Yes: a label labels the control it contains, no `for` or `id` needed',
        wrong: [
          'No: a label must always have a `for` attribute',
          'No: an input may not be placed inside a label',
          'Only if the input also has `aria-label`',
        ],
        why: 'This is an implicit label. It is handy in components because it needs no unique id.',
      },
      {
        key: 'checkbox',
        question:
          'In `<label><input type="checkbox"> Remember me</label>`, what happens when the user clicks the text "Remember me"?',
        correct: 'The checkbox is toggled',
        wrong: [
          'Nothing: only the box itself is clickable',
          'The text is selected and the checkbox keeps its state',
          'The form is submitted',
        ],
        why: 'Clicking a label activates its control, so for a checkbox the whole text is a click target.',
      },
      {
        key: 'two-inputs',
        question:
          'Which input does `<label>From <input name="from"> to <input name="to"></label>` label?',
        correct: 'Only the first input',
        wrong: ['Both inputs', 'Only the second input', 'Neither: the markup is ignored'],
        why: 'A label without `for` labels only its first labelable descendant. Give each field its own label.',
      },
    ],
  ),
  ...choiceFamilyFor(
    'html-labels-fieldset',
    3,
    'Group related controls so their common question is announced with each of them.',
    [
      {
        key: 'radio-group',
        question:
          'The question "Shipping speed" has three radio buttons: Standard, Express, Overnight. What is the best markup?',
        correct:
          'A `<fieldset>` with `<legend>Shipping speed</legend>`, and a `<label>` for each radio button',
        wrong: [
          'A `<label>` "Shipping speed" pointing to the first radio button',
          'A `<div>` with an `<h3>` "Shipping speed" and no labels on the radios',
          'One `<label>` wrapping all three radio buttons',
        ],
        why: 'The legend names the group and each label names one option; screen readers announce "Shipping speed, group" with the options.',
      },
      {
        key: 'legend-position',
        question: 'Where must the `<legend>` of a `<fieldset>` be placed?',
        correct: 'As the first child of the `<fieldset>`',
        wrong: [
          'Anywhere inside the `<fieldset>`',
          'Just before the `<fieldset>`, outside it',
          'Inside the first `<label>` of the group',
        ],
        why: 'Only a `<legend>` that is the first child of its fieldset is its caption.',
      },
      {
        key: 'disabled',
        question: 'What does `<fieldset disabled>` do?',
        correct: 'It disables every form control inside it, so they cannot be used or submitted',
        wrong: [
          'It only grays out the legend text',
          'It hides the fieldset and its content',
          'Nothing: `disabled` only applies to inputs and buttons',
        ],
        why: 'A disabled fieldset disables all its descendant controls (except those inside its legend). It is a quick way to lock a form section.',
      },
    ],
  ),
  ...scenarioFamily(
    'html-labels-errors',
    4,
    'Visible text near a field is not connected to it until you reference it.',
    [
      {
        key: 'describedby',
        scenario:
          'After a failed submit, the message below appears under the email field. Sighted users see it, but a screen reader announces only "Email, edit text" when the field gets focus.',
        question: 'What connects the message to the field?',
        code: html(
          '<label for="email">Email</label>\n<input id="email" type="email">\n<p class="error">Enter an address like name@example.com</p>',
        ),
        correct: 'Give the message an `id` and add `aria-describedby` with that id to the input',
        wrong: [
          'Move the message above the input in the markup',
          'Add `role="alert"` to the `<label>`',
          'Add `title` with the message to the `<p>`',
        ],
        why: '`aria-describedby` makes the message the field’s description, announced after its name. The label stays the name.',
      },
      {
        key: 'invalid',
        scenario: 'The email field from the previous form fails validation in your app’s own code.',
        question: 'Which attribute tells assistive technology that the current value is invalid?',
        correct: '`aria-invalid="true"` on the input',
        wrong: [
          '`aria-errormessage` alone, without any other attribute',
          '`class="invalid"` on the input',
          '`aria-hidden="true"` on the error message',
        ],
        why: '`aria-invalid` exposes the invalid state; set it only after validation fails and remove it when fixed. `aria-errormessage` only takes effect together with `aria-invalid="true"`.',
      },
      {
        key: 'hint',
        scenario: 'A password field should say "At least 12 characters" before the user types.',
        question: 'What is the best markup for the hint?',
        correct:
          'A visible text element below the field, referenced from the input with `aria-describedby`',
        wrong: [
          'Put the hint in the `placeholder`',
          'Put the hint in the `title` attribute only',
          'Put the hint inside the label with `aria-hidden="true"`',
        ],
        why: 'The hint stays visible while typing and is announced as the description, after the name "Password".',
      },
    ],
  ),
  ...multiSelectFamily(
    'html-labels-accessible-name',
    4,
    'A name comes from a label or a naming ARIA attribute, not from submission attributes.',
    [
      {
        key: 'which-name',
        question: 'Which of these give a text input an accessible name?',
        options: [
          'A `<label for>` matching the input’s `id`',
          'A `<label>` that wraps the input',
          '`aria-label="Search"` on the input',
          '`aria-labelledby` pointing to a visible heading',
          '`name="search"` on the input',
          '`aria-describedby` pointing to a hint',
        ],
        correct: [
          'A `<label for>` matching the input’s `id`',
          'A `<label>` that wraps the input',
          '`aria-label="Search"` on the input',
          '`aria-labelledby` pointing to a visible heading',
        ],
        why: 'Labels and the two naming ARIA attributes produce a name. `name` is only for submission, and `aria-describedby` adds a description, not a name.',
      },
      {
        key: 'labelable',
        question: 'Which elements can be associated with a `<label>`?',
        options: [
          '`<input type="text">`',
          '`<select>`',
          '`<textarea>`',
          '`<button>`',
          '`<div tabindex="0">`',
          '`<input type="hidden">`',
        ],
        correct: ['`<input type="text">`', '`<select>`', '`<textarea>`', '`<button>`'],
        why: 'Labelable elements are `button`, `input` (except hidden), `meter`, `output`, `progress`, `select`, `textarea` and form-associated custom elements. A focusable `div` is not one.',
      },
    ],
  ),
  ...scenarioFamily(
    'html-labels-name-priority',
    5,
    'When several naming sources exist, one wins in a fixed order.',
    [
      {
        key: 'aria-label-wins',
        scenario: 'An input has both a label and an `aria-label`.',
        question: 'What accessible name does a screen reader announce?',
        code: html('<label for="q">Search</label>\n<input id="q" aria-label="Find products">'),
        correct: '"Find products"',
        wrong: ['"Search"', '"Search Find products"', 'No name, because the two conflict'],
        why: '`aria-label` overrides the native `<label>`. That is why it is risky: the visible text and the announced name can drift apart (and voice-control users say what they see).',
      },
      {
        key: 'labelledby-wins',
        scenario: 'An input has `aria-labelledby`, `aria-label` and a native label.',
        question: 'What accessible name is announced?',
        code: html(
          '<h2 id="billing">Billing address</h2>\n<label for="city">City</label>\n<input id="city" aria-label="Town" aria-labelledby="billing">',
        ),
        correct: '"Billing address"',
        wrong: ['"Town"', '"City"', '"Billing address City Town"'],
        why: 'The order is `aria-labelledby`, then `aria-label`, then the native label. Here `aria-labelledby` replaces the rest; list both ids (`billing city`) to get "Billing address City".',
      },
    ],
  ),
];

// ---------------------------------------------------------------- tables

export const tablesQuestions: readonly QuestionSource[] = [
  ...choiceFamilyFor(
    'html-tables-when',
    1,
    'Tables carry meaning: rows and columns that relate to each other.',
    [
      {
        key: 'tabular',
        question: 'When is a `<table>` the right element?',
        correct: 'For data whose rows and columns relate, such as a price list or a schedule',
        wrong: [
          'For placing a sidebar next to the main content',
          'For any content that should be aligned in columns, such as a form',
          'For a navigation menu with several links',
        ],
        why: 'Tables are for tabular data. Layout is done with CSS (grid, flexbox), which keeps the markup meaningful.',
      },
      {
        key: 'layout',
        question: 'Why should tables not be used for page layout?',
        correct:
          'Screen readers announce rows and columns that mean nothing, and the layout cannot adapt with CSS easily',
        wrong: [
          'Browsers no longer render nested tables',
          'Tables cannot contain images or links',
          'Tables are deprecated in current HTML',
        ],
        why: 'A table tells assistive technology "this is data in a grid". Use CSS grid or flexbox for layout.',
      },
    ],
  ),
  ...choiceFamilyFor('html-tables-elements', 1, 'Each part of a table has its own element.', [
    {
      key: 'th',
      question: 'Which element is a header cell, such as "Price" at the top of a column?',
      correct: '`<th>`',
      wrong: ['`<thead>`', '`<td class="header">`', '`<header>`'],
      why: '`<th>` is a header cell; `<thead>` groups header rows; `<header>` has nothing to do with tables.',
    },
    {
      key: 'caption',
      question: 'Which element gives a table a title that is associated with it?',
      correct: '`<caption>`',
      wrong: ['`<title>`', '`<legend>`', '`<th>` in the first row'],
      why: '`<caption>` is the table’s title; screen readers announce it when entering the table.',
    },
    {
      key: 'tr',
      question: 'Which element is a table row?',
      correct: '`<tr>`',
      wrong: ['`<td>`', '`<row>`', '`<tbody>`'],
      why: '`<tr>` holds the cells (`<td>` and `<th>`) of one row; `<tbody>` groups rows.',
    },
  ]),
  ...choiceFamilyFor(
    'html-tables-sections',
    2,
    'Rows can be grouped into a header, a body and a footer.',
    [
      {
        key: 'thead',
        question: 'Which element groups the rows with the column headers?',
        correct: '`<thead>`',
        wrong: ['`<th>`', '`<caption>`', '`<colgroup>`'],
        why: '`<thead>` holds the header rows; `<tbody>` and `<tfoot>` hold the body and the summary rows.',
      },
      {
        key: 'tfoot',
        question: 'Which element fits a row with column totals at the bottom of an invoice table?',
        correct: '`<tfoot>`',
        wrong: ['`<footer>`', '`<tbody>`', '`<caption>`'],
        why: '`<tfoot>` groups summary rows. `<footer>` is a page or section footer, not part of tables.',
      },
    ],
  ),
  ...scenarioFamily(
    'html-tables-scope',
    3,
    'A header cell needs to say which cells it describes.',
    [
      {
        key: 'col',
        scenario: 'A table has this header row.',
        question: 'What does `scope="col"` tell assistive technology?',
        code: html(
          '<thead>\n  <tr>\n    <th scope="col">Product</th>\n    <th scope="col">Price</th>\n  </tr>\n</thead>',
        ),
        correct: 'Each header applies to the cells below it in its column',
        wrong: [
          'The column may be sorted by clicking the header',
          'The header is shown only when the column is visible',
          'Each header applies to the cells to its right',
        ],
        why: 'With the scope known, a screen reader announces "Price, 12.00" when moving through the column.',
      },
      {
        key: 'row',
        scenario: 'In each body row the first cell is the product name, which identifies the row.',
        question: 'What should the first cell be instead of `<td>`?',
        code: html('<tr>\n  <td>Keyboard</td>\n  <td>49.00</td>\n  <td>In stock</td>\n</tr>'),
        correct: '`<th scope="row">`',
        wrong: ['`<td scope="row">`', '`<th scope="col">`', '`<td class="row-header">`'],
        why: 'A `<th scope="row">` makes the name the header of its row, so "Keyboard" is announced with the price and stock cells.',
      },
      {
        key: 'caption-position',
        scenario: 'You add a caption "Order summary" to an existing table.',
        question: 'Where does the `<caption>` go?',
        correct: 'As the first child of `<table>`',
        wrong: [
          'Just before the `<table>` element',
          'Inside the first `<th>`',
          'As the last child of `<thead>`',
        ],
        why: 'The caption must be the first child of the table; CSS `caption-side` can still show it below.',
      },
    ],
  ),
  ...multiSelectFamily(
    'html-tables-accessible',
    3,
    'Decide whether the table holds data, and then how its headers are expressed.',
    [
      {
        key: 'helps',
        question: 'Which help screen-reader users understand a data table?',
        options: [
          'A `<caption>` describing the table',
          '`<th>` cells with a `scope` attribute',
          'The `headers` attribute on cells in tables with several header levels',
          'Bold text in the first row of `<td>` cells',
          '`role="presentation"` on the table',
        ],
        correct: [
          'A `<caption>` describing the table',
          '`<th>` cells with a `scope` attribute',
          'The `headers` attribute on cells in tables with several header levels',
        ],
        why: 'Captions and real header cells give structure; `headers` lists the ids of the header cells for complex tables. Bold `<td>`s are just styled data, and `role="presentation"` removes the table semantics.',
      },
      {
        key: 'layout-table',
        question:
          'An old page uses a `<table>` only to place a sidebar next to the content. Which are reasonable fixes?',
        options: [
          'Replace it with CSS grid or flexbox',
          'Until it can be replaced, add `role="presentation"` so its structure is not announced',
          'Add a `<caption>` describing the layout',
          'Turn its cells into `<th>` elements',
          'Add `scope="col"` to every cell',
        ],
        correct: [
          'Replace it with CSS grid or flexbox',
          'Until it can be replaced, add `role="presentation"` so its structure is not announced',
        ],
        why: 'Layout tables should become CSS layouts; meanwhile `role="presentation"` tells assistive technology to ignore the table structure. Captions and headers would make it look even more like data.',
      },
    ],
  ),
  ...scenarioFamily(
    'html-tables-span',
    4,
    'A spanning cell occupies slots in more than one row or column.',
    [
      {
        key: 'rowspan',
        scenario: 'A schedule table has two rows.',
        question: 'In the second row, which column is the cell `14:00` in?',
        code: html(
          '<tr>\n  <th scope="row" rowspan="2">Monday</th>\n  <td>9:00</td>\n</tr>\n<tr>\n  <td>14:00</td>\n</tr>',
        ),
        correct: 'The second column, because "Monday" also fills the first column of that row',
        wrong: [
          'The first column, because it is the first cell of its row',
          'The third column, after the rowspan and the 9:00 cell',
          'It is not shown, because the row is covered by the rowspan',
        ],
        why: 'The rowspan cell takes the first slot in both rows, so the next cell of row two moves to the second column.',
      },
      {
        key: 'colspan-short',
        scenario: 'A table has four columns. One body row is written like this.',
        question: 'What happens to this row?',
        code: html('<tr>\n  <td colspan="2">Shipping</td>\n  <td>Express</td>\n</tr>'),
        correct: 'It covers three of the four columns; the last slot has no cell',
        wrong: [
          'The browser stretches "Express" over the last two columns',
          'The browser ignores the `colspan` because the row is incomplete',
          'The whole table is not rendered',
        ],
        why: '`colspan="2"` takes two slots and "Express" one; the parser does not invent or stretch cells, so the fourth slot stays empty.',
      },
    ],
  ),
  ...scenarioFamily(
    'html-tables-parsing',
    5,
    'The parser enforces the table content model when it builds the DOM.',
    [
      {
        key: 'div-in-table',
        scenario: 'A note was placed between the table tag and the first row.',
        question: 'Where does the `div` end up in the DOM?',
        code: html(
          '<table>\n  <div>Prices include tax</div>\n  <tr><td>Tea</td><td>3.00</td></tr>\n</table>',
        ),
        correct: 'Before the table: the parser moves it out of the table',
        wrong: [
          'Inside the table, before the first row, as written',
          'Inside the first cell, together with "Tea"',
          'It is dropped completely',
        ],
        why: 'Content that is not allowed in a table is "foster parented": inserted just before the table. Put notes in a `<caption>` or outside the table.',
      },
      {
        key: 'tbody-selector',
        scenario:
          'Rows are written directly inside `<table>`, without `<tbody>`, and the CSS rule `table > tr { background: #eee; }` has no effect.',
        question: 'Why not?',
        code: html('<table>\n  <tr><td>Tea</td><td>3.00</td></tr>\n</table>'),
        correct: 'The parser wraps the rows in a `<tbody>`, so they are not children of `table`',
        wrong: [
          'Rows cannot have a background color; only cells can',
          'The child combinator `>` does not work in tables',
          'The rule needs `!important` to override the browser’s table styles',
        ],
        why: 'A `<tr>` directly in `<table>` gets an implied `<tbody>` parent in the DOM. Use `tr` or `tbody > tr` in the selector.',
      },
    ],
  ),
];

// ---------------------------------------------------------------- accessibility

export const accessibilityQuestions: readonly QuestionSource[] = [
  ...choiceFamilyFor(
    'html-a11y-alt',
    1,
    'Alternative text replaces the image for people who cannot see it.',
    [
      {
        key: 'informative',
        question: 'What is a good `alt` for the photo on a product page for a red canvas sneaker?',
        correct: '`alt="Red canvas sneaker, side view"`',
        wrong: ['`alt="image"`', '`alt="sneaker-red-01.jpg"`', '`alt=""`'],
        why: 'The alt text should convey what the image shows for this purpose. File names and "image" tell users nothing; an empty alt hides an informative image.',
      },
      {
        key: 'decorative',
        question: 'An image is a purely decorative divider. What should its `alt` be?',
        correct: '`alt=""`, so screen readers skip it',
        wrong: ['`alt="divider"`', 'No `alt` attribute at all', '`alt="decorative image"`'],
        why: 'An empty alt marks the image as decorative. Leaving the attribute out is different: screen readers may then read the file name.',
      },
      {
        key: 'missing',
        question: 'What can happen when an `<img>` has no `alt` attribute at all?',
        correct: 'Screen readers may announce the file name or URL instead',
        wrong: [
          'The browser does not display the image',
          'The image is treated as decorative and skipped',
          'The page fails to load in strict mode',
        ],
        why: 'Without `alt` assistive technology has no text and often falls back to the `src`. Always set `alt`, empty for decorative images.',
      },
    ],
  ),
  ...choiceFamilyFor('html-a11y-button-link', 1, 'Links go somewhere; buttons do something.', [
    {
      key: 'action',
      question: 'A control opens a dialog on the current page. Which element fits?',
      correct: '`<button type="button">`',
      wrong: ['`<a href="#">`', '`<div onclick="…">`', '`<span role="link">`'],
      why: 'Actions are buttons: they are focusable, activate with Enter and Space, and are announced as buttons.',
    },
    {
      key: 'navigate',
      question: 'A control takes the user to the order history page. Which element fits?',
      correct: '`<a href="/orders">`',
      wrong: [
        '`<button onclick="location.href=\'/orders\'">`',
        '`<div class="link">`',
        '`<span tabindex="0">`',
      ],
      why: 'Navigation is a link: users can open it in a new tab, copy it, and it is announced as a link.',
    },
    {
      key: 'div',
      question: 'Why is `<div onclick="save()">Save</div>` a poor button?',
      correct:
        'It cannot be reached with Tab, does not react to Enter or Space, and is not announced as a button',
      wrong: [
        'Divs cannot have click handlers in modern browsers',
        'It submits the surrounding form twice',
        'Divs cannot contain text',
      ],
      why: 'A `<div>` has no role, no focus and no keyboard behavior; a `<button>` has all of them built in.',
    },
  ]),
  ...multiSelectFamily(
    'html-a11y-native-button',
    2,
    'Compare what the native element provides with what you would have to rebuild.',
    [
      {
        key: 'div-button',
        question:
          'A `<div class="btn" onclick="save()">` must work like a real button. What would you have to add by hand?',
        options: [
          '`tabindex="0"`',
          '`role="button"`',
          'Key handlers for Enter and Space',
          'An `alt` attribute',
          'An `href` attribute',
        ],
        correct: ['`tabindex="0"`', '`role="button"`', 'Key handlers for Enter and Space'],
        why: 'Focus, role and keyboard activation all have to be rebuilt, which is why a `<button>` is the better choice.',
      },
      {
        key: 'native',
        question: 'What does a native `<button>` provide without any extra code?',
        options: [
          'It can be reached with the Tab key',
          'It activates with Enter and Space',
          'It is announced as a button',
          'With `disabled`, it ignores clicks and leaves the tab order',
          'A tooltip showing its label',
        ],
        correct: [
          'It can be reached with the Tab key',
          'It activates with Enter and Space',
          'It is announced as a button',
          'With `disabled`, it ignores clicks and leaves the tab order',
        ],
        why: 'All of these are built in. Tooltips are not: they come from the `title` attribute or your own code.',
      },
    ],
  ),
  ...choiceFamilyFor(
    'html-a11y-focus-order',
    2,
    'Keyboard users move through the page in an order you control with markup.',
    [
      {
        key: 'dom-order',
        question: 'In what order does the Tab key move through focusable elements by default?',
        correct: 'In the order they appear in the DOM',
        wrong: [
          'From left to right as they appear on screen',
          'From the largest element to the smallest',
          'In the order the elements were last clicked',
        ],
        why: 'Tab follows source order, so if CSS moves things around visually, the DOM order should still make sense.',
      },
      {
        key: 'positive-tabindex',
        question: 'Why avoid `tabindex="1"` (or any positive value)?',
        correct:
          'Those elements jump ahead of everything else, so the focus order no longer matches the page',
        wrong: [
          'Positive values make the element unfocusable',
          'Only form controls may have a `tabindex`',
          'It hides the element from screen readers',
        ],
        why: 'Positive values create a separate order that runs first and is hard to maintain. Use `0` to add an element in DOM order, or fix the DOM order.',
      },
      {
        key: 'minus-one',
        question: 'What does `tabindex="-1"` do?',
        correct: 'The element can be focused from script with `focus()`, but Tab skips it',
        wrong: [
          'The element is focused last when tabbing',
          'The element is hidden from screen readers',
          'The element can never receive focus',
        ],
        why: '`-1` is used for things like a dialog container or a heading that receives focus programmatically after navigation.',
      },
    ],
  ),
  ...choiceFamilyFor(
    'html-a11y-aria-rules',
    3,
    'ARIA changes only what assistive technology is told, never how the element behaves.',
    [
      {
        key: 'first-rule',
        question: 'When should you use ARIA attributes?',
        correct: 'Only when no native element or attribute provides the semantics you need',
        wrong: [
          'On every interactive element, to be explicit',
          'Instead of native elements, because ARIA is more flexible',
          'Only on pages that use a JavaScript framework',
        ],
        why: 'Native HTML has roles, states and keyboard behavior built in. ARIA adds none of the behavior, so misused ARIA often makes things worse.',
      },
      {
        key: 'icon-button',
        question:
          'A close button contains only an `<svg>` icon and no text. How do you give it a name?',
        correct: '`<button type="button" aria-label="Close">`',
        wrong: [
          '`<button type="button" alt="Close">`',
          '`<button type="button" role="close">`',
          '`<button type="button" aria-describedby="Close">`',
        ],
        why: '`aria-label` gives an accessible name when there is no visible text. `alt` only works on images, `close` is not a role, and `aria-describedby` takes ids.',
      },
    ],
  ),
  ...scenarioFamily(
    'html-a11y-scenarios',
    4,
    'Think about a keyboard user and a screen-reader user separately.',
    [
      {
        key: 'aria-hidden-focus',
        scenario: 'An off-screen menu is hidden from screen readers like this while it is closed.',
        question: 'What problem remains?',
        code: html(
          '<nav class="drawer closed" aria-hidden="true">\n  <a href="/home">Home</a>\n  <a href="/settings">Settings</a>\n</nav>',
        ),
        correct:
          'Keyboard users can still tab to the links, but screen readers announce nothing for them',
        wrong: [
          'The links are also removed from the page visually',
          '`aria-hidden` makes the links unclickable with a mouse',
          'There is no problem: `aria-hidden` also removes focus',
        ],
        why: '`aria-hidden` only hides from assistive technology. Use `hidden`, `display: none` or `inert` for content that should not be reachable at all.',
      },
      {
        key: 'outline-none',
        scenario: 'A global style sheet contains `*:focus { outline: none; }`.',
        question: 'Who is affected, and how?',
        correct: 'Keyboard users can no longer see which element has focus',
        wrong: [
          'Screen readers stop announcing the focused element',
          'Mouse users can no longer click focused elements',
          'Nobody: browsers restore the outline for keyboard users',
        ],
        why: 'The focus indicator is how keyboard users know where they are. Restyle it (for example with `:focus-visible`) instead of removing it.',
      },
      {
        key: 'link-text',
        scenario: 'A list of documents has a "Click here" link after each title.',
        question: 'What problem does this cause?',
        correct:
          'Screen-reader users who list the page’s links hear "Click here" many times with no destination',
        wrong: [
          'Browsers merge links that have the same text',
          'Search engines refuse to follow the links',
          'The links cannot be focused with the keyboard',
        ],
        why: 'Link text should describe the destination, for example "Download the 2026 price list".',
      },
    ],
  ),
  ...scenarioFamily(
    'html-a11y-advanced',
    5,
    'Look at what is in the DOM before the change, and what the attribute really changes.',
    [
      {
        key: 'live-region',
        scenario:
          'After saving, the app inserts `<div class="toast">Saved</div>` into the page. Sighted users see it; screen readers say nothing.',
        question: 'What is the reliable fix?',
        correct:
          'Keep an empty container with `role="status"` in the page from the start and put the message into it',
        wrong: [
          'Insert the toast with `role="status"` already set, at the moment it appears',
          'Add `tabindex="-1"` to the toast',
          'Add `aria-hidden="false"` to the toast',
        ],
        why: 'Live regions announce changes to their content, so the region must exist before the text changes. A region added together with its text is often not announced.',
      },
      {
        key: 'aria-disabled',
        scenario: 'A button is marked `<button aria-disabled="true" onclick="pay()">Pay</button>`.',
        question: 'What happens when a user clicks it or presses Enter on it?',
        correct:
          '`pay()` still runs: `aria-disabled` only tells assistive technology the button is disabled',
        wrong: [
          'Nothing: the button ignores clicks like with `disabled`',
          'The button is removed from the tab order',
          'The browser shows a "disabled" tooltip and blocks the event',
        ],
        why: 'Unlike `disabled`, `aria-disabled` keeps the button focusable (useful to explain why it is unavailable) but you must block the action yourself.',
      },
    ],
  ),
];
