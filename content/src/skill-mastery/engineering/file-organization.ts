import type { QuestionDifficulty, QuestionSource } from '@pracstack/content-model';
import { family, type FamilyQuestion } from '../family';
import { plain, text, ts } from '../helpers';
import { scenarioFamily } from './builders';

/*
 * File organization and access methods: records and keys, fixed-width and CSV
 * layouts, sequential, indexed and hashed files, B-trees, blocking, sorting,
 * locking, safe updates and text encodings.
 *
 * Questions shown as `typescript` predict-output (record parsing, offset
 * arithmetic, hashing, binary search, the master/transaction update) are
 * compiled and run by the content build. Everything else is reviewed by hand.
 */

interface OutputVariant {
  readonly key: string;
  readonly difficulty: QuestionDifficulty;
  readonly question: string;
  readonly code: string;
  readonly output: string;
  readonly hint: string;
  readonly why: string;
}

/** "What does this program print?" over record-processing code; compiled and run by the build. */
const outputFamily = (id: string, variants: readonly OutputVariant[]): QuestionSource[] =>
  family(id, variants, (v): FamilyQuestion => ({
    difficulty: v.difficulty,
    format: 'predict-output',
    prompt: text(v.question, 'What does this program print?'),
    code: ts(v.code),
    answer: { output: v.output },
    hints: [v.hint],
    explanation: text(v.why),
  }));

export const fileOrganizationFamilies: readonly QuestionSource[] = [
  // ---------------------------------------------------------------- Records, fields and keys
  ...scenarioFamily(
    'eng-fo-records-keys',
    1,
    'A key identifies records. A primary key must be unique; a secondary key may be shared by many records.',
    [
      {
        key: 'primary-key',
        question:
          'Each record in an employee file holds an employee number, a full name, a department code and a hire date. Which field should be the primary key used to find one specific employee?',
        correct:
          'The employee number, because the organization assigns a different one to every employee',
        wrong: [
          'The full name, because it is the field people search by most often',
          'The department code, because it groups related employees together',
          'The hire date, because it never changes after it is recorded',
        ],
        why: 'A primary key must identify exactly one record, so it has to be unique, and ideally stable. Employee numbers are assigned to be unique. Two employees can share a name, many share a department, and several can be hired on the same day, so none of those can locate one specific record.',
      },
      {
        key: 'terms',
        question:
          'A customer file stores, for each customer, an id, a name and a city. Which description uses the terms file, record and field correctly?',
        correct:
          'The file is the whole collection; each customer is one record; id, name and city are the fields of a record',
        wrong: [
          'The file is one customer; each record is a column such as city; a field is the whole collection',
          'Each field is one customer; a record is the list of all cities; the file is one value such as a name',
          'The record is the whole collection; each file is one customer; the fields are the disk blocks',
        ],
        why: 'A field is one data item (a customer’s city), a record groups the fields that describe one entity (one customer), and a file is a collection of records of the same kind. Database tables use the same idea: rows are records and columns are fields.',
      },
      {
        key: 'secondary-key',
        difficulty: 2,
        question:
          'Staff often list all customers in one city, so an index on the city field is added to the customer file. What kind of key is city?',
        correct:
          'A secondary key: it is not unique, so one city value leads to a list of matching records',
        wrong: [
          'A primary key: adding an index makes the field unique',
          'A foreign key: any indexed field becomes a reference to another file',
          'A hash key: indexing a text field stores records in hashed buckets',
        ],
        why: 'The primary key (the customer id) still identifies individual records. A secondary key is an alternate access path on a field that many records may share; its index maps each value to all the records that have it. Indexing a field does not make it unique, and it says nothing about references to other files.',
      },
    ],
  ),

  // ---------------------------------------------------------------- Fixed-length records and layouts
  ...outputFamily('eng-fo-fixed-records', [
    {
      key: 'offset',
      difficulty: 2,
      question:
        'A file holds fixed-length records of 80 bytes each with no header, and records are numbered from 1.',
      code: `const RECORD_LENGTH = 80;
const fileSize = 24_000;

const recordCount = fileSize / RECORD_LENGTH;
const offsetOf = (recordNumber: number): number => (recordNumber - 1) * RECORD_LENGTH;

console.log(recordCount);
console.log(offsetOf(1));
console.log(offsetOf(25));`,
      output: '300\n0\n1920',
      hint: 'Record 1 starts at byte 0. How many whole records come before record 25?',
      why: 'With fixed-length records, the file size divided by the record length is the record count (24,000 / 80 = 300), and record n starts after n - 1 whole records: record 1 at byte 0 and record 25 at 24 × 80 = 1,920. This arithmetic is what makes direct access to a fixed-length file cheap: the program seeks straight to the byte offset without reading anything before it. Answering 2000 for record 25 forgets that numbering starts at 1.',
    },
    {
      key: 'copybook-layout',
      difficulty: 3,
      question:
        'This program reads one line of a fixed-width file described by a copybook-style layout. `PIC 9(6)V99` means eight digits with an implied decimal point before the last two: the point itself is not stored.',
      code: `// Layout (1-based columns):
//   1-6    account   PIC 9(6)
//   7-26   name      PIC X(20)
//   27-34  balance   PIC 9(6)V99
const line = '004217' + 'Okafor, Chidi'.padEnd(20) + '00125050';

const account = Number(line.slice(0, 6));
const name = line.slice(6, 26).trim();
const balance = Number(line.slice(26, 34)) / 100;

console.log(account);
console.log(name);
console.log(balance.toFixed(2));
console.log(line.length);`,
      output: '4217\nOkafor, Chidi\n1250.50\n34',
      hint: 'Fields are located by position only. Convert the 1-based columns to 0-based `slice` bounds and apply the implied decimal point.',
      why: 'Columns 1–6 are `slice(0, 6)`, giving `004217`, which is the number 4217. The name is padded to 20 characters and trimmed back to `Okafor, Chidi`: the comma is just data, because a fixed-width layout finds fields by position, not by delimiters. `00125050` with an implied point before the last two digits is 1250.50. Every line has the same length, 6 + 20 + 8 = 34 characters.',
    },
  ]),

  // ---------------------------------------------------------------- Delimited files (CSV)
  ...scenarioFamily(
    'eng-fo-csv',
    2,
    'RFC 4180: a field containing a comma, a double quote or a line break is enclosed in double quotes, and a quote inside it is written twice.',
    [
      {
        key: 'quoted-comma',
        question:
          'How many fields does this CSV record have, read by a parser that follows RFC 4180?',
        code: plain('1042,"Smith, Jane",Denver,CO'),
        correct: '4',
        wrong: ['5', '3', '2'],
        why: 'The comma inside `"Smith, Jane"` is part of a quoted field, so it does not separate fields. The fields are `1042`, `Smith, Jane`, `Denver` and `CO`. Splitting the line on every comma would wrongly produce five fields; that is why CSV must be read with a real CSV parser.',
      },
      {
        key: 'escaped-quote',
        difficulty: 4,
        question:
          'A comment field holds the text `He said "ship it", then left`. How must it appear in an RFC 4180 CSV file?',
        correct: '`"He said ""ship it"", then left"`',
        wrong: [
          '`"He said \\"ship it\\", then left"`',
          '`He said "ship it", then left`',
          `\`'He said "ship it", then left'\``,
        ],
        why: 'The value contains a comma and double quotes, so it must be enclosed in double quotes, and each quote inside is escaped by doubling it. Backslash escaping is a convention of some tools but not of RFC 4180, and standard CSV parsers (Excel, SQL Server `BULK INSERT` with the CSV format) would misread it. Unquoted, the comma would split the field; single quotes have no special meaning in CSV.',
      },
      {
        key: 'embedded-newline',
        difficulty: 4,
        question:
          'An RFC 4180 CSV parser reads a file as a header plus exactly 500 data records, each with the right number of fields. Yet `wc -l` reports 503 lines (the file ends with a newline). What is the most likely explanation?',
        correct:
          'Two field values contain line breaks inside quotes, so two records each span two physical lines',
        wrong: [
          'The file uses CRLF line endings, and `wc -l` counts each CRLF as two lines',
          'Two records are duplicated, and the parser silently merges duplicates',
          'The header row is counted by `wc -l` as three lines because it has no data',
        ],
        why: 'A quoted CSV field may contain a line break, so a record is not the same as a line. 1 header + 500 records would be 501 lines; the 2 extra newline characters sit inside quoted fields (an address or a comment). This is why processing CSV line by line is wrong. `wc -l` counts only LF characters, so CRLF does not double the count, and a parser does not merge duplicate records.',
      },
    ],
  ),
  ...outputFamily('eng-fo-csv-parsing', [
    {
      key: 'naive-split',
      difficulty: 3,
      question: 'A quick import script splits CSV lines on commas.',
      code: `const header = 'id,name,state';
const row = '7,"Lopez, Ana",NM';

const fields = row.split(',');
console.log(header.split(',').length);
console.log(fields.length);
console.log(fields[2]);`,
      output: '3\n4\n Ana"',
      hint: '`split` knows nothing about quotes: every comma is a separator.',
      why: 'The header has 3 fields, but `split(\',\')` also splits at the comma inside the quoted name, so the row yields 4 pieces: `7`, `"Lopez`, ` Ana"` and `NM`. The third piece is ` Ana"` (with its leading space and the closing quote), and the state is now the fourth field: every column after the name is shifted. Use a CSV parser that understands quoting.',
    },
    {
      key: 'crlf',
      difficulty: 2,
      question:
        'A file exported on Windows uses CRLF (`\\r\\n`) line endings. This program builds a lookup from its lines.',
      code: `const file = 'AX10,open\\r\\nBQ22,closed\\r\\n';

const statusOf = new Map<string, string>();
for (const line of file.split('\\n')) {
  if (line === '') continue;
  const [code, status] = line.split(',');
  statusOf.set(code!, status!);
}

console.log(statusOf.get('AX10') === 'open');
console.log(statusOf.get('AX10')!.length);`,
      output: 'false\n5',
      hint: 'Splitting on `\\n` removes the LF. What happens to the CR in front of it?',
      why: 'Splitting on `\\n` leaves the carriage return at the end of each line, so the last field of `AX10,open\\r` is `open\\r`: 5 characters, not equal to `open`. This invisible character is a classic cause of failed lookups and comparisons in imported files. Split on `/\\r?\\n/` (or normalize line endings first) when a file may come from Windows.',
    },
  ]),

  // ---------------------------------------------------------------- Choosing an organization
  ...scenarioFamily(
    'eng-fo-choose-organization',
    2,
    'Match the organization to how records are accessed: all of them in order, one by exact key, or by key ranges.',
    [
      {
        key: 'nightly-batch',
        question:
          'A payroll job runs once a night and processes every employee record, in employee-number order, to produce pay slips. Nothing else reads the file. Which file organization fits best?',
        correct: 'Sequential: records stored in key order and read from start to finish',
        wrong: [
          'Hashed (direct): records placed in buckets by a hash of the key',
          'Indexed with a secondary index on every field',
          'Relative: each record stored at a slot computed from its key, leaving gaps for missing keys',
        ],
        why: 'When a job reads every record once, in key order, a sequential file is the simplest and fastest: it is read with large sequential I/O and no index overhead. Hashing scatters records, so reading them in key order would require sorting first. Indexes and computed slots speed up access to individual records, which this job never needs.',
      },
      {
        key: 'exact-lookup',
        difficulty: 3,
        question:
          'A call-center application looks up one account at a time by its exact account number, thousands of times per hour, and never needs accounts in order or by range. Which organization gives the fastest lookups?',
        correct:
          'Direct (hashed): the account number is hashed to a bucket address, so a lookup usually reads one block',
        wrong: [
          'Sequential: records sorted by account number and read from the start until the key is found',
          'Unordered heap: records appended in arrival order with no index',
          'Sequential with a trailer record holding the total count of accounts',
        ],
        why: 'Hashing computes where a record lives from its key, so an exact-key lookup typically costs a single block read, regardless of file size. Reading a sequential or unordered file until the key appears costs on average half the file per lookup. Hashing gives up ordered and range access, which this workload does not need.',
      },
      {
        key: 'hash-range',
        difficulty: 4,
        question:
          'Orders are stored in a hashed file keyed by order number. A new report needs all orders with numbers from 50,000 to 50,999. Why is this slow?',
        correct:
          'A hash scatters consecutive keys across unrelated buckets, so the only way to find a range is to read every bucket',
        wrong: [
          'Hashed files can only be read by one program at a time',
          'Hash functions only accept text keys, so numeric ranges must be converted first',
          'Each lookup in a hashed file reads the file from the beginning',
        ],
        why: 'A good hash function deliberately spreads neighboring keys apart to balance the buckets, so 50,000 and 50,001 land in unrelated places. Without ordering, a range query cannot start at the first key and walk forward; it must scan everything (or probe all 1,000 keys individually). Workloads that need ranges or ordered output want an indexed (B-tree) or sorted organization.',
      },
      {
        key: 'lookup-and-range',
        difficulty: 3,
        question:
          'An inventory file must support both instant lookup of a single part by part number and a report listing parts in part-number order between two values. Which organization supports both well?',
        correct:
          'Indexed sequential (as in ISAM or a VSAM key-sequenced data set): records kept in key order with an index for direct lookup',
        wrong: [
          'Hashed (direct) organization with a larger number of buckets',
          'A sequential file with no index, read from the start for each lookup',
          'An unordered heap file, re-sorted in memory for every lookup',
        ],
        why: 'Indexed sequential organization keeps records in key order, so ranges and ordered reports are a sequential read, and adds an index so one key can be found without scanning. More hash buckets still give no ordering, and a plain sequential or unordered file must be scanned for every lookup. Modern B+tree indexes in databases provide the same combination.',
      },
    ],
  ),

  // ---------------------------------------------------------------- Sequential master file update
  ...scenarioFamily(
    'eng-fo-master-update',
    4,
    'The classic batch update reads the old master and the transactions together, in one pass, like a merge.',
    [
      {
        key: 'both-sorted',
        question:
          'A nightly batch applies a transaction file to a sequential master file and writes a new master. Why must the transactions be sorted by the same key as the master?',
        correct:
          'The program advances through both files once, comparing the current keys like a merge; unsorted transactions would need the master re-read or searched for every one',
        wrong: [
          'Sorting compresses the transactions so they fit in memory',
          'The operating system refuses to open two files whose records are in different orders',
          'Sorting removes duplicate transactions, which would otherwise corrupt the master',
        ],
        why: 'With both files in key order, the program compares the two current keys: smaller master key means no activity (copy it), equal keys mean apply the transaction, smaller transaction key means a new record or an error. Every record of both files is read exactly once. That only works when both are in the same order. Sorting does not compress data or remove duplicates; several transactions for one key are normal and are applied in turn.',
      },
      {
        key: 'sequential-wins',
        difficulty: 5,
        question:
          'A nightly job must update 70% of the 10 million records in an indexed master file. The transactions are already sorted by key. Which approach is likely faster, and why?',
        correct:
          'One sequential pass over the master in key order, because reading consecutive blocks once is far cheaper than millions of individual random reads',
        wrong: [
          'A random-access update through the index for each transaction, because an index lookup is always faster than a scan',
          'Hashing the transactions first, because hashed access is faster than sorted access for bulk updates',
          'Either one: the number of records updated is the same, so the I/O is the same',
        ],
        why: 'With 7 million updates, random access costs roughly 7 million index traversals and block reads, often several per record, in an order that defeats read-ahead. A sequential pass reads each block once, with large, prefetched reads, and touches every record anyway. Indexed access wins when only a small fraction of records change; when most do, a sequential pass wins. This is the same reasoning a database optimizer uses when it prefers a table scan over an index for unselective queries.',
      },
    ],
  ),
  ...outputFamily('eng-fo-master-update-run', [
    {
      key: 'balance-line',
      difficulty: 5,
      question:
        'This is a sequential master file update: both lists are sorted by `id`, and the program walks them together.',
      code: `type Master = { id: number; balance: number };
type Txn = { id: number; kind: 'add' | 'change' | 'delete'; amount: number };

const master: Master[] = [
  { id: 100, balance: 50 },
  { id: 200, balance: 80 },
  { id: 300, balance: 20 },
];
const txns: Txn[] = [
  { id: 150, kind: 'add', amount: 10 },
  { id: 200, kind: 'change', amount: 25 },
  { id: 200, kind: 'change', amount: -5 },
  { id: 300, kind: 'delete', amount: 0 },
  { id: 400, kind: 'change', amount: 7 },
];

const out: Master[] = [];
const errors: number[] = [];
let m = 0;
let t = 0;
while (m < master.length || t < txns.length) {
  const mKey = master[m]?.id ?? Infinity;
  const tKey = txns[t]?.id ?? Infinity;
  if (mKey < tKey) {
    out.push(master[m]!);
    m++;
  } else if (mKey === tKey) {
    const record = { ...master[m]! };
    let deleted = false;
    while (txns[t]?.id === mKey) {
      const tx = txns[t]!;
      if (tx.kind === 'delete') deleted = true;
      else if (tx.kind === 'change') record.balance += tx.amount;
      else errors.push(tx.id);
      t++;
    }
    if (!deleted) out.push(record);
    m++;
  } else {
    const tx = txns[t]!;
    if (tx.kind === 'add') out.push({ id: tx.id, balance: tx.amount });
    else errors.push(tx.id);
    t++;
  }
}

console.log(out.map((r) => \`\${r.id}:\${r.balance}\`).join(' '));
console.log(\`errors: \${errors.join(' ')}\`);`,
      output: '100:50 150:10 200:100\nerrors: 400',
      hint: 'Compare the two current keys at each step: master smaller, equal, or transaction smaller. Several transactions can share one key.',
      why: 'Master 100 has no transactions, so it is copied unchanged. Transaction 150 is smaller than the next master key (200) and is an add, so a new record 150:10 is written in its place in key order. Both changes for 200 are applied before moving on: 80 + 25 - 5 = 100. Master 300 is deleted, so it is not written to the new master. Transaction 400 changes a record that does not exist, so it goes to the error list. Each file is read once, which is the whole point of keeping both sorted by the same key.',
    },
  ]),

  // ---------------------------------------------------------------- Hashing and relative files
  ...outputFamily('eng-fo-hashing', [
    {
      key: 'buckets',
      difficulty: 3,
      question:
        'A direct file places each record in one of 7 buckets, chosen by its key modulo 7. Keys arrive in the order shown.',
      code: `const BUCKETS = 7;
const buckets: number[][] = Array.from({ length: BUCKETS }, () => []);

for (const key of [12, 19, 25, 40, 7]) {
  buckets[key % BUCKETS]!.push(key);
}

buckets.forEach((keys, i) => {
  if (keys.length > 0) console.log(\`\${i}: \${keys.join(' ')}\`);
});`,
      output: '0: 7\n4: 25\n5: 12 19 40',
      hint: 'Work out each key modulo 7. Keys with the same remainder collide in one bucket.',
      why: '12, 19 and 40 all leave remainder 5, so they collide in bucket 5 (in arrival order); 25 goes to bucket 4 and 7 to bucket 0. Empty buckets print nothing. Collisions are normal in hashed files: each bucket holds several records (or overflows into extra blocks), and a lookup searches only the one bucket its key hashes to. A badly chosen hash or table size piles keys into few buckets and makes lookups slow.',
    },
    {
      key: 'linear-probing',
      difficulty: 4,
      question:
        'This table of 7 slots resolves collisions by linear probing: when a slot is taken, try the next one, wrapping around at the end.',
      code: `const SIZE = 7;
const slots: (number | null)[] = Array(SIZE).fill(null);

function insert(key: number): void {
  let i = key % SIZE;
  while (slots[i] !== null) i = (i + 1) % SIZE;
  slots[i] = key;
}

function probes(key: number): number {
  let i = key % SIZE;
  let count = 1;
  while (slots[i] !== key) {
    i = (i + 1) % SIZE;
    count++;
  }
  return count;
}

for (const key of [12, 19, 25, 40]) insert(key);
console.log(slots.map((k) => k ?? '-').join(' '));
console.log(probes(40));`,
      output: '40 - - - 25 12 19\n3',
      hint: 'Insert the keys one at a time: 12 and 40 hash to slot 5. Follow the wrap-around after slot 6.',
      why: '12 takes slot 5. 19 also hashes to 5, which is taken, so it moves to 6. 25 hashes to 4, which is free. 40 hashes to 5, finds 5 and 6 occupied, wraps around and lands in slot 0. Finding 40 later repeats that path: slots 5, 6 and 0, three probes. As the table fills, these probe chains grow, which is why hashed files are sized with free space and need reorganizing when they get too full.',
    },
  ]),

  // ---------------------------------------------------------------- Binary search on a sorted file
  ...outputFamily('eng-fo-binary-search', [
    {
      key: 'reads',
      difficulty: 3,
      question:
        'A sorted file of fixed-length records is searched by binary search, reading one record per step (only the keys are shown). `reads` counts the record reads.',
      code: `const keys = [103, 118, 120, 147, 152, 166, 171, 189, 194, 205, 211, 230, 248, 256, 272];

function find(key: number): { index: number; reads: number } {
  let low = 0;
  let high = keys.length - 1;
  let reads = 0;
  while (low <= high) {
    const mid = Math.floor((low + high) / 2);
    reads++;
    const k = keys[mid]!;
    if (k === key) return { index: mid, reads };
    if (k < key) low = mid + 1;
    else high = mid - 1;
  }
  return { index: -1, reads };
}

const hit = find(211);
const miss = find(150);
console.log(hit.index, hit.reads);
console.log(miss.index, miss.reads);`,
      output: '10 4\n-1 4',
      hint: 'Trace `low`, `high` and `mid` step by step. The first read is the middle record, index 7.',
      why: 'For 211: index 7 (189) is too small, index 11 (230) too large, index 9 (205) too small, index 10 is 211, found after 4 reads. For 150: 189, 147, 166 and 152 are read before the range becomes empty, so it is reported missing after 4 reads too. A sorted file with fixed-length records allows this because record i is at offset i × length: about log2(n) reads instead of scanning, around 20 reads for a million records.',
    },
  ]),

  // ---------------------------------------------------------------- B-tree indexes and databases
  ...scenarioFamily(
    'eng-fo-btree',
    4,
    'Disk and SSD reads come in pages. What matters is how many pages a lookup must touch.',
    [
      {
        key: 'why-btree',
        question:
          'Why do database indexes use B-trees (usually B+trees) rather than binary search trees?',
        correct:
          'Each node is a whole page holding hundreds of keys, so the tree is only a few levels deep and a lookup reads only a few pages; linked leaf pages also make range scans sequential',
        wrong: [
          'B-trees give constant-time lookups like a hash table, while binary trees are logarithmic',
          'Binary search trees cannot be written to disk, only kept in memory',
          'B-trees store the rows compressed, so the index is smaller than the table',
        ],
        why: 'A binary tree node holds one key, so a million keys need about 20 levels, potentially 20 page reads per lookup. A B-tree node fills a page with many keys (high fanout), so the same million keys fit in 3 levels, and the top levels usually stay cached. In a B+tree all keys are in the leaves, which are linked in order, so a range query descends once and then reads leaves sequentially. Lookups are still logarithmic, just with a very large base.',
      },
      {
        key: 'levels',
        difficulty: 5,
        question:
          'An index page holds up to 500 keys, so each node has up to 500 children. Roughly how many page reads does a B+tree lookup need to find one key among 100 million?',
        correct: '3',
        wrong: ['27', '1', '500'],
        why: 'Each level multiplies the reachable keys by the fanout: 500 after one level, 250,000 after two, 125 million after three. Three levels cover 100 million keys, so a lookup reads root, one internal page and one leaf. 27 is about log2 of 100 million, the depth of a binary tree. In practice the root and internal pages stay in memory, so only the leaf is a real disk read.',
      },
      {
        key: 'table-scan',
        difficulty: 3,
        question:
          'A SQL Server table of 50 million orders has a clustered index on `OrderId` and no index on `CustomerId`. How does SQL Server find the rows for `WHERE CustomerId = 42`?',
        correct:
          'It scans the whole table, reading every page in order, like a sequential pass over a file',
        wrong: [
          'It hashes 42 to find the page that holds customer 42',
          'It uses the clustered index on `OrderId`, which also orders the rows by customer',
          'It reads only the first page, because customer ids are assigned in order',
        ],
        why: 'A table is a file of records and an index is an access path, as in an indexed file. The clustered index orders rows by `OrderId` only, so it cannot locate a customer; without an index on `CustomerId` the only way is to read every page and test every row. A nonclustered index on `CustomerId` (a separate B+tree pointing to the rows) turns this into a few page reads.',
      },
    ],
  ),

  // ---------------------------------------------------------------- Blocking, buffering and sorting
  ...scenarioFamily(
    'eng-fo-io',
    2,
    'Each physical read or write has a fixed cost. Count the operations, not the bytes.',
    [
      {
        key: 'blocking',
        question:
          'A sequential file holds 1,000,000 records of 100 bytes. Records are blocked 40 to a 4,000-byte block, and the program reads one block per I/O operation. How many read operations does reading the whole file take?',
        correct: '25,000',
        wrong: ['1,000,000', '40', '4,000'],
        why: 'Blocking groups several logical records into one physical block: 1,000,000 records / 40 per block = 25,000 reads. Reading each record with its own I/O would take 1,000,000 operations, each paying the fixed per-request cost. Buffering works the same way in programs: a buffered reader fetches a large chunk once and hands out records from memory.',
      },
      {
        key: 'external-sort',
        difficulty: 4,
        question:
          'A 200 GB transaction file must be sorted by account number on a server with 16 GB of memory. What is the standard approach?',
        correct:
          'An external merge sort: sort memory-sized chunks and write each as a sorted run, then merge the runs in one or more passes',
        wrong: [
          'Load the whole file into memory and let the operating system page the rest to swap',
          'Insert each record into its correct position in the output file as it is read',
          'Hash the records into buckets by account number, then write the buckets in bucket order',
        ],
        why: 'External sorting is built for data larger than memory: read about 16 GB, sort it in memory, write it out as a sorted run, repeat (about 13 runs), then merge all runs by repeatedly taking the smallest current key, which needs only one buffer per run. Every pass reads and writes sequentially. Relying on swap turns the sort into random I/O; inserting into the middle of a file means rewriting it constantly; hash buckets are not in key order.',
      },
    ],
  ),

  // ---------------------------------------------------------------- Safe updates and concurrency
  ...scenarioFamily(
    'eng-fo-safe-updates',
    3,
    'Think about what is on disk if the program crashes, or another process writes, halfway through.',
    [
      {
        key: 'temp-rename',
        question:
          'A service rewrites a 2 MB settings file several times a day. A crash once left the file half written and the service could not start. What is the safest way to update it?',
        correct:
          'Write the new content to a temporary file in the same directory, flush it to disk, then rename it over the original',
        wrong: [
          'Open the original file for writing and write faster, so the window for a crash is shorter',
          'Delete the original first, then write the new file under the same name',
          'Write directly into the original and copy it to a backup afterwards',
        ],
        why: 'Replacing a file by rename is atomic on the same file system: readers see either the complete old file or the complete new one, never a mix. If the program crashes while writing the temporary file, the original is untouched. Truncating and rewriting in place, or deleting first, always leaves a moment when the only copy is incomplete or missing; a backup taken after writing copies the damage.',
      },
      {
        key: 'same-directory',
        difficulty: 5,
        question:
          'In the write-temporary-then-rename pattern, why should the temporary file be created in the same directory as the target, rather than in the system temp folder?',
        correct:
          'A rename is only atomic within one file system; across volumes it becomes a copy and delete (or fails), which can leave a partial file',
        wrong: [
          'The system temp folder is cleared every time a file is renamed',
          'Files in the temp folder cannot be renamed, only copied',
          'Creating a file in another directory is slower than writing the same bytes',
        ],
        why: 'An atomic rename only changes a directory entry, which requires source and target on the same file system. The temp folder is often on another volume (or a different drive on Windows), and moving between volumes copies the bytes and deletes the source, so a crash can leave a half-written target. Creating the temporary file next to the target guarantees the same volume.',
      },
      {
        key: 'lost-update',
        difficulty: 4,
        question:
          'Two instances of a job each read a counter file, add their own count and write the total back. Some nights the total is too low, although each instance counted correctly. What is happening, and what fixes it?',
        correct:
          'Both read the same old value and the second write overwrites the first (a lost update); hold an exclusive lock on the file from the read through the write, or let a single writer update it',
        wrong: [
          'The file system caches writes, so the second value is lost; calling flush after each write fixes it',
          'The counter overflows when two jobs run; storing it as a larger integer type fixes it',
          'The writes are appended out of order; sorting the file after both jobs finish fixes it',
        ],
        why: 'A read-modify-write sequence is not atomic. If both instances read 100 and add 5 and 7, the first writes 105, then the second writes 107: the first update is lost. Flushing changes when data reaches the disk, not the interleaving. An exclusive lock held across the whole read-modify-write (for example opening with `FileShare.None` in .NET, or `flock` on Linux), or one process owning the file, serializes the updates.',
      },
      {
        key: 'checksum',
        difficulty: 2,
        question:
          'A partner sends a nightly data file by SFTP, and occasionally a truncated file has been loaded. What is the most reliable way to confirm a file is complete and unchanged before loading it?',
        correct:
          'Have the partner send a checksum such as SHA-256 (or a trailer record with the record count), and verify it before loading',
        wrong: [
          'Check that the file name contains today’s date',
          'Check that the file is larger than 0 bytes',
          'Open the first few records and check they look valid',
        ],
        why: 'A checksum of the whole file changes if any byte differs or is missing, so a match proves the file arrived exactly as sent. A trailer record with a count (and sometimes control totals) is the batch-file equivalent. A correct name, a nonzero size or a valid first page all hold for a truncated file too.',
      },
    ],
  ),

  // ---------------------------------------------------------------- Text encodings
  ...scenarioFamily(
    'eng-fo-encoding',
    3,
    'Text files are bytes plus an agreement on how to decode them. Look at the first bytes and the line endings.',
    [
      {
        key: 'bom',
        question:
          'After importing a UTF-8 CSV, the first column header is displayed as `ï»¿CustomerId` and lookups of the `CustomerId` column fail. What happened?',
        correct:
          'The file starts with a UTF-8 byte order mark (bytes EF BB BF) and it was decoded as Windows-1252; read it as UTF-8 so the BOM is recognized and skipped',
        wrong: [
          'The header contains a typing mistake in the source system; rename the column after import',
          'The file is UTF-16, and the three characters are its line ending',
          'The CSV is missing its header row, so the first data value was used as a header',
        ],
        why: '`ï»¿` is exactly what the three BOM bytes EF BB BF look like when decoded as Windows-1252 (or Latin-1). Programs such as Excel and many Windows tools write this marker at the start of UTF-8 files. A reader that knows the file is UTF-8 drops it; the fix is to decode as UTF-8, or to have the producer write UTF-8 without a BOM. Renaming the column only hides the problem for one header.',
      },
      {
        key: 'fixed-width-bytes',
        difficulty: 4,
        question:
          'A fixed-width UTF-8 file has a 20-byte name field. Records containing names such as `José` cause every field after the name to be read one position off. Why?',
        correct:
          '`é` takes two bytes in UTF-8, so a name padded to 20 characters is 21 bytes; the layout must be measured and sliced in bytes, or use a single-byte encoding',
        wrong: [
          'UTF-8 cannot represent accented letters, so `é` is replaced by two question marks',
          'Fixed-width files must not contain spaces, so the padding shifted the fields',
          'Accented letters are sorted after Z, which moves the record in the file',
        ],
        why: 'UTF-8 uses one byte for ASCII and two to four for other characters. Fixed-width layouts count bytes, but a writer that pads to 20 characters produces 21 bytes for `José`, so every following field shifts by one. Writers and readers must agree on bytes (pad by byte length), or the file must use a single-byte code page. UTF-8 represents every Unicode character, and spaces are the normal padding in fixed-width files.',
      },
    ],
  ),
];
