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
];
