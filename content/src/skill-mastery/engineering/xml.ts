import type { QuestionSource } from '@pracstack/content-model';
import { family, type FamilyQuestion } from '../family';
import { plain, text, ts } from '../helpers';
import { scenarioFamily } from './builders';

/*
 * XML: well-formedness and escaping, validity and XSD, elements versus
 * attributes, namespaces, XPath 1.0, XSLT, XML in SQL Server and in
 * configuration files, SOAP, and secure parsing.
 *
 * XML, XPath and T-SQL are shown as text and reviewed by hand (the snippet
 * checker has no XML parser and runs PostgreSQL, not SQL Server). The escaping
 * question is TypeScript and is compiled and run by the content build.
 */

// One sample document for the XPath questions.
const LIBRARY = `<library>
  <book id="b1" lang="en">
    <title>Dune</title>
    <year>1965</year>
    <author>Frank Herbert</author>
  </book>
  <book id="b2" lang="fr">
    <title>Vendredi</title>
    <year>1967</year>
    <author>Michel Tournier</author>
  </book>
  <book id="b3" lang="en">
    <title>Neuromancer</title>
    <year>1984</year>
    <author>William Gibson</author>
  </book>
  <magazine id="m1" lang="en">
    <title>Byte</title>
    <year>1975</year>
  </magazine>
</library>`;

export const xmlFamilies: readonly QuestionSource[] = [
  // ---------------------------------------------------------------- Well-formed documents
  ...scenarioFamily(
    'eng-xml-well-formed',
    1,
    'Well-formed means it follows XML syntax: one root element, every tag closed and properly nested, names case-sensitive, attribute values quoted, `&` and `<` escaped.',
    [
      {
        key: 'case-mismatch',
        question: 'Why is this document not well-formed?',
        code: plain('<Order><id>5</ID></Order>'),
        correct: 'XML names are case-sensitive, so `</ID>` does not close `<id>`',
        wrong: [
          'Element names must be written in lowercase',
          'An element cannot contain only a number',
          'The document must start with an XML declaration',
        ],
        why: 'In XML, `id` and `ID` are different names, so `<id>` is never closed and `</ID>` has no matching start tag. Mixed-case names such as `Order` are allowed, numbers are ordinary text content, and the XML declaration is optional.',
      },
      {
        key: 'two-roots',
        question: 'A program writes this file. Why does an XML parser reject it?',
        code: plain(`<item sku="A1">Pen</item>
<item sku="B2">Ink</item>`),
        correct: 'An XML document must have exactly one root element enclosing everything else',
        wrong: [
          'Two elements cannot have the same name in one document',
          'Attribute values must not contain digits',
          'Each element must be on its own line with no line breaks between elements',
        ],
        why: 'A well-formed document has a single root element. Wrapping the items in, say, `<items>...</items>` fixes it. Repeated element names are normal (that is how lists are written), digits in attribute values are fine, and whitespace between elements does not matter for well-formedness.',
      },
      {
        key: 'which-well-formed',
        difficulty: 2,
        question: 'Which of these fragments is well-formed XML?',
        correct: '`<price currency="USD">12</price>`',
        wrong: [
          '`<price currency=USD>12</price>`',
          '`<price><amount>12</price></amount>`',
          '`<price>12 < 15</price>`',
        ],
        why: 'Attribute values must always be quoted (single or double quotes), elements must close in the reverse order they were opened, and a literal `<` in text must be written as `&lt;` because the parser reads it as the start of a tag. Only the first fragment follows all three rules.',
      },
      {
        key: 'web-config',
        difficulty: 2,
        question:
          'After this line is added to `web.config`, IIS answers every request with HTTP Error 500.19, "The requested page cannot be accessed because the related configuration data for the page is invalid." What is wrong?',
        code: plain(`<configuration>
  <appSettings>
    <add key="StoreName" value="Fish & Chips Co" />
  </appSettings>
</configuration>`),
        correct: 'The bare `&` makes the file malformed XML; it must be written `&amp;`',
        wrong: [
          'Attribute values in `web.config` must not contain spaces',
          'The `add` element must have a separate closing tag `</add>`',
          'Keys in `appSettings` must be written in uppercase',
        ],
        why: '`web.config` is an XML file. `&` starts an entity reference, so `& Chips` is a syntax error and IIS cannot parse the configuration at all. Writing `Fish &amp; Chips Co` stores the text `Fish & Chips Co`. Spaces in attribute values are fine, `<add ... />` is a valid empty element, and keys are case-insensitive strings of your choice.',
      },
    ],
  ),

  // ---------------------------------------------------------------- Escaping and CDATA
  ...scenarioFamily(
    'eng-xml-escaping',
    3,
    'Five predefined entities: `&lt;` `&gt;` `&amp;` `&quot;` `&apos;`. A CDATA section turns off markup recognition until `]]>`.',
    [
      {
        key: 'cdata',
        question:
          'A `<filter>` element must hold the text `qty < 10 && status <> 0` exactly, and the author wants to type it without escaping each character. What can be used?',
        correct: 'A CDATA section: `<filter><![CDATA[qty < 10 && status <> 0]]></filter>`',
        wrong: [
          'A comment: `<filter><!-- qty < 10 && status <> 0 --></filter>`',
          "Single quotes around the text: `<filter>'qty < 10 && status <> 0'</filter>`",
          'An attribute without quotes: `<filter value=qty < 10 && status <> 0/>`',
        ],
        why: 'Inside `<![CDATA[ ... ]]>` the parser treats `<` and `&` as ordinary characters, and the element’s text value is exactly what was written. A comment is ignored by the parser, so the element would have no text at all. Quotes have no special meaning in element content, and attribute values must always be quoted (and still cannot contain a raw `<`).',
      },
      {
        key: 'cdata-end',
        difficulty: 4,
        question:
          'A program wraps any user comment in `<![CDATA[` and `]]>` and claims no escaping is ever needed. Which comment breaks the document?',
        correct: 'A comment containing `]]>`',
        wrong: [
          'A comment containing `<script>`',
          'A comment containing `&nbsp;`',
          'A comment containing `"quotes"` and `\'apostrophes\'`',
        ],
        why: 'A CDATA section ends at the first `]]>`, and there is no way to escape it inside the section. Text after it is parsed as markup again, which usually makes the document malformed (and could let a user inject elements). Tags, entity-like text and quotes are all literal inside CDATA. The robust fix is to escape text with a real XML writer, or to split `]]>` across two CDATA sections.',
      },
    ],
  ),
  ...family('eng-xml-escape-function', [{ key: 'replace-order' }], (): FamilyQuestion => ({
    difficulty: 4,
    format: 'predict-output',
    prompt: text(
      'This hand-written function is meant to escape text for use in XML element content.',
      'What does this program print?',
    ),
    code: ts(`const escapeXml = (s: string): string =>
  s.replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/&/g, '&amp;');

console.log(escapeXml('a < b & c'));`),
    answer: { output: 'a &amp;lt; b &amp; c' },
    hints: [
      'Apply the three replacements in order to the whole string, including what the earlier ones produced.',
    ],
    explanation: text(
      'The first replacement turns `<` into `&lt;`. The last one then replaces every `&`, including the one it just introduced, so `&lt;` becomes `&amp;lt;` and a parser shows the text `&lt;` instead of `<`. Ampersands must be escaped first (or all characters replaced in one pass). Better still, let an XML library (an `XmlWriter`, `XElement`, `FOR XML`) do the escaping.',
    ),
  })),

  // ---------------------------------------------------------------- Valid documents and XSD
  ...scenarioFamily(
    'eng-xml-schema',
    2,
    'Well-formed is about syntax; valid means it also matches a schema (DTD or XSD). In XSD, `minOccurs` and `maxOccurs` both default to 1.',
    [
      {
        key: 'well-formed-not-valid',
        question:
          'A partner’s XSD requires an `<email>` element in every `<contact>`. A received document is syntactically perfect but one `<contact>` has no `<email>`. How is the document described?',
        correct: 'Well-formed but not valid',
        wrong: [
          'Valid but not well-formed',
          'Neither well-formed nor valid',
          'Well-formed and valid',
        ],
        why: 'Well-formedness only checks XML syntax, which this document passes. Validity checks the document against a schema, which it fails because a required element is missing. A document cannot be valid without first being well-formed, so "valid but not well-formed" is impossible.',
      },
      {
        key: 'occurs',
        difficulty: 4,
        question: 'Given this XSD declaration, which `customer` element is valid?',
        code: plain(`<xs:element name="customer">
  <xs:complexType>
    <xs:sequence>
      <xs:element name="customerId" type="xs:int"/>
      <xs:element name="name" type="xs:string"/>
      <xs:element name="phone" type="xs:string" minOccurs="0" maxOccurs="unbounded"/>
    </xs:sequence>
  </xs:complexType>
</xs:element>`),
        correct: '`<customer><customerId>17</customerId><name>Ada</name></customer>`',
        wrong: [
          '`<customer><name>Ada</name><customerId>17</customerId></customer>`',
          '`<customer><customerId>C-17</customerId><name>Ada</name></customer>`',
          '`<customer><customerId>17</customerId><phone>555-0101</phone></customer>`',
        ],
        why: '`customerId` and `name` have the default `minOccurs="1"` and `maxOccurs="1"`, so each must appear exactly once; `phone` may appear zero or more times. `xs:sequence` also fixes the order. The valid choice has both required elements in order and no phone. Swapping the order breaks the sequence, `C-17` is not an `xs:int`, and the last choice omits the required `name`.',
      },
      {
        key: 'repeating-values',
        question:
          'A customer may have any number of phone numbers, each with a type such as mobile or home. Which design follows XML rules and keeps every number and its type separately addressable?',
        correct:
          'Repeated child elements: `<phone type="mobile">555-0101</phone><phone type="home">555-0199</phone>`',
        wrong: [
          'Repeated attributes: `<customer phone="555-0101" phone="555-0199">`',
          'One attribute holding a list: `<customer phones="555-0101 mobile, 555-0199 home">`',
          'Unquoted attributes: `<phone type=mobile>555-0101</phone>`',
        ],
        why: 'An attribute name may appear only once per element, so repeated attributes are not even well-formed, and attribute values must be quoted. Packing several values into one attribute string hides the structure from schemas and XPath. Repeating values and anything with structure belong in elements; attributes suit single simple values about an element, like the phone’s `type`.',
      },
    ],
  ),

  // ---------------------------------------------------------------- Namespaces
  ...scenarioFamily(
    'eng-xml-namespaces',
    3,
    'A namespace is identified by its URI. Prefixes are local shorthand, and a default namespace (`xmlns="..."`) applies to unprefixed element names.',
    [
      {
        key: 'prefix-vs-uri',
        question:
          'Document A contains `<a:order xmlns:a="urn:acme:orders">` and document B contains `<b:order xmlns:b="urn:acme:orders">`. How does a namespace-aware parser see these two elements?',
        correct: 'As the same element name: local name `order` in namespace `urn:acme:orders`',
        wrong: [
          'As different elements, because the prefixes `a` and `b` differ',
          'As errors, because a namespace prefix must be the same in every document',
          'As the same element only if the URI `urn:acme:orders` can be downloaded',
        ],
        why: 'An element’s expanded name is its namespace URI plus its local name; the prefix is only an alias declared in that document. Both elements are `{urn:acme:orders}order`. Software must therefore match on the URI, never on the prefix. The URI is an identifier and is never fetched.',
      },
      {
        key: 'default-namespace-xpath',
        difficulty: 4,
        question:
          'The XPath 1.0 expression `/orders/order` returns nothing when run against this document, although the orders are there. Why?',
        code: plain(`<orders xmlns="http://example.com/schemas/orders">
  <order id="1"/>
  <order id="2"/>
</orders>`),
        correct:
          'The elements are in the default namespace, and unprefixed names in XPath 1.0 match only elements in no namespace; bind a prefix to the URI and use `/o:orders/o:order`',
        wrong: [
          'XPath is case-insensitive, so `order` also matches the `id` attributes and the result is discarded',
          'An absolute path must start with `//` when the document declares a namespace',
          'Empty elements such as `<order id="1"/>` are skipped by XPath',
        ],
        why: '`xmlns="..."` puts `orders` and `order` into that namespace. In XPath 1.0 a name without a prefix means "no namespace", so it matches nothing here. Register a prefix for the same URI with the XPath engine (for example `XmlNamespaceManager` in .NET, or `WITH XMLNAMESPACES` in SQL Server) and use it in the expression. XPath is case-sensitive, and empty elements are ordinary nodes.',
      },
      {
        key: 'attribute-namespace',
        difficulty: 5,
        question:
          'In `<invoice xmlns="urn:acme:billing" currency="EUR">`, which namespace is the `currency` attribute in?',
        correct: 'No namespace: a default namespace never applies to unprefixed attributes',
        wrong: [
          '`urn:acme:billing`, inherited from the default namespace like the element',
          'The XML namespace `http://www.w3.org/XML/1998/namespace`',
          'Whatever namespace the schema says, because attributes take the namespace of their schema',
        ],
        why: 'The Namespaces in XML rules apply a default namespace to unprefixed element names only. An unprefixed attribute has no namespace and is interpreted in the context of its element; XPath selects it as `@currency`, not with a prefix. To put an attribute in a namespace it must have a prefix, as in `xml:lang` or `xsi:type`.',
      },
    ],
  ),

  // ---------------------------------------------------------------- XPath
  ...scenarioFamily(
    'eng-xml-xpath',
    3,
    '`/` steps to children from the root, `//` searches all descendants, `@` selects attributes, `[ ]` filters, and positions start at 1.',
    [
      {
        key: 'attribute-predicate',
        difficulty: 2,
        question: "Using this document, what does `/library/book[@lang='en']/title` select?",
        code: plain(LIBRARY),
        correct: 'The `title` elements `Dune` and `Neuromancer`',
        wrong: [
          'The `title` elements `Dune`, `Neuromancer` and `Byte`',
          'The `lang` attributes whose value is `en`',
          'Only `Dune`, the first match',
        ],
        why: 'The path walks from the root to `library`, then to its `book` children, keeps those whose `lang` attribute equals `en` (b1 and b3), and returns their `title` children. `Byte` is inside a `magazine`, not a `book`. The predicate filters books; it does not change what is returned, and a path returns every match, not just the first.',
      },
      {
        key: 'descendant-count',
        question: 'Using this document, what does `count(//title)` return?',
        code: plain(LIBRARY),
        correct: '4',
        wrong: ['3', '1', '0'],
        why: '`//title` selects every `title` element anywhere in the document: three inside books and one inside the magazine, so the count is 4. Answering 3 assumes `//` stops at books. `/title` would return 0 because the root element is `library`.',
      },
      {
        key: 'position',
        question: 'Using this document, what does `/library/book[2]/title/text()` return?',
        code: plain(LIBRARY),
        correct: 'The text `Vendredi`',
        wrong: ['The text `Neuromancer`', 'The text `Dune`', 'The text `2`'],
        why: 'XPath positions start at 1, so `book[2]` is the second `book` child of `library`, b2, whose title is `Vendredi`. Answering `Neuromancer` applies zero-based counting as in most programming languages. `text()` selects the text node inside the title element.',
      },
      {
        key: 'numeric-filter',
        difficulty: 4,
        question: 'Using this document, what does `/library/*[year > 1970]/@id` select?',
        code: plain(LIBRARY),
        correct: 'The `id` attributes `b3` and `m1`',
        wrong: [
          'Only the `id` attribute `b3`',
          'The `year` elements `1984` and `1975`',
          'Nothing, because `year` contains text and comparing it with a number is always false',
        ],
        why: '`*` matches any child element of `library`, so both books and the magazine are considered. The comparison converts the text of `year` to a number, so Neuromancer (1984) and Byte (1975) pass. The final step `@id` returns their `id` attributes, `b3` and `m1`. Answering only `b3` misses that `*` also includes the magazine.',
      },
      {
        key: 'first-per-parent',
        difficulty: 5,
        question: 'Using this document, what does `//line[1]/@sku` select?',
        code: plain(`<orders>
  <order no="1">
    <line sku="A1"/>
    <line sku="B2"/>
  </order>
  <order no="2">
    <line sku="C3"/>
  </order>
</orders>`),
        correct: '`A1` and `C3`',
        wrong: ['Only `A1`', 'Only `C3`', '`A1`, `B2` and `C3`'],
        why: 'In `//line[1]` the predicate belongs to the `line` step, so it means "every `line` that is the first `line` child of its parent": the first line of each order, A1 and C3. To get the first `line` in the whole document, group the path first: `(//line)[1]/@sku` returns only A1. This difference is a common source of XPath bugs.',
      },
    ],
  ),

  // ---------------------------------------------------------------- XML in SQL Server
  ...scenarioFamily(
    'eng-xml-sql-server',
    3,
    '`FOR XML` builds XML from rows. On an `xml` value, `.value()` extracts one scalar and `.nodes()` turns repeating elements into rows.',
    [
      {
        key: 'value-singleton',
        question:
          'This T-SQL fails with "XQuery [value()]: \'value()\' requires a singleton (or empty sequence)". What fixes it?',
        code: plain(`DECLARE @doc xml = N'<order><total>42.50</total></order>';
SELECT @doc.value('/order/total', 'decimal(10,2)') AS Total;`),
        correct:
          "Make the path return at most one node: `@doc.value('(/order/total)[1]', 'decimal(10,2)')`",
        wrong: [
          'Change the target type to `nvarchar(max)`, which accepts several values',
          "Use `@doc.query('/order/total')`, which returns a `decimal`",
          'Store the document as `nvarchar(max)` instead of `xml`',
        ],
        why: '`.value()` returns one SQL scalar, so the XQuery must be statically known to produce at most one node. Without a schema, `/order/total` could match many, so SQL Server rejects it even though there is only one. `(...)[1]` takes the first match. Changing the SQL type does not change the cardinality, `.query()` returns `xml`, not a number, and an `nvarchar` has no XML methods at all.',
      },
      {
        key: 'nodes',
        difficulty: 4,
        question: 'Which query returns one row per `item`, with its `sku` and `qty`?',
        code: plain(`DECLARE @order xml = N'<order id="7">
  <item sku="P-100" qty="2"/>
  <item sku="P-200" qty="1"/>
  <item sku="P-300" qty="5"/>
</order>';`),
        correct:
          "`SELECT i.value('@sku', 'varchar(20)') AS Sku, i.value('@qty', 'int') AS Qty FROM @order.nodes('/order/item') AS t(i);`",
        wrong: [
          "`SELECT @order.value('(/order/item/@sku)[1]', 'varchar(20)') AS Sku, @order.value('(/order/item/@qty)[1]', 'int') AS Qty;`",
          "`SELECT @order.query('/order/item') AS Items;`",
          '`SELECT value AS Sku FROM OPENJSON(@order);`',
        ],
        why: '`.nodes()` shreds the XML: it returns one row per node matching the path, and `.value()` on each row’s node reads its attributes. The `(…)[1]` version returns a single row with only the first item. `.query()` returns one row containing an XML fragment, and `OPENJSON` parses JSON, not XML (and cannot take an `xml` value).',
      },
      {
        key: 'for-xml-path',
        question: '`dbo.Product` has two rows: (1, Pen) and (2, Ink). What does this query return?',
        code: plain(`SELECT ProductId AS '@id', Name AS 'name'
FROM dbo.Product
ORDER BY ProductId
FOR XML PATH('product'), ROOT('products');`),
        correct:
          '`<products><product id="1"><name>Pen</name></product><product id="2"><name>Ink</name></product></products>`',
        wrong: [
          '`<products><row ProductId="1" Name="Pen"/><row ProductId="2" Name="Ink"/></products>`',
          '`<products><product><id>1</id><name>Pen</name></product><product><id>2</id><name>Ink</name></product></products>`',
          '`<product id="1"><name>Pen</name></product><product id="2"><name>Ink</name></product>`',
        ],
        why: "In `FOR XML PATH`, each row becomes an element named by `PATH('product')`, a column alias starting with `@` becomes an attribute, and a plain alias becomes a child element. `ROOT('products')` wraps the result in one root element. `<row>` elements with column-named attributes are what `FOR XML RAW` produces, and without `ROOT` there would be no `products` wrapper.",
      },
      {
        key: 'string-agg',
        difficulty: 2,
        question:
          'On SQL Server 2022, you need one row per department with its employees’ names as a comma-separated list. What is the simplest way?',
        correct:
          "`STRING_AGG(Name, ', ') WITHIN GROUP (ORDER BY Name)` with `GROUP BY DepartmentId`",
        wrong: [
          "`CONCAT(Name, ', ')` with `GROUP BY DepartmentId`",
          "`COALESCE(Name, ', ')` with `GROUP BY DepartmentId`",
          "`REPLACE(Name, ' ', ', ')` with `GROUP BY DepartmentId`",
        ],
        why: "`STRING_AGG` (SQL Server 2017 and later) is an aggregate that joins the values of a group with a separator, and `WITHIN GROUP` orders them. `CONCAT`, `COALESCE` and `REPLACE` work on one row’s values, so they cannot combine several rows (and are not allowed on a non-grouped column with `GROUP BY`). Older code does the same job with the `FOR XML PATH('')` and `STUFF` idiom.",
      },
      {
        key: 'stuff-idiom',
        difficulty: 5,
        question:
          'This legacy query lists supplier names. For the suppliers `A&B Foods` and `Cole Ltd` it returns `A&amp;B Foods, Cole Ltd`. Why, and what is the best fix on SQL Server 2022?',
        code: plain(`SELECT STUFF((
    SELECT ', ' + Name
    FROM dbo.Supplier
    ORDER BY Name
    FOR XML PATH('')
  ), 1, 2, '') AS Suppliers;`),
        correct:
          "`FOR XML` builds XML text, so special characters are entitized; replace the idiom with `STRING_AGG(Name, ', ') WITHIN GROUP (ORDER BY Name)`",
        wrong: [
          '`STUFF` escapes ampersands; using `SUBSTRING` instead of `STUFF` fixes it',
          'The `Name` column has the wrong collation; changing it to a binary collation fixes it',
          'The string is too long for `nvarchar`; casting the subquery to `varchar(max)` fixes it',
        ],
        why: "`FOR XML PATH('')` concatenates the rows into an XML string, and XML must write `&` as `&amp;` (and `<` as `&lt;`). `STUFF(..., 1, 2, '')` only removes the leading separator. `STRING_AGG` joins plain strings with no XML involved. Where `STRING_AGG` is not available, adding `, TYPE).value('.', 'nvarchar(max)')` to the subquery converts the XML back to unescaped text.",
      },
    ],
  ),

  // ---------------------------------------------------------------- Secure parsing
  ...scenarioFamily(
    'eng-xml-security',
    4,
    'Look at the `DOCTYPE`: entities declared there are expanded by the parser before your code sees the document.',
    [
      {
        key: 'xxe',
        question:
          'An upload endpoint parses customer XML. An attacker sends this document and the response echoes the server’s `web.config`. What is the vulnerability and the fix?',
        code: plain(`<?xml version="1.0"?>
<!DOCTYPE order [
  <!ENTITY cfg SYSTEM "file:///c:/inetpub/wwwroot/web.config">
]>
<order><note>&cfg;</note></order>`),
        correct:
          'XML External Entity (XXE) injection: the parser reads the file into the entity; disable DTD processing and external entity resolution (in .NET, `DtdProcessing.Prohibit` and no `XmlResolver`)',
        wrong: [
          'Cross-site scripting: HTML-encode the `note` element before displaying it',
          'SQL injection: use parameterized queries when saving the order',
          'A malformed document: validating it against the order XSD after parsing blocks the attack',
        ],
        why: 'A `SYSTEM` entity tells the parser to load a URI, here a local file, and substitute its content wherever `&cfg;` appears, so the secret ends up in data the application returns. The same trick reaches internal URLs (server-side request forgery). The fix is in the parser configuration: prohibit DTDs or at least external entities. Schema validation happens with the entity already resolved, and encoding output does not stop the file from being read.',
      },
      {
        key: 'billion-laughs',
        difficulty: 5,
        question:
          'This document is under 1 KB, yet parsing it makes the server run out of memory. What is happening, and how is it prevented?',
        code: plain(`<?xml version="1.0"?>
<!DOCTYPE lolz [
  <!ENTITY lol "lol">
  <!ENTITY lol1 "&lol;&lol;&lol;&lol;&lol;&lol;&lol;&lol;&lol;&lol;">
  <!ENTITY lol2 "&lol1;&lol1;&lol1;&lol1;&lol1;&lol1;&lol1;&lol1;&lol1;&lol1;">
  <!ENTITY lol3 "&lol2;&lol2;&lol2;&lol2;&lol2;&lol2;&lol2;&lol2;&lol2;&lol2;">
  <!-- ... and so on up to lol9 -->
]>
<lolz>&lol9;</lolz>`),
        correct:
          'Nested internal entities expand exponentially (about a billion copies of `lol`); prohibit DTDs, or cap entity expansion in the parser',
        wrong: [
          'Only external entities are dangerous, so the memory problem must come from somewhere else',
          'The document is not well-formed, and the parser loops while reporting the error',
          'The comment inside the `DOCTYPE` is parsed recursively; removing comments prevents it',
        ],
        why: 'Each level references the previous one ten times, so `lol9` expands to 10^9 copies of `lol`, gigabytes of text from a tiny input. This "billion laughs" attack needs no external access, so turning off only external entities is not enough. Prohibiting DTDs (the .NET default for `XmlReader`) or limiting expanded characters (`MaxCharactersFromEntities`) prevents it.',
      },
    ],
  ),

  // ---------------------------------------------------------------- XML in practice
  ...scenarioFamily(
    'eng-xml-in-practice',
    2,
    'Think about what each technology is for, and about files that tools generate as XML.',
    [
      {
        key: 'xslt',
        difficulty: 1,
        question: 'What is XSLT used for?',
        correct:
          'Transforming an XML document into another XML document, HTML or text by applying template rules',
        wrong: [
          'Checking that an XML document matches the structure its schema requires',
          'Compressing XML documents before sending them over the network',
          'Storing XML documents in a database table',
        ],
        why: 'An XSLT stylesheet matches nodes of the source document (using XPath) and describes what to output for them, for example turning an order export into a partner’s format or into an HTML report. Checking structure is the job of XSD or a DTD; XSLT neither compresses nor stores documents.',
      },
      {
        key: 'xml-vs-json',
        question: 'Which is a real advantage of XML over JSON?',
        correct:
          'Namespaces let vocabularies from different sources be mixed without name clashes, backed by mature standards such as XSD and XSLT',
        wrong: [
          'XML documents are smaller, because closing tags compress well',
          'XML has native number and boolean types, while JSON stores everything as text',
          'Browsers parse XML faster than JSON, which suits single-page applications',
        ],
        why: 'XML’s strengths are namespaces, mixed content (text with embedded markup), attributes, and long-standing schema and transformation standards, which is why it remains common in enterprise integration, SOAP, office documents and configuration. It is usually more verbose than JSON. JSON, not XML, has native numbers, booleans and null, and browser code works with JSON directly.',
      },
      {
        key: 'soap-body',
        question:
          'In a SOAP message, which element carries the actual request or response payload?',
        correct: '`soap:Body`, a child of the `soap:Envelope` root element',
        wrong: [
          '`soap:Header`, which every SOAP message must contain',
          '`soap:Fault`, which is the root element of every request',
          'The URL query string, because SOAP sends requests with HTTP GET',
        ],
        why: 'A SOAP message is an XML `Envelope` with an optional `Header` (for metadata such as security tokens) and a required `Body` holding the operation’s payload. A `Fault` appears inside the `Body` only when reporting an error. SOAP over HTTP normally uses POST with the envelope as the request body.',
      },
      {
        key: 'declaration',
        difficulty: 3,
        question:
          'A file begins with an empty line, followed by `<?xml version="1.0" encoding="utf-8"?>` and a valid document. Why does the parser reject it?',
        correct:
          'When an XML declaration is present it must be the very first thing in the file; not even whitespace may come before it',
        wrong: [
          'The encoding name must be written in uppercase as `UTF-8`',
          'XML 1.0 documents must declare `version="1.1"`',
          'The declaration must end with `/>` like an empty element',
        ],
        why: 'The `<?xml ... ?>` declaration is only allowed at the very beginning of the document (a byte order mark may precede it). After a blank line, the parser sees a processing instruction with the reserved name `xml`, which is an error. Encoding names are case-insensitive, `1.0` is the normal version, and the declaration ends with `?>`.',
      },
      {
        key: 'dtsx',
        difficulty: 4,
        question:
          'Forty SSIS packages (`.dtsx` files) point at a database server that is being renamed. A developer proposes a text find-and-replace across the package files, since they are just XML. What is the better approach?',
        correct:
          'Make the connection configurable instead: a project connection manager or parameter whose value is set per environment in the SSIS catalog, changed through the SSIS tooling',
        wrong: [
          'Find-and-replace is safe as long as every file is still well-formed XML afterwards',
          'Convert the packages to JSON, edit them, and convert them back to XML',
          'Edit the files in place while the packages are running, so no deployment is needed',
        ],
        why: '`.dtsx` (SSIS), `.rdl` (SSRS) and similar files are XML generated by designers. They contain internal identifiers, escaped expressions and format details the tools rely on, so a well-formed file can still be a broken or subtly different package. Hard-coded values are the real problem: parameters and environment settings let the server name change without touching package XML. If generated XML must be edited, use version control and reopen it in the designer to validate.',
      },
    ],
  ),
];
