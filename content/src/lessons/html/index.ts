import type { LessonSource } from '@pracstack/content-model';
import { doc, fragment, html } from '../helpers';

export const htmlLessons: readonly LessonSource[] = [
  {
    skillId: 'html-document-structure',
    version: 1,
    versions: 'HTML Living Standard, as implemented by current browsers',
    summary:
      'The skeleton every HTML page needs (doctype, root, head and body), what each line of it does, and how the browser parser turns markup into a DOM tree.',
    objectives: [
      'Write a complete document skeleton and explain the job of every line in it.',
      'Decide whether an element belongs in `<head>` or in `<body>`.',
      'Declare the character encoding, viewport and language so text, layout and assistive technology behave correctly.',
      'Predict how the parser repairs markup: implied elements, auto-closed paragraphs and a stray `/>`.',
      'Choose between classic, `defer`, `async` and module scripts.',
    ],
    introduction: [
      {
        kind: 'paragraph',
        text: 'An HTML file is text. The browser reads it from top to bottom and builds a tree of elements, the DOM, which CSS styles and JavaScript changes. A small, fixed skeleton at the top of every page tells the browser how to read the rest: which rendering mode to use, how to decode the bytes, how wide the screen is, and which language the text is in.',
      },
      {
        kind: 'code',
        caption: 'A complete skeleton for one page of a bakery site.',
        code: html(`<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Opening hours | Corner Bakery</title>
    <link rel="stylesheet" href="/css/site.css">
    <script src="/js/site.js" defer></script>
  </head>
  <body>
    <h1>Opening hours</h1>
    <p>Fresh bread from 7 a.m., every day except Monday.</p>
  </body>
</html>`),
      },
      {
        kind: 'list',
        items: [
          '`<!DOCTYPE html>` switches the browser into standards mode. It must be the first thing in the file.',
          '`<html lang="en">` is the root element; `lang` declares the language of everything inside it.',
          '`<head>` holds metadata: information about the page, not content shown in it.',
          '`<meta charset="utf-8">` comes first in the head, so the decoder knows the encoding before it reads any text.',
          'The viewport `<meta>` makes phones lay the page out at their real width.',
          '`<title>` names the page in the browser tab, in bookmarks, in history and in search results. It is not displayed in the page.',
          '`<body>` holds everything the user sees: headings, text, images, forms.',
        ],
      },
      {
        kind: 'paragraph',
        text: 'HTML parsing never fails. Where markup is missing or wrong, the parser follows exact repair rules from the standard, so every browser builds the same tree from the same broken file. That is convenient, but it also means mistakes are silent: the tree you get may not be the tree you wrote. The browser’s element inspector shows the repaired tree, which is the one that counts.',
      },
      {
        kind: 'note',
        tone: 'tip',
        text: 'Write the skeleton explicitly even though some tags are optional. The `<html>` start tag is the only place to put the page’s `lang` attribute.',
      },
    ],
    concepts: [
      {
        term: 'Doctype and rendering mode',
        text: '`<!DOCTYPE html>` has one job: it selects standards mode. Without it, browsers use quirks mode, which imitates layout bugs of very old browsers (box sizing of tables, percentage heights and more), so modern CSS behaves unexpectedly. Only whitespace and comments may come before it.',
      },
      {
        term: 'Metadata versus content',
        text: '`<head>` accepts only metadata content: `<title>`, `<meta>`, `<link>`, `<style>`, `<script>`, `<base>`, `<noscript>` and `<template>`. When the parser meets anything else there, such as an `<img>` or a `<div>`, it closes the head and starts the body.',
      },
      {
        term: 'Character encoding',
        text: 'A file is bytes; the encoding says how to turn them into characters. Declare `<meta charset="utf-8">` within the first 1024 bytes (in practice, as the first child of `<head>`), and save and serve the file as UTF-8. A mismatch produces mojibake: a curly apostrophe stored as UTF-8 but read as Windows-1252 turns into `â€™`.',
      },
      {
        term: 'The viewport',
        text: 'Without a viewport declaration, mobile browsers lay pages out in a virtual window roughly 980 CSS pixels wide and then shrink it to fit, so width-based media queries see the wrong width. `width=device-width, initial-scale=1` makes the layout width equal the device width.',
      },
      {
        term: 'The `lang` attribute',
        text: '`lang` takes a BCP 47 language tag such as `en`, `fr`, `pt-BR` or `zh-Hant`: a language, optionally followed by a hyphen and a script or region. Screen readers use it to choose a voice and pronunciation; browsers use it for hyphenation, spell checking, quotation marks and translation offers. It can be set on any element to mark a passage in another language.',
      },
      {
        term: 'Void elements',
        text: 'Some elements can never have content and have no end tag: `<meta>`, `<link>`, `<img>`, `<input>`, `<br>`, `<hr>`, `<source>`, `<wbr>` and a few more. A trailing slash on them (`<br />`) is allowed and ignored. On any other HTML element a `/>` means nothing: the element stays open.',
      },
      {
        term: 'How scripts load',
        text: 'A classic `<script src>` stops the parser until it has downloaded and run, so it cannot see elements further down. `defer` downloads in parallel and runs after parsing, in document order. `async` runs as soon as its download finishes, in whatever order that happens. `type="module"` scripts are deferred by default.',
        code: html(`<script src="/js/charts.js" defer></script>   <!-- runs 1st, after parsing -->
<script src="/js/report.js" defer></script>   <!-- runs 2nd, can use charts.js -->
<script src="/js/metrics.js" async></script>  <!-- runs whenever it arrives -->`),
      },
    ],
    examples: [
      {
        title: 'What the parser builds from a bare file',
        goal: 'See how optional tags are filled in by the parser.',
        code: html(`<!DOCTYPE html>
<meta charset="utf-8">
<title>Weekly specials</title>
<h1>This week</h1>
<p>Rye loaf and cinnamon buns.</p>`),
        steps: [
          'There is no `<html>` tag, so the parser creates the `html` element itself.',
          'The `<meta>` and `<title>` are metadata, so they go into an implied `head` element.',
          'The `<h1>` is not metadata. The parser closes the head, opens an implied `body`, and puts the heading and the paragraph there.',
          'The result is the same tree as the full skeleton, except that there is nowhere to put `lang`. That is the practical reason to write the `<html>` start tag yourself.',
        ],
      },
      {
        title: 'A paragraph that cannot hold a list',
        goal: 'Predict the tree when block content is nested in a paragraph.',
        code: html(`<p>Ingredients:
  <ul>
    <li>Flour</li>
    <li>Water</li>
  </ul>
</p>`),
        steps: [
          'A `<p>` may contain only phrasing content: text, links, `<em>`, `<img>` and similar inline elements.',
          'When the parser sees the `<ul>` start tag while a paragraph is open, it closes the paragraph first. The list becomes the paragraph’s next sibling, not its child.',
          'The final `</p>` now has no open paragraph to close. The parser treats it as `<p></p>`, so the page gets an extra, empty paragraph.',
          'Result: `<p>Ingredients:</p>`, then the `<ul>`, then an empty `<p>`. A CSS rule such as `p ul` matches nothing. Fix it by wrapping both in a `<div>`, or by ending the paragraph before the list.',
        ],
      },
      {
        title: 'Marking a passage in another language',
        goal: 'Make a screen reader switch voice for one quotation.',
        code: html(`<html lang="en-US">
  <body>
    <p>Our sourdough recipe came from a baker in Lyon, who told us:</p>
    <blockquote lang="fr">
      <p>Le levain, c’est la patience.</p>
    </blockquote>
  </body>
</html>`),
        steps: [
          'The root declares American English for the whole page.',
          '`lang="fr"` on the `<blockquote>` overrides it for that element and its descendants only.',
          'A screen reader reads the quotation with French pronunciation, then returns to English.',
          'Values are language tags (`fr`, `en-US`), never names such as `french` or forms with underscores such as `en_US`.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Using `<title>` as the page heading',
        text: 'The title is metadata: it labels the tab and appears in search results, but nothing in the page shows it. The visible main heading is an `<h1>` in the body. Most pages need both, usually with similar wording.',
      },
      {
        title: 'Self-closing a non-void element',
        text: 'Habits from JSX or XML suggest that `/>` closes any element. In HTML the slash is ignored on non-void elements, so everything after the tag ends up inside it until the parser closes it some other way.',
        wrong: fragment(
          'html',
          `<i class="icon-cart" />
<a href="/basket">Basket</a>  <!-- now inside the <i> -->`,
        ),
        right: fragment(
          'html',
          `<i class="icon-cart"></i>
<a href="/basket">Basket</a>`,
        ),
      },
      {
        title: 'Disabling zoom in the viewport tag',
        text: '`maximum-scale=1` or `user-scalable=no` prevents pinch zoom, which people with low vision depend on, and fails WCAG. Keep the viewport tag to `width=device-width, initial-scale=1` and make the layout fit instead.',
      },
      {
        title: 'Declaring UTF-8 but saving another encoding',
        text: 'The `<meta charset>` declaration must match the bytes. An editor or server that writes or labels the file as something else still produces garbled characters. Save files as UTF-8, and if the server sends a `Content-Type` header with a charset, make it say UTF-8 too; the header wins over the meta tag.',
      },
      {
        title: 'Loading a classic script in the head that needs the body',
        text: 'A plain `<script src>` in `<head>` runs before the body exists, so lookups such as `document.getElementById` return `null`. Add `defer` (or use a module script) instead of moving scripts around or wrapping code in load handlers.',
      },
    ],
    api: [
      {
        name: 'DOCTYPE',
        signature: '<!DOCTYPE html>',
        summary: 'Selects standards mode. First line of every document.',
      },
      {
        name: 'meta charset',
        signature: '<meta charset="utf-8">',
        summary: 'Declares the encoding; must be within the first 1024 bytes.',
      },
      {
        name: 'meta viewport',
        signature: '<meta name="viewport" content="width=device-width, initial-scale=1">',
        summary: 'Lays the page out at the device width on mobile browsers.',
      },
      {
        name: 'lang',
        signature: 'lang="en" | lang="pt-BR" | lang="zh-Hant"',
        summary: 'Language of an element’s content, as a BCP 47 tag; inherited by descendants.',
      },
      {
        name: 'script loading',
        signature: '<script src defer> | <script src async> | <script type="module">',
        summary:
          'Classic scripts block parsing; `defer` and modules run in order after parsing; `async` runs on arrival.',
      },
    ],
    patterns: [
      {
        title: 'A shared head for every page',
        text: 'Frameworks and static site generators keep the skeleton in one layout file (an Angular app keeps it in `index.html`). Each page then sets only its own `<title>` and description, so the encoding, viewport and language can never be forgotten on a new page.',
      },
      {
        title: 'Scripts with `defer` in the head',
        text: 'Putting deferred scripts in `<head>` lets the browser start downloading them immediately while it parses the body, and still guarantees they run in order once the DOM is complete. It has replaced the older habit of placing scripts at the end of `<body>`.',
      },
    ],
    docs: [
      doc(
        'MDN: The head element',
        'https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/head',
      ),
      doc(
        'MDN: The lang global attribute',
        'https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Global_attributes/lang',
      ),
      doc(
        'MDN: The script element',
        'https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/script',
      ),
      doc('HTML Standard: The HTML syntax', 'https://html.spec.whatwg.org/multipage/syntax.html'),
    ],
  },
  {
    skillId: 'html-semantic-elements',
    version: 1,
    versions: 'HTML Living Standard and HTML-AAM, as implemented by current browsers',
    summary:
      'Choosing elements by what content is (header, navigation, main content, article, section, aside, footer) and building a heading structure that people and assistive technology can navigate.',
    objectives: [
      'Lay out a page with `<header>`, `<nav>`, `<main>`, `<aside>` and `<footer>`, and name the landmark each one exposes.',
      'Choose between `<article>`, `<section>` and `<div>` for a piece of content.',
      'Build a heading structure whose levels follow the nesting of the content, and size headings with CSS.',
      'Apply the rules for `<main>` and know when `<header>`, `<footer>` and `<section>` are landmarks.',
      'Tell several landmarks of the same kind apart with an accessible name.',
    ],
    introduction: [
      {
        kind: 'paragraph',
        text: 'Semantic elements describe what a piece of content is, not how it looks. A browser renders `<nav>` and `<div>` the same way, but assistive technology does not treat them the same: screen readers list the landmarks and headings of a page so users can jump straight to the navigation, the main content or a particular section, much as sighted users scan a page by eye.',
      },
      {
        kind: 'code',
        caption: 'The page structure of a community library site.',
        code: html(`<body>
  <header>
    <a href="/">Riverside Library</a>
    <nav aria-label="Primary">
      <a href="/catalog">Catalog</a>
      <a href="/events">Events</a>
    </nav>
  </header>
  <main>
    <h1>Events this month</h1>
    <article>
      <h2>Story time for toddlers</h2>
      <p>Saturdays at 10 a.m. in the children’s room.</p>
    </article>
  </main>
  <aside>
    <h2>Opening hours</h2>
    <p>Monday to Saturday, 9 a.m. to 6 p.m.</p>
  </aside>
  <footer>
    <p>© Riverside Library</p>
  </footer>
</body>`),
      },
      {
        kind: 'paragraph',
        text: 'This page exposes five landmarks: a banner (`<header>`), a navigation region (`<nav>`), the main content (`<main>`), a complementary region (`<aside>`) and the content information (`<footer>`). Its headings form an outline: one `<h1>` for the page, `<h2>` for each part below it.',
      },
      {
        kind: 'note',
        tone: 'tip',
        text: 'A quick test for any element: if you removed all the CSS, would the element name still tell a reader what the content is? If yes, it is a good semantic choice. If the element exists only to hold a layout, it should be a `<div>`.',
      },
    ],
    concepts: [
      {
        term: 'Landmarks',
        text: '`<main>` maps to the `main` landmark and `<nav>` to `navigation`. A `<header>` or `<footer>` is the page `banner` or `contentinfo` landmark only when it is not inside `<article>`, `<aside>`, `<main>`, `<nav>` or `<section>`; inside those it simply introduces or closes that part. An `<aside>` at page level is `complementary`.',
      },
      {
        term: '`<article>`',
        text: 'Self-contained content that would still make sense on its own, for example in a feed or a search result: a blog post, a comment, a product card, an event listing. Articles can nest: comments inside a post are articles too.',
      },
      {
        term: '`<section>`',
        text: 'A thematic part of a larger whole, normally introduced by a heading: the chapters of a page, or the groups of a settings screen. It is not a generic wrapper. A `<section>` becomes a `region` landmark only when it has an accessible name, for example from `aria-labelledby` pointing at its heading.',
      },
      {
        term: '`<div>`',
        text: 'No meaning at all, and that is its purpose: a container for styling or scripting when no semantic element fits. Using a `<div>` for a layout wrapper is correct, not a failure.',
      },
      {
        term: 'Heading levels',
        text: '`<h1>` to `<h6>` define the structure on their own. The old idea that each `<section>` restarts the levels (the outline algorithm) was never implemented by browsers and has been removed from the standard. Each level of nesting is one heading level deeper, without skipping levels on the way down.',
      },
      {
        term: 'Rules for `<main>`',
        text: 'A document may have only one `<main>` that is not `hidden`. Its ancestors may only be `html`, `body`, `div`, a `form` without an accessible name, or an autonomous custom element such as an Angular component host; it never goes inside `<article>`, `<aside>`, `<header>`, `<footer>` or `<nav>`.',
      },
      {
        term: '`<address>`',
        text: 'Contact information for the author or owner of the nearest `<article>`, or of the whole page when it is outside any article. A street address that is just part of the text (a venue, a shipping address) is ordinary content in a `<p>`.',
      },
    ],
    examples: [
      {
        title: 'Article, section or div?',
        goal: 'Pick the right element for each part of an event listing page.',
        code: html(`<main>
  <h1>Events</h1>
  <section aria-labelledby="this-week">
    <h2 id="this-week">This week</h2>
    <div class="card-grid">
      <article class="card">
        <h3>Chess club</h3>
        <p>Tuesday, 6 p.m.</p>
      </article>
      <article class="card">
        <h3>Poetry reading</h3>
        <p>Thursday, 7 p.m.</p>
      </article>
    </div>
  </section>
</main>`),
        steps: [
          'Each event could be shared or shown alone, so each card is an `<article>`.',
          '"This week" is a themed part of the page with its own heading, so it is a `<section>`. The `aria-labelledby` gives it a name, which also makes it a `region` landmark.',
          'The grid wrapper exists only for CSS layout, so it is a `<div>`.',
          'Headings follow the nesting: page `<h1>`, section `<h2>`, card `<h3>`.',
        ],
      },
      {
        title: 'Fixing a heading structure',
        goal: 'Repair headings that were chosen by size.',
        code: html(`<!-- Before: levels picked for their default font size -->
<h1>Volunteer with us</h1>
<h4>Shelving books</h4>
<div class="big-bold">Reading buddies</div>

<!-- After: levels follow the structure, CSS sets the size -->
<h1>Volunteer with us</h1>
<h2 class="subtle-heading">Shelving books</h2>
<h2 class="subtle-heading">Reading buddies</h2>`),
        steps: [
          'Both roles are parts of the page under the `<h1>`, so both are `<h2>`.',
          'The `<h4>` skipped two levels: a screen-reader user navigating by heading would wonder what was missed.',
          'The styled `<div>` was not a heading at all, so it never appeared in the headings list.',
          'The visual size comes from a class, which leaves the structure free to be correct.',
        ],
      },
      {
        title: 'Two navigation landmarks on one page',
        goal: 'Make two `<nav>` elements distinguishable in a screen reader’s landmark list.',
        code: html(`<nav aria-label="Primary">
  <a href="/catalog">Catalog</a>
  <a href="/events">Events</a>
</nav>

<main>
  <h1>Search results</h1>
  <!-- results -->
  <nav aria-label="Pagination">
    <a href="?page=1">1</a>
    <a href="?page=2" aria-current="page">2</a>
  </nav>
</main>`),
        steps: [
          'Several landmarks of the same type are allowed; the problem is only telling them apart.',
          'Each `<nav>` gets a short `aria-label`. Users hear "Primary navigation" and "Pagination navigation".',
          'Do not repeat the role in the label ("Primary navigation navigation").',
          'Only major groups of links deserve a `<nav>`. A few links in a footer or inside a paragraph do not need one.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Using `<section>` as a generic wrapper',
        text: 'Wrapping every block in `<section>` adds structure that is not there. If the part has no heading and no theme of its own, and is only there for layout, use a `<div>`.',
      },
      {
        title: 'Choosing a heading level for its size',
        text: 'Heading levels are structure; size is presentation. Pick the level that matches the nesting and style it with CSS. Dropping from `<h2>` to `<h5>` because it looks right breaks heading navigation.',
      },
      {
        title: 'Styling a `<div>` or `<p>` to look like a heading',
        text: 'Assistive technology knows only `<h1>`–`<h6>` (or `role="heading"` with `aria-level`) as headings. A big, bold `<div>` is invisible in the headings list, so users cannot jump to its section.',
      },
      {
        title: 'More than one visible `<main>`, or `<main>` in the wrong place',
        text: 'Only one `<main>` may be visible; single-page apps that keep several views in the DOM must add `hidden` to the inactive ones. Putting `<main>` inside an `<article>` or `<header>` is invalid because main content cannot be part of a smaller piece.',
      },
      {
        title: 'Wrapping every address in `<address>`',
        text: '`<address>` is specifically the contact information of the page or article owner. The address of an event venue or a customer belongs in normal text.',
        right: fragment(
          'html',
          `<p>Meet at 12 Mill Lane.</p>
<footer>
  <address>Questions? <a href="mailto:events@example.org">Email the events team</a>.</address>
</footer>`,
        ),
      },
    ],
    api: [
      {
        name: 'header',
        summary:
          'Introductory content. The `banner` landmark when scoped to the page, not to a section.',
      },
      { name: 'nav', summary: 'A major group of navigation links; the `navigation` landmark.' },
      {
        name: 'main',
        summary: 'The content unique to the page; the `main` landmark. One visible per document.',
      },
      {
        name: 'article',
        summary: 'A self-contained composition: post, comment, card, listing.',
      },
      {
        name: 'section',
        summary:
          'A thematic part with a heading; a `region` landmark only when it has an accessible name.',
      },
      {
        name: 'aside',
        summary:
          'Content related to, but separate from, what surrounds it; `complementary` at page level.',
      },
      {
        name: 'footer',
        summary:
          'Information about its section or page; the `contentinfo` landmark when scoped to the page.',
      },
      {
        name: 'aria-label / aria-labelledby',
        signature: 'aria-label="Pagination" | aria-labelledby="heading-id"',
        summary: 'Gives a landmark an accessible name so several of one kind can be told apart.',
      },
    ],
    patterns: [
      {
        title: 'Landmarks in an application shell',
        text: 'Component frameworks render the page shell once: a header with the primary navigation, a `<main>` that hosts the routed view, and a footer. Each routed page then starts with its own `<h1>` inside `<main>`, so every screen has a predictable landmark and heading structure.',
      },
      {
        title: 'Card components as articles',
        text: 'A reusable card that shows one complete item (a product, a post, a person) renders an `<article>` with a heading. Because the heading level depends on where the card is used, many design systems let the parent choose the level through an input or property.',
      },
    ],
    docs: [
      doc(
        'MDN: The main element',
        'https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/main',
      ),
      doc(
        'MDN: The section element',
        'https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/section',
      ),
      doc(
        'MDN: Heading elements',
        'https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/Heading_Elements',
      ),
      doc('HTML Standard: Sections', 'https://html.spec.whatwg.org/multipage/sections.html'),
    ],
  },
  {
    skillId: 'html-tables',
    version: 1,
    versions: 'HTML Living Standard and HTML-AAM, as implemented by current browsers',
    summary:
      'Data tables built from captions, row groups, header cells with a scope and spanning cells, so that every value can be read together with the headers that explain it.',
    objectives: [
      'Decide when content is tabular data and when it only needs a CSS layout.',
      'Build a table with `<caption>`, `<thead>`, `<tbody>`, `<tfoot>`, `<tr>`, `<th>` and `<td>`.',
      'Mark column and row headers with `scope`, and connect cells to headers with `headers` when `scope` is not enough.',
      'Work out which column a cell lands in when other cells use `rowspan` or `colspan`.',
      'Predict how the parser repairs table markup: implied `<tbody>` and content moved out of the table.',
    ],
    introduction: [
      {
        kind: 'paragraph',
        text: 'A table says that its content is a grid of related values: every cell belongs to a row and a column, and the headers of that row and column explain what the value means. Sighted users get this by glancing up and to the left. Screen-reader users get it from the markup: when they move from cell to cell, the reader announces the relevant headers with the value, but only if the headers are real header cells.',
      },
      {
        kind: 'code',
        caption: 'Fees for the workshops of a community art center.',
        code: html(`<table>
  <caption>Workshop fees, spring term</caption>
  <thead>
    <tr>
      <th scope="col">Workshop</th>
      <th scope="col">Sessions</th>
      <th scope="col">Fee</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <th scope="row">Pottery</th>
      <td>6</td>
      <td>$90</td>
    </tr>
    <tr>
      <th scope="row">Watercolor</th>
      <td>4</td>
      <td>$60</td>
    </tr>
  </tbody>
  <tfoot>
    <tr>
      <th scope="row">Total</th>
      <td>10</td>
      <td>$150</td>
    </tr>
  </tfoot>
</table>`),
      },
      {
        kind: 'list',
        items: [
          '`<caption>` is the table’s title and, unlike a heading above the table, it is tied to the table: it becomes the table’s accessible name. It must be the first child of `<table>`.',
          '`<thead>`, `<tbody>` and `<tfoot>` group rows into a header, a body and a footer (totals, summaries).',
          '`<tr>` is one row; inside it, `<th>` is a header cell and `<td>` a data cell.',
          '`scope="col"` says a header describes the cells below it; `scope="row"` says it describes the cells to its right (in a left-to-right table).',
        ],
      },
      {
        kind: 'paragraph',
        text: 'With this markup, moving to the cell `$60` can be announced as "Watercolor, Fee, $60". With bold `<td>` cells instead of `<th>`, a screen reader only has "$60".',
      },
      {
        kind: 'note',
        tone: 'warning',
        text: 'Tables are not a layout tool. Columns of a page, a form or a menu are built with CSS grid or flexbox. A layout table is announced as data with rows and columns that mean nothing.',
      },
    ],
    concepts: [
      {
        term: 'Tabular data',
        text: 'Use a table when reading across a row and down a column both make sense: schedules, price lists, comparisons, statistics. If the content only needs to line up visually, it is not a table.',
      },
      {
        term: 'Header cells and `scope`',
        text: 'A `<th>` is a header cell. Browsers guess what a header applies to in simple tables, but `scope` makes it explicit: `col` for a column header, `row` for a row header. `scope` belongs on `<th>` only; on a `<td>` it has no meaning.',
      },
      {
        term: 'Row groups',
        text: '`<thead>`, `<tbody>` and `<tfoot>` give the table a structure that CSS, scripts and printing can use (long tables can repeat the header on each printed page). A table may have several `<tbody>` elements, one per group of rows.',
      },
      {
        term: 'Spanning cells and slots',
        text: 'A table is a grid of slots. `colspan="n"` makes a cell fill n slots in its row; `rowspan="n"` makes it fill the same column in the next rows too. Later cells take the next free slot, so a cell spanning rows pushes the cells of the following rows one column to the right. The parser never stretches or invents cells to fill a short row.',
      },
      {
        term: 'The `headers` attribute',
        text: 'For tables with two levels of headers, `scope` cannot express every relationship. Give each header cell an `id` and list the ids on a data cell with `headers="id1 id2"`: that cell is then announced with exactly those headers.',
      },
      {
        term: 'The table content model and the parser',
        text: 'Only certain elements are allowed directly inside a table. The parser wraps a `<tr>` written directly in `<table>` in an implied `<tbody>`, and moves anything that is not table content (text, a `<div>`, a `<p>` between rows) out of the table, to just before it. This is called foster parenting.',
      },
    ],
    examples: [
      {
        title: 'Counting slots with spanning cells',
        goal: 'Work out the column of every cell in a rota with a `rowspan` and a `colspan`.',
        code: html(`<table>
  <caption>Front desk rota</caption>
  <tr>
    <th scope="col">Shift</th>
    <th scope="col">Desk A</th>
    <th scope="col">Desk B</th>
  </tr>
  <tr>
    <th scope="row">Early</th>
    <td colspan="2">Closed for staff training</td>
  </tr>
  <tr>
    <th scope="row" rowspan="2">Late</th>
    <td>Amara</td>
    <td>Bruno</td>
  </tr>
  <tr>
    <td>Chen</td>
    <td>Dalia</td>
  </tr>
</table>`),
        steps: [
          'The table has three columns, set by the first row.',
          'In the "Early" row, the `colspan="2"` cell fills columns 2 and 3, so the row is complete with two cells.',
          'The "Late" header has `rowspan="2"`, so it also occupies column 1 of the last row.',
          'The last row is written with two cells, and they take the free slots: Chen lands in column 2 (Desk A) and Dalia in column 3 (Desk B), under the "Late" row header.',
          'Had the last row been written with three cells, the third would create a fourth column that no header describes. Count slots, not tags.',
        ],
      },
      {
        title: 'Two levels of column headers',
        goal: 'Connect each value to a group header, a sub-header and a row header with `headers`.',
        code: html(`<table>
  <caption>Average temperatures at two weather stations, °C</caption>
  <tr>
    <td></td>
    <th id="cold" colspan="2">Cold season</th>
    <th id="warm" colspan="2">Warm season</th>
  </tr>
  <tr>
    <td></td>
    <th id="cold-lo">Low</th>
    <th id="cold-hi">High</th>
    <th id="warm-lo">Low</th>
    <th id="warm-hi">High</th>
  </tr>
  <tr>
    <th id="ridge">Ridge station</th>
    <td headers="ridge cold cold-lo">-6</td>
    <td headers="ridge cold cold-hi">1</td>
    <td headers="ridge warm warm-lo">9</td>
    <td headers="ridge warm warm-hi">19</td>
  </tr>
</table>`),
        steps: [
          '"Low" and "High" appear twice, so a column header alone would be ambiguous: the season matters too.',
          'Every header cell gets an `id`.',
          'Each data cell lists all its headers, separated by spaces: station, season and sub-header.',
          'Moving to `9`, a screen reader can announce "Ridge station, Warm season, Low, 9".',
          'Before reaching for `headers`, ask whether two simpler tables (one per season) would be clearer. They often are.',
        ],
      },
      {
        title: 'A sortable column header',
        goal: 'Let keyboard users sort a table and hear the current sort order.',
        code: html(`<table>
  <caption>Library loans</caption>
  <thead>
    <tr>
      <th scope="col">Title</th>
      <th scope="col" aria-sort="descending">
        <button type="button">Due date</button>
      </th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td>The Long Winter</td>
      <td>2026-12-14</td>
    </tr>
  </tbody>
</table>`),
        steps: [
          'The cell stays a `<th>`, so it still labels its column.',
          'The `<button>` inside it is what users click or activate with Enter or Space; a click handler on the cell itself would not be reachable by keyboard.',
          '`aria-sort` on the header that currently sorts the table exposes the order (`ascending` or `descending`). Script moves it to another header when the sort changes.',
          'Put `aria-sort` on one header at a time; the other headers simply leave it out.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Using bold data cells as headers',
        text: 'Styling the first row of `<td>` cells bold looks like a header row but gives assistive technology nothing to announce. Use `<th>` with `scope`, and style the `<th>` cells with CSS if the default look does not fit.',
      },
      {
        title: 'A heading instead of a caption',
        text: 'A heading right above a table is nearby text, not the table’s name. Put the title in a `<caption>` as the first child of the table (CSS `caption-side: bottom` can still show it below), or point `aria-labelledby` on the `<table>` at the heading.',
      },
      {
        title: 'Notes and wrappers between rows',
        text: 'A note, a `<div>` or loose text placed between `<table>` and its rows is moved out by the parser and appears above the whole table. Put explanations in the `<caption>`, in a cell, or outside the table.',
        wrong: fragment(
          'html',
          `<table>
  <p>All prices in US dollars</p>
  <tr><td>Pottery</td><td>$90</td></tr>
</table>`,
        ),
        right: fragment(
          'html',
          `<table>
  <caption>Workshop fees <small>(US dollars)</small></caption>
  <tr><td>Pottery</td><td>$90</td></tr>
</table>`,
        ),
      },
      {
        title: 'Selecting rows with `table > tr`',
        text: 'Rows written straight into a `<table>` end up inside an implied `<tbody>` in the DOM, so the child combinator from `table` matches nothing. Write the `<tbody>` yourself and select `tbody > tr`, or just `tr`.',
      },
      {
        title: 'Keeping a layout table as it is',
        text: 'Old pages that position a sidebar with a table expose a meaningless grid. The fix is a CSS layout. Until that happens, `role="presentation"` on the `<table>` tells assistive technology to ignore its table structure; adding a caption or header cells would make it worse.',
      },
    ],
    api: [
      { name: 'table', summary: 'The table itself; contains the caption, column groups and rows.' },
      {
        name: 'caption',
        summary: 'The table’s title and accessible name; first child of `<table>`.',
      },
      {
        name: 'thead / tbody / tfoot',
        summary: 'Row groups for header rows, body rows and summary rows.',
      },
      { name: 'tr', summary: 'One row of cells.' },
      {
        name: 'th',
        signature: '<th scope="col"> | <th scope="row">',
        summary: 'A header cell; `scope` says whether it describes a column or a row.',
      },
      { name: 'td', summary: 'A data cell.' },
      {
        name: 'colspan / rowspan',
        signature: '<td colspan="2"> | <th rowspan="3">',
        summary: 'Make a cell fill several slots across or down.',
      },
      {
        name: 'headers',
        signature: '<td headers="id1 id2">',
        summary: 'Lists the ids of a cell’s header cells, for complex tables.',
      },
      {
        name: 'aria-sort',
        signature: 'aria-sort="ascending" | "descending"',
        summary: 'On the header that currently sorts the table.',
      },
    ],
    patterns: [
      {
        title: 'Responsive data tables',
        text: 'Wide tables on small screens are usually wrapped in a container with `overflow-x: auto`, so the table scrolls sideways without breaking the page. Giving that container a `tabindex="0"` and a label lets keyboard users scroll it too. Turning rows into cards with CSS is possible, but changing `display` on table elements can remove their table semantics in some browsers.',
      },
      {
        title: 'Tables rendered from data',
        text: 'Components that render tables from arrays loop over columns to produce the `<th scope="col">` cells and over rows to produce `<tr>` elements, with the identifying field rendered as `<th scope="row">`. Keeping that one rule in the shared component gives every table in the app correct headers.',
      },
    ],
    docs: [
      doc(
        'MDN: The table element',
        'https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/table',
      ),
      doc('HTML Standard: Tabular data', 'https://html.spec.whatwg.org/multipage/tables.html'),
      doc('W3C WAI: Tables tutorial', 'https://www.w3.org/WAI/tutorials/tables/'),
    ],
  },
  {
    skillId: 'html-forms',
    version: 1,
    versions: 'HTML Living Standard, as implemented by current browsers',
    summary:
      'Native form controls, the `name` and value pairs a form submits, built-in validation attributes, and how buttons decide whether a form is sent.',
    objectives: [
      'Choose input types that give the right keyboard, widget and validation.',
      'Predict exactly what a form submits: which controls take part and which value each sends.',
      'Use `required`, `pattern`, `min`, `max`, `step`, `minlength` and `maxlength`, and know when they are checked.',
      'Give every `<button>` the right `type`, and use several submit buttons, `formnovalidate` and the `form` attribute.',
      'Help browsers fill fields with `autocomplete` tokens.',
    ],
    introduction: [
      {
        kind: 'paragraph',
        text: 'A `<form>` collects the values of its controls and sends them to the URL in `action`, with the HTTP method in `method` (`get` puts the data in the query string, `post` in the request body). The data is a list of name and value pairs: each control contributes its `name` and its current value. A control without a `name` contributes nothing, however carefully the user filled it in.',
      },
      {
        kind: 'code',
        caption: 'A booking form for a bicycle repair shop.',
        code: html(`<form action="/repairs" method="get">
  <label>Email <input type="email" name="contact" autocomplete="email" required></label>

  <label>Bike
    <select name="bike">
      <option value="road">Road bike</option>
      <option value="cargo">Cargo bike</option>
    </select>
  </label>

  <fieldset>
    <legend>Service</legend>
    <label><input type="radio" name="service" value="basic" checked> Basic tune-up</label>
    <label><input type="radio" name="service" value="full"> Full overhaul</label>
  </fieldset>

  <label><input type="checkbox" name="pickup" value="yes"> Collect the bike from my home</label>

  <label>Notes <textarea name="notes" maxlength="300"></textarea></label>

  <button>Book repair</button>
</form>`),
      },
      {
        kind: 'paragraph',
        text: 'Suppose the user enters `sam@example.com`, picks "Cargo bike" and "Full overhaul", leaves the checkbox unchecked and writes no notes. The browser navigates to `/repairs?contact=sam%40example.com&bike=cargo&service=full&notes=`.',
      },
      {
        kind: 'list',
        items: [
          'The select sends the `value` of the chosen option (`cargo`), not its text.',
          'The two radio buttons share `name="service"`, which makes them one group: only the checked one is sent.',
          'The unchecked checkbox is missing completely. The server must read "no key" as "not checked".',
          'The empty textarea is still sent, with an empty value.',
          'The `<button>` has no `type`, so inside a form it is a submit button.',
        ],
      },
      {
        kind: 'note',
        tone: 'tip',
        text: 'Browser validation is a convenience for users, not a security measure. Anyone can send any request to your server, so the server validates everything again.',
      },
    ],
    concepts: [
      {
        term: 'Input types',
        text: '`type` changes the widget, the mobile keyboard and the validation: `email` and `url` check the format, `number` accepts only numbers, `date` shows a date picker, `tel` shows a phone keypad but accepts any text (phone numbers contain `+`, spaces and parentheses), `checkbox` is an independent on/off choice and `radio` one choice out of a group. Unknown types silently fall back to `text`.',
      },
      {
        term: 'Successful controls',
        text: 'A control is submitted only if it has a `name`, is not disabled, and, for checkboxes and radio buttons, is checked. A checked checkbox without a `value` sends `on`. `readonly` fields are submitted (the user just cannot change them), `disabled` ones are not.',
      },
      {
        term: 'Buttons',
        text: 'A `<button>` defaults to `type="submit"`. `type="button"` does nothing on its own (for script actions such as showing a password), and `type="reset"` restores every control to its initial value from the markup, which is not the same as emptying it. Only the button that submitted the form sends its own `name` and `value`, so several submit buttons can mean several actions.',
      },
      {
        term: 'Constraint validation',
        text: 'On submit, the browser checks `required`, `minlength`/`maxlength`, `min`/`max`/`step`, `pattern` and the type’s format. If a control fails, submission stops, the first invalid control gets focus and a message. The user can still type an out-of-range number: the value stays, but the field is invalid. `novalidate` on the form, or `formnovalidate` on the clicked submit button, skips the checks.',
      },
      {
        term: '`pattern` and `step`',
        text: '`pattern` is a regular expression that must match the whole value, as if wrapped in `^(?:` and `)$`. It applies to text-like inputs, not to `<textarea>`. Numeric inputs check `step`, which defaults to `1` counted from `min`: a decimal value is a step mismatch unless you set a step such as `0.1` or `any`.',
      },
      {
        term: '`<select>` and `<textarea>`',
        text: 'An option submits its `value` attribute, or its text when it has none. A textarea is not a void element: its initial value is the text between its tags, so it never takes a `value` attribute. It supports `required`, `minlength` and `maxlength`, but not `pattern`.',
      },
    ],
    examples: [
      {
        title: 'Two submit buttons, one action each',
        goal: 'Let one form save a draft without validation or send a message with it.',
        code: html(`<form action="/messages" method="post">
  <label>Subject <input name="subject" required></label>
  <label>Message <textarea name="body" required minlength="20"></textarea></label>

  <button type="button" id="preview">Preview</button>
  <button name="intent" value="draft" formnovalidate>Keep as draft</button>
  <button name="intent" value="send">Send</button>
</form>`),
        steps: [
          '"Preview" has `type="button"`, so a script can handle it without submitting the form.',
          'Both other buttons are submit buttons. The server receives `intent=draft` or `intent=send`, never both.',
          '`formnovalidate` lets an unfinished draft through: the empty subject and short message do not block it.',
          '"Send" runs all checks: both fields are required, and the message needs at least 20 characters.',
        ],
      },
      {
        title: 'Reading validation attributes',
        goal: 'Predict which values pass the checks.',
        code: html(`<label>Locker code
  <input name="locker" pattern="[A-Z]{2}[0-9]{3}" required>
</label>
<label>Parcel weight (kg)
  <input type="number" name="weight" min="0.5" max="30" step="0.5">
</label>`),
        steps: [
          '`KL204` matches the pattern. `KL2048` does not: the pattern must match the entire value, and `[0-9]{3}` allows exactly three digits.',
          '`kl204` also fails, because the character class only allows capital letters.',
          'For the weight, valid values are 0.5, 1, 1.5 and so on: steps of 0.5 counted from `min`. `2.25` fails with a step mismatch.',
          'Typing `45` is possible. The value stays in the field, but it is invalid (above `max`) and blocks submission.',
          'An empty weight is valid, because the field is not `required`.',
        ],
      },
      {
        title: 'A button outside its form',
        goal: 'Submit a form from a sticky footer that is not inside the `<form>` element.',
        code: html(`<form id="address-form" action="/account/address" method="post">
  <label>Street <input name="street" autocomplete="address-line1"></label>
  <label>Postal code <input name="postal" autocomplete="postal-code"></label>
</form>

<footer class="sticky-actions">
  <button form="address-form">Save address</button>
</footer>`),
        steps: [
          'The `form` attribute associates the button with the form whose `id` it names, wherever the button is in the document.',
          'It works for inputs, selects and textareas too, so a control in a table row can belong to a form outside the table.',
          '`autocomplete` tokens such as `address-line1` and `postal-code` tell the browser which saved data fits each field.',
          'Pressing Enter in a text field also submits a form (implicit submission) when it has a submit button, or when it has only one text field.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Forgetting `name`',
        text: 'An `id` is for labels, CSS and scripts; the submitted data only uses `name`. A field with an `id` but no `name` is silently left out of the request.',
      },
      {
        title: 'A button that submits by accident',
        text: 'Any `<button>` inside a form without a `type` submits it, so a "Show password" or "Add another" button reloads the page after its click handler runs. Give every non-submitting button `type="button"`.',
        wrong: fragment('html', `<button class="toggle-visibility">Show</button>`),
        right: fragment('html', `<button type="button" class="toggle-visibility">Show</button>`),
      },
      {
        title: 'Expecting an unchecked checkbox to send "off"',
        text: 'Unchecked checkboxes send nothing at all. Treat a missing key as false on the server, or add a hidden input with the same name before the checkbox if your framework needs a value either way.',
      },
      {
        title: 'Disabling a field whose value you need',
        text: 'A `disabled` field is not submitted, so the server never sees it. If the user should see a value but not edit it, and the server still needs it, use `readonly`.',
      },
      {
        title: '`type="number"` for things that are not quantities',
        text: 'Postal codes, card numbers and phone numbers are strings of digits: a number input drops leading zeros, rejects spaces and dashes, and shows spinner arrows. Use `type="text"` with `inputmode="numeric"` (and a `pattern` if needed), or `type="tel"` for phone numbers.',
      },
      {
        title: 'Using `autocomplete="off"` on password fields',
        text: 'Browsers mostly ignore `off` for logins, and it does not say what the field is. Use `current-password` on a login form and `new-password` on sign-up and change-password forms, so password managers fill the old password or suggest a strong new one.',
      },
    ],
    api: [
      {
        name: 'form',
        signature: '<form action="/path" method="get|post" novalidate>',
        summary: 'Collects its controls’ name and value pairs and sends them to `action`.',
      },
      {
        name: 'input type',
        signature:
          'text | email | url | tel | number | date | checkbox | radio | password | search',
        summary: 'Selects the widget, keyboard and built-in format checks.',
      },
      {
        name: 'name / value',
        summary: 'The key and the value sent for a control; a control without `name` is not sent.',
      },
      {
        name: 'Validation attributes',
        signature: 'required minlength maxlength min max step pattern',
        summary: 'Checked on submit; an invalid control blocks submission.',
      },
      {
        name: 'button type',
        signature: 'submit (default) | button | reset',
        summary: 'Submits the form, does nothing by itself, or restores initial values.',
      },
      {
        name: 'formnovalidate / form',
        signature: '<button formnovalidate> | <button form="form-id">',
        summary: 'Skip validation for one submit button; associate a control with a form by id.',
      },
      {
        name: 'autocomplete',
        signature: 'email | name | street-address | postal-code | current-password | new-password',
        summary: 'Tells the browser which saved data belongs in the field.',
      },
    ],
    patterns: [
      {
        title: 'Native validation first, custom messages second',
        text: 'Many apps keep the constraint attributes in the markup and add `novalidate` to the form only to replace the browser’s message bubbles with their own messages. The script then reads each control’s `validity` object, which reports the same rules the attributes describe.',
      },
      {
        title: 'Forms that work without script',
        text: 'A form with a real `action`, names on every control and submit buttons works even when JavaScript fails to load. Frameworks then enhance it by intercepting the submit event and sending the same data with `fetch`.',
      },
    ],
    docs: [
      doc(
        'MDN: The input element',
        'https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/input',
      ),
      doc(
        'MDN: The button element',
        'https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/button',
      ),
      doc(
        'MDN: Client-side form validation',
        'https://developer.mozilla.org/en-US/docs/Learn_web_development/Extensions/Forms/Form_validation',
      ),
      doc('HTML Standard: Forms', 'https://html.spec.whatwg.org/multipage/forms.html'),
    ],
  },
  {
    skillId: 'html-labels',
    version: 1,
    versions: 'HTML Living Standard, WAI-ARIA 1.2 and accname, as implemented by current browsers',
    summary:
      'Giving every form control an accessible name with `<label>`, grouping related controls with `<fieldset>` and `<legend>`, and connecting hints and error messages so they are announced with the field.',
    objectives: [
      'Label controls explicitly with `for` and `id`, or implicitly by wrapping them.',
      'Group radio buttons and related fields with `<fieldset>` and `<legend>`.',
      'Connect hints and error messages with `aria-describedby`, and expose errors with `aria-invalid`.',
      'Tell which source wins when a control has several possible names.',
      'Avoid the usual breakages: `for` pointing at a `name`, duplicate ids, and placeholders used as labels.',
    ],
    introduction: [
      {
        kind: 'paragraph',
        text: 'Every form control needs a name that assistive technology can announce: "Email, edit text", "Remember this device, checkbox, not checked". That name is the control’s accessible name, and for form fields it normally comes from a `<label>`. A label also helps everyone else: clicking it focuses the field, or toggles a checkbox, so the text becomes part of the click target.',
      },
      {
        kind: 'code',
        caption: 'The two ways to connect a label to a control.',
        code: html(`<!-- Explicit: for matches the control's id -->
<label for="pet-name">Pet’s name</label>
<input id="pet-name" name="petName" autocomplete="off">

<!-- Implicit: the label wraps the control -->
<label>
  <input type="checkbox" name="vaccinated">
  Vaccinations are up to date
</label>`),
      },
      {
        kind: 'paragraph',
        text: 'Explicit labels can be anywhere in the document, which suits layouts where the label and the field sit in different containers. Implicit labels need no id at all, which suits reusable components. Both produce the same accessible name and the same click behavior.',
      },
      {
        kind: 'note',
        tone: 'warning',
        text: '`for` refers to an `id`, never to a `name`. The match is exact and case-sensitive, and ids must be unique in the whole document, including every copy of a component rendered on the page.',
      },
    ],
    concepts: [
      {
        term: 'Accessible name',
        text: 'The text a screen reader announces for a control, and the words a voice-control user says to activate it. For form fields it comes from, in order of priority: `aria-labelledby`, then `aria-label`, then the associated `<label>`, and only as a last resort from `title` or `placeholder`. The `name` attribute never contributes: it is the key used in form submission.',
      },
      {
        term: 'Labelable elements',
        text: 'A label can be associated with `<input>` (except `type="hidden"`), `<select>`, `<textarea>`, `<button>`, `<meter>`, `<output>`, `<progress>` and form-associated custom elements. A `<div>` made focusable with `tabindex` is not labelable.',
      },
      {
        term: 'Implicit labels label one control',
        text: 'A label without `for` labels its first labelable descendant only. Two inputs inside one label leave the second without a name, so each control gets its own label.',
      },
      {
        term: '`<fieldset>` and `<legend>`',
        text: 'A fieldset groups controls that answer one question, and its legend names the group. Screen readers announce the legend when focus enters the group, so "Contact method, group, Email, radio button, 1 of 3" makes sense. The legend must be the first child of the fieldset. `<fieldset disabled>` disables every control inside it, except those inside its legend.',
      },
      {
        term: 'Descriptions',
        text: '`aria-describedby` takes one or more ids and adds that text as the control’s description, announced after its name and role. It is the place for format hints and error messages; the label stays short.',
      },
      {
        term: 'Invalid state',
        text: '`aria-invalid="true"` tells assistive technology that the current value failed validation. Set it after validation, not on page load, and remove it once the value is fixed. `aria-errormessage` points at the error text but only counts while `aria-invalid` is true, so many teams simply include the error in `aria-describedby`.',
      },
    ],
    examples: [
      {
        title: 'A radio group with a legend',
        goal: 'Ask one question with three exclusive answers.',
        code: html(`<fieldset>
  <legend>How should we contact you?</legend>
  <label><input type="radio" name="contact-by" value="email" checked> Email</label>
  <label><input type="radio" name="contact-by" value="sms"> Text message</label>
  <label><input type="radio" name="contact-by" value="phone"> Phone call</label>
</fieldset>`),
        steps: [
          'Each radio button has its own label, which names the option and makes its text clickable.',
          'The shared question is the legend, not a label: a single label can name only one control.',
          'The legend is the first child of the fieldset, so it becomes the group’s name.',
          'The same pattern fits a set of related checkboxes, or the street, city and postal code fields of one address.',
        ],
      },
      {
        title: 'A hint and an error on one field',
        goal: 'Announce the format hint and, after a failed check, the error with the field.',
        code: html(`<label for="adopter-phone">Phone number</label>
<p id="adopter-phone-hint">Include the area code.</p>
<input id="adopter-phone" name="phone" type="tel"
       aria-describedby="adopter-phone-hint adopter-phone-error"
       aria-invalid="true">
<p id="adopter-phone-error">This number is too short.</p>`),
        steps: [
          'The label gives the name: "Phone number".',
          '`aria-describedby` lists two ids; their texts are read in that order as the description, after the name and role.',
          'The hint is visible before the user types, unlike a placeholder, and stays visible while they type.',
          '`aria-invalid="true"` is added by your validation code only once the value has failed, and removed again when it passes. Before that, the error paragraph is not rendered (or is empty), so the description is just the hint.',
        ],
      },
      {
        title: 'Which name wins?',
        goal: 'Combine a section heading and a label into one name with `aria-labelledby`.',
        code: html(`<h3 id="vet-heading">Your vet</h3>
<label id="vet-phone-label" for="vet-phone">Phone</label>
<input id="vet-phone" name="vetPhone" type="tel"
       aria-labelledby="vet-heading vet-phone-label">`),
        steps: [
          'Without `aria-labelledby`, the name would be "Phone", which is ambiguous on a form that asks for two phone numbers.',
          '`aria-labelledby` takes precedence over `aria-label` and over the native label, and joins the referenced texts in the order of the ids: "Your vet Phone".',
          'The `<label>` still works for clicking, and its text is part of the name because its id is listed.',
          'Listing only the heading id would replace the label text entirely, so always check what the final name reads like.',
        ],
      },
    ],
    mistakes: [
      {
        title: '`for` pointing at a `name`',
        text: 'A label whose `for` matches only the control’s `name` labels nothing: clicking does nothing and the field has no accessible name. Give the control an `id` with the same value, or wrap it in the label.',
        wrong: fragment(
          'html',
          `<label for="breed">Breed</label>
<input name="breed">`,
        ),
        right: fragment(
          'html',
          `<label for="breed">Breed</label>
<input id="breed" name="breed">`,
        ),
      },
      {
        title: 'Duplicate ids in repeated components',
        text: 'A component that hard-codes `id="city"` breaks the second time it is rendered: both labels point at the first input. Generate a unique id per instance, or use implicit labels that need no id.',
      },
      {
        title: 'A placeholder instead of a label',
        text: 'Placeholder text disappears as soon as the user types, is often low in contrast, and is not reliably used as a name. Keep a visible label, and put example values or hints in a described paragraph.',
      },
      {
        title: 'An `aria-label` that differs from the visible text',
        text: '`aria-label` overrides the visible label, so a field labeled "Search" on screen but `aria-label="Find products"` in code has two names. Voice-control users say what they see, and it does not work. If the visible text is right, rely on the label; if you need extra context, start the accessible name with the visible words.',
      },
      {
        title: 'Errors that are only visible',
        text: 'A red message under a field that is not referenced from it is never announced when the field gets focus. Connect it with `aria-describedby` and set `aria-invalid`; a red border alone carries no information for screen-reader users or for people who cannot tell the color apart.',
      },
    ],
    api: [
      {
        name: 'label',
        signature: '<label for="id"> | <label>text <input></label>',
        summary: 'Names a control and makes its text a click target.',
      },
      {
        name: 'fieldset / legend',
        signature: '<fieldset><legend>Question</legend>…</fieldset>',
        summary: 'Groups related controls; the legend names the group.',
      },
      {
        name: 'fieldset disabled',
        summary: 'Disables every control in the group except those inside its legend.',
      },
      {
        name: 'aria-labelledby',
        signature: 'aria-labelledby="id1 id2"',
        summary: 'Builds the name from other elements’ text; highest priority.',
      },
      {
        name: 'aria-label',
        signature: 'aria-label="Text"',
        summary: 'A name with no visible text; overrides the native label.',
      },
      {
        name: 'aria-describedby',
        signature: 'aria-describedby="hint-id error-id"',
        summary: 'Adds hints or errors as the description, read after the name.',
      },
      {
        name: 'aria-invalid',
        signature: 'aria-invalid="true"',
        summary: 'Exposes that the current value failed validation.',
      },
    ],
    patterns: [
      {
        title: 'Generated ids in form components',
        text: 'Design systems give each field component an id generated per instance (a counter or a framework helper) and derive the hint and error ids from it, such as `field-7`, `field-7-hint` and `field-7-error`. The component then wires `for`, `aria-describedby` and `aria-invalid` itself, so every form built with it is labeled correctly.',
      },
      {
        title: 'An error summary after submit',
        text: 'Long forms often show a list of errors at the top after a failed submit, each a link to its field, and move focus to that summary. The per-field messages are still connected with `aria-describedby`, so users hear them again when they reach each field.',
      },
    ],
    docs: [
      doc(
        'MDN: The label element',
        'https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/label',
      ),
      doc(
        'MDN: The fieldset element',
        'https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/fieldset',
      ),
      doc('W3C WAI: Forms tutorial', 'https://www.w3.org/WAI/tutorials/forms/'),
    ],
  },
  {
    skillId: 'html-accessibility',
    version: 1,
    versions: 'HTML Living Standard, WAI-ARIA 1.2 and WCAG 2.2, as implemented by current browsers',
    summary:
      'The everyday accessibility decisions in HTML: text alternatives for images, buttons versus links, focus order and `tabindex`, hiding content correctly, and using ARIA only where native HTML has no answer.',
    objectives: [
      'Write alternative text for informative, functional and decorative images.',
      'Choose between `<button>` and `<a href>` by what the control does.',
      'Keep the focus order logical, and use `tabindex="0"` and `tabindex="-1"` for what they are for.',
      'Hide content from everyone, from screen readers only, or visually only, with the right tool for each.',
      'Apply the first rule of ARIA, and use live regions, `aria-disabled` and modal dialogs correctly.',
    ],
    introduction: [
      {
        kind: 'paragraph',
        text: 'Browsers turn the DOM into an accessibility tree: for each element a role (button, link, heading), a name and a state. Screen readers, voice control and switch devices work from that tree, and keyboard users move through the focusable elements in DOM order. Native HTML elements fill in all of this correctly for free, which is why most accessibility work in HTML is choosing the right element.',
      },
      {
        kind: 'code',
        caption: 'A product card where every element does its own job.',
        code: html(`<article class="product">
  <img src="/img/kettle-steel.jpg" alt="Brushed steel kettle with a black handle">
  <h3><a href="/products/kettle-steel">Steel kettle</a></h3>
  <p>1.7 liters, boils in under three minutes.</p>
  <button type="button" class="add-to-cart">
    <svg aria-hidden="true" focusable="false" class="icon"><use href="#cart"></use></svg>
    Add to cart
  </button>
</article>`),
      },
      {
        kind: 'list',
        items: [
          'The image has `alt` text that says what it shows, because it carries information.',
          'Going to the product page is navigation, so it is a link with a real `href`.',
          'Adding to the cart is an action, so it is a button: focusable, activated with Enter and Space, announced as a button.',
          'The icon is decoration next to visible text, so it is hidden from the accessibility tree with `aria-hidden="true"`.',
        ],
      },
      {
        kind: 'note',
        tone: 'tip',
        text: 'Test with the keyboard alone: Tab through the page, activate things with Enter and Space, close things with Escape. You can see where focus is at every step, and nothing should be impossible.',
      },
    ],
    concepts: [
      {
        term: 'Alternative text',
        text: '`alt` replaces the image for people who cannot see it. Describe what the image means in its context. An image that is the only content of a link or button describes the destination or action ("Home", "Search"). A purely decorative image gets `alt=""`, so it is skipped. Leaving `alt` out entirely is different: screen readers may fall back to reading the file name.',
      },
      {
        term: 'Buttons and links',
        text: 'A link (`<a href>`) goes somewhere: it can be opened in a new tab, bookmarked and copied. A button does something on the current page: submits, opens, toggles, deletes. An `<a>` without `href` is not focusable, and a `<div>` with a click handler is neither focusable nor announced as anything.',
      },
      {
        term: 'Focus order and `tabindex`',
        text: 'Tab follows DOM order, not visual position, so the source order must make sense on its own. `tabindex="0"` adds a custom widget to that order, `tabindex="-1"` makes an element focusable only from script (a dialog, a heading you move focus to after navigation). Positive values create a separate order that runs before everything else; avoid them.',
      },
      {
        term: 'Three kinds of hiding',
        text: '`hidden`, `display: none` and `inert` remove content for everyone: not visible, not focusable, not announced. `aria-hidden="true"` removes it from the accessibility tree only; it stays visible and its links and buttons stay focusable. A visually-hidden CSS class does the opposite: invisible on screen but still read by screen readers.',
      },
      {
        term: 'The first rule of ARIA',
        text: 'If a native element or attribute gives you the role, state and behavior you need, use it instead of ARIA. ARIA changes only what assistive technology is told; it adds no focus, no keyboard handling and no behavior. `role="button"` on a `<div>` still needs `tabindex="0"` and key handlers for Enter and Space.',
      },
      {
        term: 'Live regions',
        text: 'Content that changes without a page load (a "Saved" message, a result count) is not announced unless it is inside a live region. `role="status"` (polite) or `role="alert"` (assertive) on a container makes changes to its content announced. The container must already be in the page before the text changes; inserting a region together with its text is often missed.',
      },
    ],
    examples: [
      {
        title: 'Alt text by purpose',
        goal: 'Write `alt` for three images that do three different jobs.',
        code: html(`<!-- Informative: the chart is the content -->
<img src="/img/visits-2026.png"
     alt="Visits rose every month in 2026, from 3,000 in January to 9,500 in December">

<!-- Functional: the image is the whole link -->
<a href="/">
  <img src="/img/logo.svg" alt="Northwind Garden Center home">
</a>

<!-- Decorative: adds nothing a reader would miss -->
<img src="/img/leaf-divider.svg" alt="">`),
        steps: [
          'For the chart, write the conclusion a sighted reader takes away, not "chart". A detailed data table can follow for people who want the numbers.',
          'The logo link’s name comes from its image, so the alt says where the link goes.',
          'The divider gets an empty alt and is skipped. Words such as "image" or "decorative" would only add noise.',
          'Never use the file name: `leaf-divider.svg` tells a listener nothing.',
        ],
      },
      {
        title: 'An icon-only button',
        goal: 'Name a button that shows only an icon.',
        code: html(`<button type="button" class="icon-button" aria-label="Remove from favorites">
  <svg aria-hidden="true" focusable="false"><use href="#heart-filled"></use></svg>
</button>

<!-- Alternative: real text, hidden visually -->
<button type="button" class="icon-button">
  <svg aria-hidden="true" focusable="false"><use href="#heart-filled"></use></svg>
  <span class="visually-hidden">Remove from favorites</span>
</button>`),
        steps: [
          'Without text, the button would be announced as just "button".',
          '`aria-label` gives it a name. `alt` would not work here: it belongs to `<img>`.',
          'The second version keeps the name in real text that a visually-hidden class keeps out of sight; translation tools pick it up more reliably.',
          'The visually-hidden class must not use `display: none` or `visibility: hidden`, which would hide the text from screen readers too.',
        ],
      },
      {
        title: 'A status message that is announced',
        goal: 'Tell screen-reader users that their changes were saved.',
        code: html(`<!-- In the page from the start, empty -->
<div id="save-status" role="status"></div>

<script>
  function showSaved() {
    document.getElementById('save-status').textContent = 'Changes saved';
  }
</script>`),
        steps: [
          'The empty region exists when the page loads, so assistive technology is already watching it.',
          'Setting its text triggers a polite announcement once the screen reader finishes what it is saying.',
          'Focus does not move: the user keeps working where they were.',
          'Use `role="alert"` only for urgent problems, because it interrupts.',
        ],
      },
      {
        title: 'A modal confirmation',
        goal: 'Open a dialog that traps interaction the right way.',
        code: html(`<button type="button" id="delete-account">Delete account</button>

<dialog id="confirm-delete" aria-labelledby="confirm-delete-title">
  <h2 id="confirm-delete-title">Delete your account?</h2>
  <form method="dialog">
    <button value="cancel">Keep my account</button>
    <button value="delete">Delete</button>
  </form>
</dialog>

<script>
  const dialog = document.getElementById('confirm-delete');
  document.getElementById('delete-account')
    .addEventListener('click', () => dialog.showModal());
</script>`),
        steps: [
          '`showModal()` places the dialog in the top layer above everything, makes the rest of the page inert and moves focus into the dialog.',
          'Escape closes it, and focus returns to the button that opened it.',
          '`method="dialog"` makes the buttons close the dialog; the clicked button’s `value` becomes `dialog.returnValue`.',
          '`show()` would open the same dialog without the inert page, the backdrop or Escape handling, which is right for non-modal panels only.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'A `<div>` with a click handler as a button',
        text: 'It cannot be reached with Tab, ignores Enter and Space, and has no role. Rebuilding all of that with `tabindex`, `role` and key handlers is more code than using `<button type="button">`, which also supports `disabled`.',
      },
      {
        title: 'Hiding focusable content with `aria-hidden`',
        text: 'A closed menu marked `aria-hidden="true"` still has focusable links, so keyboard users tab into something silent and invisible. Hide closed panels with `hidden`, `display: none` or `inert`.',
      },
      {
        title: 'Removing the focus outline',
        text: 'A reset that sets `outline: none` on focus leaves keyboard users unable to see where they are. Restyle the indicator (for example on `:focus-visible`) instead of removing it.',
      },
      {
        title: 'Vague link text',
        text: 'Screen-reader users often list all links on a page. Ten links called "Read more" or "Click here" are indistinguishable. Make the link text describe the destination, such as "Read the 2026 annual report".',
      },
      {
        title: 'Expecting `aria-disabled` to block the action',
        text: '`aria-disabled="true"` only announces the state. The element stays focusable (useful to explain why it is unavailable) and still fires clicks, so your handler must check the state and do nothing. Use the `disabled` attribute when the control should simply be unusable.',
      },
    ],
    api: [
      {
        name: 'alt',
        signature: '<img alt="description"> | <img alt="">',
        summary: 'Text alternative; empty for decorative images.',
      },
      {
        name: 'tabindex',
        signature: 'tabindex="0" | tabindex="-1"',
        summary: 'Add to the tab order in DOM order, or make focusable from script only.',
      },
      {
        name: 'hidden / inert',
        signature: '<div hidden> | <div inert>',
        summary: 'Hidden from everyone; or visible but not focusable, clickable or announced.',
      },
      {
        name: 'aria-hidden',
        signature: 'aria-hidden="true"',
        summary: 'Removes from the accessibility tree only; never on focusable content.',
      },
      {
        name: 'aria-label',
        signature: 'aria-label="Close"',
        summary: 'Names an element that has no visible text.',
      },
      {
        name: 'role="status" / role="alert"',
        summary: 'Live regions: changes to their content are announced, politely or at once.',
      },
      {
        name: 'dialog',
        signature: 'dialog.showModal() | dialog.show() | dialog.close()',
        summary: 'Native dialog; `showModal()` adds top layer, inert background and Escape.',
      },
    ],
    patterns: [
      {
        title: 'A visually-hidden utility class',
        text: 'Most projects have one class (often `visually-hidden` or `sr-only`) that shrinks an element to 1px, clips it with `clip-path` and hides its overflow. It carries extra text for screen readers, such as the full name of an icon button or a table caption that is obvious visually.',
      },
      {
        title: 'Focus management in single-page apps',
        text: 'After a client-side route change, nothing tells a screen-reader user that the page changed. Routers commonly move focus to the new page’s main heading (made focusable with `tabindex="-1"`) or announce the new title in a live region.',
      },
    ],
    docs: [
      doc('W3C: Using ARIA', 'https://www.w3.org/TR/using-aria/'),
      doc(
        'MDN: The dialog element',
        'https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/dialog',
      ),
      doc('web.dev: Learn Accessibility', 'https://web.dev/learn/accessibility'),
      doc('W3C WAI: Images tutorial', 'https://www.w3.org/WAI/tutorials/images/'),
    ],
  },
];
