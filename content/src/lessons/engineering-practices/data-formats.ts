import type { LessonSource } from '@pracstack/content-model';
import { doc, fragment, text, ts } from '../helpers';

export const dataFormatsLessons: readonly LessonSource[] = [
  {
    skillId: 'eng-file-organization',
    version: 1,
    versions: 'General techniques; examples in TypeScript (Node 22), .NET 10 and SQL Server 2022',
    summary:
      'How data is laid out in files and found again: records, fields and keys, fixed-width and delimited layouts, sequential, indexed and hashed organizations, B-tree indexes, and the I/O, locking, safe-update and encoding details that decide whether file processing is fast and correct.',
    objectives: [
      'Describe a file in terms of records, fields and keys, and compute where a fixed-length record starts.',
      'Read and write fixed-width and RFC 4180 CSV files correctly, including quoted fields.',
      'Choose between sequential, indexed sequential and hashed organization for a workload.',
      'Explain why B+tree indexes need only a few page reads and how they relate to database tables and indexes.',
      'Reduce I/O with blocking, buffering and external sorting, and update files safely when crashes or concurrent writers are possible.',
    ],
    introduction: [
      {
        kind: 'paragraph',
        text: 'A file is a collection of records of the same kind; a record describes one thing (an invoice, a part, a person); a field is one item of data in a record. A key is a field used to find records: a primary key identifies exactly one record (an invoice number), while a secondary key such as a postal code can be shared by many. Databases kept the same ideas under new names: a table is a file, a row is a record, a column is a field, and an index is an access path by key.',
      },
      {
        kind: 'paragraph',
        text: 'Records are either fixed-length or variable-length. With fixed-length records every record has the same size, so record n (counting from 0) starts at byte n × length, and a program can seek straight to it. Fixed-width text layouts, often documented as a COBOL copybook with `PIC` clauses, place each field at fixed columns and pad it with spaces or zeros. Variable-length records save space but must be found by reading from the start, by a length prefix, or through an index. Delimited files such as CSV are variable-length: fields are separated by commas and records by line breaks.',
      },
      {
        kind: 'paragraph',
        text: 'How the records are arranged on disk is the file organization, and it should follow how the data is used:',
      },
      {
        kind: 'list',
        items: [
          'Sequential: records stored one after another, usually in key order. Ideal when a job reads everything in order, such as a nightly batch; poor for finding one record.',
          'Indexed sequential: records in key order plus an index, as in ISAM or a VSAM key-sequenced data set. Supports both direct lookup by key and ordered or range reads.',
          'Direct (relative or hashed): the record’s location is computed from its key, by a relative record number or a hash function. The fastest exact-key lookup, but keys are not in order, so ranges need a full scan.',
          'B+tree indexed: the modern general-purpose choice in databases and many file systems, with balanced lookups and efficient range scans.',
        ],
      },
      {
        kind: 'paragraph',
        text: 'Delimited text needs care. RFC 4180 describes the common CSV conventions: a field containing a comma, a double quote or a line break is wrapped in double quotes, and a double quote inside such a field is written twice. A single record can therefore span several lines, and splitting lines on commas breaks on real data. The reader below handles quotes, doubled quotes, embedded line breaks and both LF and CRLF endings.',
      },
      {
        kind: 'code',
        caption:
          'A small RFC 4180 reader: parse character by character, tracking whether you are inside quotes.',
        code: ts(
          String.raw`function parseCsv(input: string): string[][] {
  const records: string[][] = [];
  let record: string[] = [];
  let field = '';
  let inQuotes = false;
  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    if (inQuotes) {
      if (ch === '"' && input[i + 1] === '"') {
        field += '"';
        i++;
      } else if (ch === '"') inQuotes = false;
      else field += ch;
    } else if (ch === '"') inQuotes = true;
    else if (ch === ',') {
      record.push(field);
      field = '';
    } else if (ch === '\r' || ch === '\n') {
      if (ch === '\r' && input[i + 1] === '\n') i++;
      record.push(field);
      records.push(record);
      record = [];
      field = '';
    } else field += ch;
  }
  if (field !== '' || record.length > 0) {
    record.push(field);
    records.push(record);
  }
  return records;
}

const data = 'sku,description,qty\r\nK-9,"Bolt, hex ""M8""",40\r\nK-12,"Washer\nzinc",250\r\n';
for (const row of parseCsv(data)) console.log(row.length, JSON.stringify(row));`,
          String.raw`3 ["sku","description","qty"]
3 ["K-9","Bolt, hex \"M8\"","40"]
3 ["K-12","Washer\nzinc","250"]`,
        ),
      },
      {
        kind: 'note',
        tone: 'tip',
        text: 'In production code, use a tested CSV library or the import tool’s CSV mode (for example SQL Server `BULK INSERT` in CSV format) rather than a hand-written parser; the sample shows what such a library must do.',
      },
    ],
    concepts: [
      {
        term: 'Hashing and collisions',
        text: 'A hashed file computes a bucket number from the key, for example key modulo the number of buckets, and stores the record there. Different keys can land in the same bucket (a collision), so each bucket holds several records or overflows into extra space, or, in open addressing, the record moves to the next free slot. Keep spare capacity: as a hashed file fills, collision chains grow and lookups slow down. Because hashing spreads neighboring keys apart, it offers no ordering.',
      },
      {
        term: 'B-trees and B+trees',
        text: 'A B-tree node is a whole disk page holding hundreds of keys and child pointers, so the tree is very wide and shallow: with a fanout of a few hundred, three or four levels cover hundreds of millions of keys. A B+tree keeps all records (or pointers to them) in the leaf level and links the leaves in key order, so a range query finds its first key and then reads forward. SQL Server’s clustered index is a B+tree whose leaves are the table rows; a nonclustered index is a separate B+tree pointing to them.',
      },
      {
        term: 'Blocking and buffering',
        text: 'Every physical I/O request has a fixed cost, so files group many logical records into one physical block, and programs read through buffers that fetch large chunks at a time. The blocking factor is the number of records per block; dividing the record count by it gives the number of reads for a full pass. Sequential reads also benefit from read-ahead, while random reads pay the full cost each time.',
      },
      {
        term: 'Random versus sequential access',
        text: 'Looking up a few records through an index is cheap, but touching a large fraction of a file by random access is slower than one sequential pass, because the pass reads each block once in order. Database optimizers make the same trade-off when they choose a scan over an index for a query that matches many rows.',
      },
      {
        term: 'Locking and concurrent writers',
        text: 'Two processes that read a file, change it and write it back can overwrite each other’s work. Hold an exclusive lock across the whole read-modify-write (`FileShare.None` when opening a file in .NET, `flock` on Linux), give one process sole ownership of the file, or move the data into a database that handles concurrency for you.',
      },
      {
        term: 'Encodings and line endings',
        text: 'UTF-8 stores ASCII in one byte and other characters in two to four, so character counts and byte counts differ for text such as `Zoë` or `Müller`. Some Windows tools start UTF-8 files with a byte order mark (EF BB BF). Windows line endings are CRLF, Unix ones LF; a reader that splits on LF alone keeps a stray CR at the end of each line. Agree on encoding and line endings with whoever produces the file.',
      },
    ],
    examples: [
      {
        title: 'Direct access to a fixed-length record',
        goal: 'Read the third record of a fixed-width inventory file without scanning the records before it.',
        code: ts(
          `// Layout: code 1-8, description 9-26, quantity 27-32 (32 bytes, no line breaks)
const RECORD_LENGTH = 32;
const file = [
  ['WID-0001', 'Widget, small', '000120'],
  ['WID-0002', 'Widget, large', '000045'],
  ['GAD-0310', 'Gadget', '001500'],
]
  .map(([code, description, quantity]) => code! + description!.padEnd(18) + quantity!)
  .join('');

function readRecord(n: number): { code: string; description: string; quantity: number } {
  const start = n * RECORD_LENGTH; // records numbered from 0
  const r = file.slice(start, start + RECORD_LENGTH);
  return {
    code: r.slice(0, 8),
    description: r.slice(8, 26).trimEnd(),
    quantity: Number(r.slice(26, 32)),
  };
}

console.log(file.length / RECORD_LENGTH);
console.log(JSON.stringify(readRecord(2)));`,
          `3
{"code":"GAD-0310","description":"Gadget","quantity":1500}`,
        ),
        steps: [
          'Every record is exactly 32 characters, so the file length divided by 32 is the record count.',
          'Records are numbered from 0 here, so the record at index 2 starts at 2 × 32 = 64. On disk this is a single seek and read.',
          'Fields are found by position, so the comma in `Widget, small` needs no quoting. Trailing padding is trimmed and the zero-padded quantity is converted to a number.',
          'Layouts written as 1-based column ranges (a copybook says columns 9 to 26) become `slice(8, 26)`: subtract one from the start, keep the end.',
        ],
      },
      {
        title: 'Merging sorted runs',
        goal: 'Combine two files that are each sorted by key into one sorted output in a single pass, the core of external sorting and of sequential master file updates.',
        code: ts(
          `// Merge step of an external sort: two runs, each already sorted by key.
const runA = [3, 9, 14, 20];
const runB = [1, 9, 11, 30, 41];

const merged: number[] = [];
let a = 0;
let b = 0;
while (a < runA.length || b < runB.length) {
  const nextA = runA[a] ?? Infinity;
  const nextB = runB[b] ?? Infinity;
  if (nextA <= nextB) {
    merged.push(nextA);
    a++;
  } else {
    merged.push(nextB);
    b++;
  }
}
console.log(merged.join(' '));`,
          '1 3 9 9 11 14 20 30 41',
        ),
        steps: [
          'Each input is read strictly forward, once, so the merge works with files of any size and needs only one buffer per input.',
          'An external sort first cuts a file that is too big for memory into memory-sized pieces, sorts each in memory and writes it out as a sorted run, then merges the runs like this (many at a time, with a priority queue).',
          'A classic batch update uses the same walk: the old master file and a transaction file sorted by the same key are compared record by record, and the new master is written as the program goes.',
          'Exhausted inputs are treated as an infinitely large key, so the remaining records of the other input are copied without special cases.',
        ],
      },
      {
        title: 'Replacing a file safely',
        goal: 'Rewrite an export file so that readers never see a half-written version, even if the process is killed.',
        code: fragment(
          'csharp',
          `var target = Path.Combine(exportDir, "rates.csv");
var temp = Path.Combine(exportDir, $"rates.csv.{Guid.NewGuid():N}.tmp");

using (var stream = new FileStream(temp, FileMode.CreateNew, FileAccess.Write, FileShare.None))
using (var writer = new StreamWriter(stream, new UTF8Encoding(false)))
{
    foreach (var rate in rates)
        writer.WriteLine($"{rate.Currency},{rate.Value.ToString(CultureInfo.InvariantCulture)}");
    writer.Flush();
    stream.Flush(flushToDisk: true);
}

File.Move(temp, target, overwrite: true); // a rename within one directory`,
        ),
        steps: [
          'The new content goes to a uniquely named temporary file in the same directory, so it is on the same volume as the target.',
          'Flushing to disk before the rename makes sure the bytes are stored, not only in a cache, before the new file becomes visible.',
          'The final move is a rename on the same volume, which replaces the old file in one step: readers see the old file or the new one, never a mixture.',
          '`new UTF8Encoding(false)` writes UTF-8 without a byte order mark, and the invariant culture writes decimals with a period, so the consumer does not have to guess.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Treating every line as a record and every comma as a separator',
        text: 'CSV values may contain commas, quotes and line breaks inside quotes. `split` on commas or reading line by line corrupts such records and shifts columns silently. Use a CSV parser, and compare the parsed record count with any control count the producer provides.',
      },
      {
        title: 'Rewriting a file in place',
        text: 'Opening a file for writing truncates it immediately, so a crash or a full disk leaves a damaged or empty file and no good copy. Write to a temporary file next to it and rename it over the original, and keep backups for files that matter.',
      },
      {
        title: 'Hashing data that will be queried by range',
        text: 'Hashed organization is excellent for "find key X" and useless for "keys between X and Y" or "in key order". If reports need ranges or sorted output, use an indexed (B+tree) or sorted organization, or keep a second index.',
      },
      {
        title: 'Measuring fixed-width fields in characters',
        text: 'Fixed-width layouts are defined in bytes. In UTF-8, a name with accented letters takes more bytes than characters, so padding by character count shifts every later field. Pad and slice by bytes, or agree on a single-byte encoding for the file.',
      },
      {
        title: 'Updating shared files without a lock',
        text: 'Scheduled jobs overlap more often than expected, for example when one run is slow. Without a lock or a single owner, concurrent read-modify-write cycles lose updates without any error.',
      },
    ],
    docs: [
      doc(
        'SQL Server index architecture and design guide',
        'https://learn.microsoft.com/en-us/sql/relational-databases/sql-server-index-design-guide',
      ),
      doc(
        'File.Move method (.NET)',
        'https://learn.microsoft.com/en-us/dotnet/api/system.io.file.move',
      ),
      doc(
        'FileShare enum (.NET)',
        'https://learn.microsoft.com/en-us/dotnet/api/system.io.fileshare',
      ),
      doc('rename(2) Linux manual page', 'https://man7.org/linux/man-pages/man2/rename.2.html'),
      doc('UTF-8 (MDN glossary)', 'https://developer.mozilla.org/en-US/docs/Glossary/UTF-8'),
    ],
  },
  {
    skillId: 'eng-xml',
    version: 1,
    versions: 'XML 1.0, Namespaces in XML 1.0, XPath 1.0, XSD 1.0; SQL Server 2022; .NET 10',
    summary:
      'Reading, writing and querying XML: the syntax rules that make a document well-formed, schemas that make it valid, namespaces, XPath, XSLT, XML in SQL Server and configuration files, and parsing untrusted XML safely.',
    objectives: [
      'Write well-formed XML and escape special characters correctly.',
      'Tell well-formed from valid, and read an XSD element declaration with its occurrence constraints.',
      'Handle namespaces, including default namespaces, in documents and XPath expressions.',
      'Select nodes with XPath paths, predicates and functions.',
      'Build and shred XML in SQL Server with `FOR XML PATH`, `.value()` and `.nodes()`.',
      'Configure parsers to resist XXE and entity-expansion attacks.',
    ],
    introduction: [
      {
        kind: 'paragraph',
        text: 'XML (Extensible Markup Language) represents data as a tree of elements. Each element has a name, optional attributes, and content: text, child elements, or both. XML is everywhere in enterprise work: `web.config` and `.csproj` files, SSIS packages (`.dtsx`) and SSRS reports (`.rdl`), SOAP web services, Office documents and many partner data feeds.',
      },
      {
        kind: 'code',
        caption:
          'A small, well-formed document with a declaration, one root, attributes, an escaped ampersand and an empty element.',
        code: text(`<?xml version="1.0" encoding="UTF-8"?>
<catalog updated="2026-11-30">
  <product code="T-410" discontinued="false">
    <name>Tea &amp; biscuits gift box</name>
    <price currency="GBP">18.00</price>
    <tags>
      <tag>gift</tag>
      <tag>food</tag>
    </tags>
    <image/>
  </product>
</catalog>`),
      },
      {
        kind: 'paragraph',
        text: 'A document is well-formed when it follows the XML syntax rules. A parser must stop at the first violation, so there is no such thing as "mostly valid XML":',
      },
      {
        kind: 'list',
        items: [
          'Exactly one root element contains everything else.',
          'Every start tag has a matching end tag, or the element is written empty as `<image/>`, and elements close in the reverse order they opened.',
          'Names are case-sensitive: `<Price>` and `<price>` are different elements.',
          'Attribute values are always quoted, and an attribute name appears at most once per element.',
          'In text, `<` must be written `&lt;` and `&` must be written `&amp;`. The other predefined entities are `&gt;`, `&quot;` and `&apos;`. A CDATA section, `<![CDATA[ ... ]]>`, holds text without escaping, up to the first `]]>`.',
          'The XML declaration `<?xml version="1.0" encoding="UTF-8"?>` is optional, but if present it must come first in the file.',
        ],
      },
      {
        kind: 'paragraph',
        text: 'A document is valid when it is well-formed and also matches a schema: a DTD or, more commonly today, an XSD (XML Schema). The schema says which elements and attributes may appear, in which order, how many times, and with which data types. Validity is what lets two organizations exchange documents with confidence.',
      },
      {
        kind: 'note',
        tone: 'warning',
        text: 'Never build XML by concatenating strings. Use an XML API (`XmlWriter` or `XElement` in .NET, `FOR XML` in SQL Server), which escapes text and attribute values for you.',
      },
    ],
    concepts: [
      {
        term: 'Elements or attributes',
        text: 'Attributes suit single, simple values that describe an element: an id, a unit, a type code. Anything that repeats, has structure of its own, or is long text belongs in child elements, because an attribute holds one string and cannot occur twice on the same element.',
      },
      {
        term: 'XSD occurrence constraints',
        text: 'In an XSD, each `xs:element` inside a `xs:sequence` must appear in that order. `minOccurs` and `maxOccurs` default to 1, so an element is required and single unless the schema says otherwise; `minOccurs="0"` makes it optional and `maxOccurs="unbounded"` allows a list. Simple types such as `xs:int`, `xs:decimal` and `xs:date` constrain the text.',
        code: text(`<xs:element name="shipment">
  <xs:complexType>
    <xs:sequence>
      <xs:element name="trackingNo" type="xs:string"/>
      <xs:element name="shippedOn" type="xs:date"/>
      <xs:element name="parcel" type="xs:decimal" maxOccurs="unbounded"/>
      <xs:element name="note" type="xs:string" minOccurs="0"/>
    </xs:sequence>
    <xs:attribute name="carrier" type="xs:string" use="required"/>
  </xs:complexType>
</xs:element>`),
      },
      {
        term: 'Namespaces',
        text: 'A namespace is a URI that qualifies names so that vocabularies can be combined, for example a SOAP envelope around your own payload. `xmlns:inv="urn:contoso:invoices"` binds the prefix `inv` in that document; `xmlns="..."` sets a default namespace for unprefixed element names below it. The prefix is only a local alias: what identifies an element is its namespace URI plus its local name. Unprefixed attributes are in no namespace.',
      },
      {
        term: 'XPath',
        text: "XPath selects nodes from the tree. `/` steps to children starting at the root, `//` searches all descendants, `@name` selects an attribute, `*` matches any element, and a predicate in brackets filters: `[price > 10]`, `[@code='T-410']`, or a position like `[1]`, which counts from 1. Functions include `count()`, `text()`, `last()`, `contains()` and `sum()`. A name without a prefix matches only elements in no namespace.",
      },
      {
        term: 'XSLT',
        text: 'XSLT is a language, itself written in XML, for transforming documents: template rules match nodes by XPath and produce new XML, HTML or text. It is still used to convert between partner formats and to render XML reports.',
      },
      {
        term: 'XML or JSON',
        text: 'JSON is lighter and has native numbers, booleans and arrays, which makes it the default for web APIs. XML offers namespaces, attributes, mixed content and mature standards for schemas, transformation and digital signatures, which keep it in SOAP services, configuration, document formats and many B2B integrations.',
      },
    ],
    examples: [
      {
        title: 'XPath over a document with a default namespace',
        goal: 'Select the names of products cheaper than 20 from a catalog whose elements are in a namespace.',
        code: text(`<catalog xmlns="urn:contoso:catalog">
  <product code="T-410"><name>Gift box</name><price>18.00</price></product>
  <product code="T-411"><name>Hamper</name><price>45.00</price></product>
  <product code="T-412"><name>Mug</name><price>7.50</price></product>
</catalog>

Prefix bound by the program:  c = urn:contoso:catalog

/c:catalog/c:product[c:price < 20]/c:name      -> Gift box, Mug
count(/c:catalog/c:product)                    -> 3
/c:catalog/c:product[last()]/@code             -> T-412
/catalog/product                               -> nothing (no-namespace names)`),
        steps: [
          'The document uses a default namespace, so every element name in the path needs a prefix bound to the same URI; the prefix in the expression does not have to match anything in the document.',
          'In `[c:price < 20]` the text of `price` is converted to a number for the comparison.',
          '`last()` inside a predicate refers to the last node of that step, so the path returns the code of the final product.',
          'In .NET the binding is made with an `XmlNamespaceManager`; in SQL Server with `WITH XMLNAMESPACES` or a `declare namespace` in the XQuery.',
        ],
      },
      {
        title: 'Building XML from rows in SQL Server',
        goal: 'Produce a document listing warehouses with their codes as attributes.',
        code: fragment(
          'sql',
          `SELECT w.Code AS '@code',
       w.City AS 'city',
       w.Capacity AS 'capacity/@pallets'
FROM dbo.Warehouse AS w
ORDER BY w.Code
FOR XML PATH('warehouse'), ROOT('warehouses'), TYPE;

-- <warehouses>
--   <warehouse code="LDN"><city>London</city><capacity pallets="1200"/></warehouse>
--   <warehouse code="MAN"><city>Manchester</city><capacity pallets="800"/></warehouse>
-- </warehouses>`,
        ),
        steps: [
          'Each row becomes a `warehouse` element. Aliases starting with `@` become attributes, plain aliases child elements, and a path like `capacity/@pallets` creates a nested element carrying an attribute.',
          '`ROOT` adds the single root element a well-formed document needs.',
          '`TYPE` returns the result as the `xml` data type rather than a string, so it can be stored in an `xml` column or queried further.',
          'Values such as a city named `Stoke & Trent` are escaped automatically.',
        ],
      },
      {
        title: 'Shredding XML into rows in SQL Server',
        goal: 'Turn an incoming shipment document into one row per parcel.',
        code: fragment(
          'sql',
          `DECLARE @shipment xml = N'<shipment carrier="DPD">
  <trackingNo>DP-77812</trackingNo>
  <parcel weightKg="2.4">Books</parcel>
  <parcel weightKg="0.8">Cables</parcel>
</shipment>';

SELECT @shipment.value('(/shipment/@carrier)[1]', 'nvarchar(20)')  AS Carrier,
       @shipment.value('(/shipment/trackingNo)[1]', 'nvarchar(30)') AS TrackingNo,
       p.n.value('@weightKg', 'decimal(6,2)')                       AS WeightKg,
       p.n.value('text()[1]', 'nvarchar(100)')                      AS Contents
FROM @shipment.nodes('/shipment/parcel') AS p(n);`,
        ),
        steps: [
          '`.nodes()` returns one row per `parcel` element; `p(n)` names the derived table and its column, which holds a reference to each node.',
          '`.value()` converts one node to a SQL type, so its XQuery must yield a single item: `(...)[1]` guarantees that for paths from the root.',
          'Relative paths such as `@weightKg` are evaluated from each parcel node.',
          'The result has two rows, each repeating the shipment-level carrier and tracking number.',
        ],
      },
      {
        title: 'Parsing untrusted XML safely in .NET',
        goal: 'Read an uploaded document without letting it read local files or exhaust memory.',
        code: fragment(
          'csharp',
          `var settings = new XmlReaderSettings
{
    DtdProcessing = DtdProcessing.Prohibit, // reject any DOCTYPE
    XmlResolver = null,                     // never fetch external resources
    MaxCharactersInDocument = 10_000_000,
};

using var reader = XmlReader.Create(upload, settings);
var document = XDocument.Load(reader);`,
        ),
        steps: [
          'Entities declared in a DTD are the root of both classic attacks: external entities can pull local files or internal URLs into the document (XXE), and nested internal entities can expand a tiny file into gigabytes.',
          'Prohibiting DTD processing blocks both, and a null resolver ensures nothing outside the document is ever loaded.',
          'A size limit adds defense in depth against very large inputs.',
          'Other platforms have equivalent switches; the OWASP cheat sheet lists them per parser.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Querying a namespaced document with unprefixed XPath',
        text: 'If the root carries `xmlns="..."`, every element below it is in that namespace and plain names match nothing. Bind a prefix to the URI in your XPath or XQuery and use it on every step.',
      },
      {
        title: 'Expecting `//item[1]` to be the first item in the document',
        text: 'A position predicate applies within its step: `//item[1]` is the first `item` of each parent. Parenthesize to number the whole result: `(//item)[1]`.',
      },
      {
        title: 'Escaping by hand',
        text: 'Hand-written escaping usually misses a character or escapes `&` after the other entities, producing double escapes. Let an XML library serialize values, and use `.value()` or a typed reader to get unescaped text back.',
      },
      {
        title: 'Hand-editing generated XML files',
        text: '`.dtsx` and `.rdl` files are XML, but they are produced and read by designers that rely on internal ids and exact structure. A well-formed edit can still break a package or report. Change them in the designer, and move values that differ per environment into parameters and configuration.',
      },
      {
        title: 'Leaving DTD processing on for input you did not write',
        text: 'Many older parsers resolve DTDs and external entities by default. Any endpoint, import job or SOAP service that reads XML from outside must turn this off explicitly.',
      },
    ],
    api: [
      {
        name: 'FOR XML PATH',
        signature: "SELECT ... FOR XML PATH('row'), ROOT('rows'), TYPE",
        summary: 'Builds XML from a query; aliases control element and attribute names.',
      },
      {
        name: 'xml.value()',
        signature: "@x.value('(/a/b)[1]', 'int')",
        summary: 'Extracts one value from an `xml` instance as a SQL type.',
      },
      {
        name: 'xml.nodes()',
        signature: "FROM @x.nodes('/a/b') AS t(n)",
        summary: 'Returns one row per matching node, for shredding XML into rows.',
      },
      {
        name: 'xml.query()',
        signature: "@x.query('/a/b')",
        summary: 'Returns the matching nodes as an `xml` fragment.',
      },
      {
        name: 'xml.exist()',
        signature: 'WHERE @x.exist(\'/a[@status="open"]\') = 1',
        summary: 'Returns 1 if the XQuery finds anything, 0 if not.',
      },
    ],
    docs: [
      doc('Extensible Markup Language (XML) 1.0', 'https://www.w3.org/TR/xml/'),
      doc('Namespaces in XML 1.0', 'https://www.w3.org/TR/xml-names/'),
      doc('XML Path Language (XPath) 1.0', 'https://www.w3.org/TR/xpath-10/'),
      doc('XML Schema Part 0: Primer', 'https://www.w3.org/TR/xmlschema-0/'),
      doc(
        'FOR XML (SQL Server)',
        'https://learn.microsoft.com/en-us/sql/relational-databases/xml/for-xml-sql-server',
      ),
      doc(
        'xml data type methods',
        'https://learn.microsoft.com/en-us/sql/t-sql/xml/xml-data-type-methods',
      ),
      doc(
        'OWASP XML External Entity Prevention Cheat Sheet',
        'https://cheatsheetseries.owasp.org/cheatsheets/XML_External_Entity_Prevention_Cheat_Sheet.html',
      ),
    ],
  },
];
