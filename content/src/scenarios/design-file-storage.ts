import type { ScenarioSource } from '@pracstack/content-model';
import { plain, sql, text } from '../skill-mastery/helpers';
import { blanks, multiple, questionTask, single } from './builders';

const ID = 'design-file-storage';

export const designFileStorage: ScenarioSource = {
  id: ID,
  version: 1,
  title: 'Design a File Storage and Sync Service',
  summary:
    'Turn a beta that pushes whole files through its API servers into a cloud drive for 20 million users: chunked direct uploads, deduplication, delta sync, a change journal, conflicts, sharing, durability and cleanup.',
  difficulty: 'hard',
  estimatedMinutes: 50,
  technologies: ['System design', 'Object storage', 'CDN', 'Sharded database', 'Long polling'],
  relatedSkillIds: [
    'sd-interview-method',
    'sd-web-tier',
    'sd-caching',
    'sd-data-storage',
    'sd-consistency',
    'sd-messaging',
    'sd-reliability',
  ],
  context: [
    ...text(
      'Quillstone (a fictional maker of office and note-taking apps) is launching Quillstone Drive: a cloud drive with a desktop app that keeps a local folder in sync, mobile apps, a web view, and shared folders for families and small teams.',
      'Product’s launch targets are 20 million registered users with about 500 files each on average, an average file size of about 1 MB, and about 100 million file uploads a day (new files and new versions of existing ones). Most files are documents and photos, but video editors and designers keep project files of many gigabytes, and the largest supported file is 50 GB. At peak, about 12 million devices are online at once.',
      'The beta ran for three weeks with 2% of users. It worked, but it will not survive launch: large uploads fail and start again from zero, API servers run out of memory, folder listings slow to a crawl during upload peaks, and some edits silently disappeared. The beta’s upload path, metadata schema and sync client are below. Quillstone stores file contents in its own S3-compatible object storage cluster (which supports pre-signed URLs and lifecycle rules) spread over three data centers. You are redesigning the service in a design review; work through it in the order you would in a system design interview.',
    ),
    {
      kind: 'diagram',
      mermaid: `flowchart LR
  desktop["Desktop app, polls every 30 s"] --> lb["Load balancer"]
  mobile["Mobile and web apps"] --> lb
  lb --> api["API servers, 12 instances, whole files pass through"]
  api -->|"file rows"| db[("PostgreSQL, one primary")]
  api -->|"PUT whole file, overwrite in place"| obj[("Object storage cluster")]`,
      caption:
        'The beta architecture: desktop, mobile and web apps reach twelve API servers through a load balancer. Every upload and download streams through those servers, which write file rows to a single PostgreSQL primary and overwrite whole files in the object storage cluster. Desktop apps poll for changes every 30 seconds.',
    },
  ],
  requirements: [
    { kind: 'heading', text: 'Functional' },
    {
      kind: 'list',
      items: [
        'Upload and download files of any size up to 50 GB from desktop, mobile and web. An interrupted upload continues where it stopped.',
        'The desktop app keeps a local folder in sync on every device; a change made on one online device appears on the user’s other online devices within about 10 seconds.',
        'Devices can work offline and sync later. When two devices change the same file, no edit is lost.',
        'Version history: earlier versions of a file and deleted files can be restored for 30 days.',
        'Share a folder with other users as viewer or editor; removing someone takes effect immediately for new requests.',
      ],
    },
    { kind: 'heading', text: 'Non-functional' },
    {
      kind: 'list',
      items: [
        'Durability: a file whose upload has been confirmed is never lost or partly missing (target eleven nines a year).',
        'Metadata operations (list a folder, rename, share): 99.95% availability, under 200 ms at the 99th percentile.',
        'Upload throughput is limited by the user’s connection, not by Quillstone’s servers.',
        'Storage cost per stored gigabyte must fall well below the beta’s, which stored every version of every file in full, three times over.',
      ],
    },
  ],
  acceptanceCriteria: [
    'Estimates for files, stored bytes, upload rate, ingest bandwidth and chunk counts are correct.',
    'File contents travel directly between clients and object storage in resumable chunks; the API servers handle only metadata.',
    'Chunks are identified by content hashes, so unchanged chunks are neither uploaded nor stored twice, without letting a hash act as a key to someone else’s data.',
    'A file version becomes visible only after all of its chunks are durable, and unreferenced chunks are cleaned up safely.',
    'Devices sync from a server-side change journal with a cursor and learn about changes without constant polling; conflicting edits are kept as conflicted copies.',
    'Sharing is enforced by permission checks in the metadata service, downloads use short-lived signed URLs through a CDN, and the storage overhead of the durability scheme is computed correctly.',
  ],
  artifacts: [
    {
      id: 'beta-upload-path',
      title: 'Beta upload path and metrics',
      description: 'How the beta handles an upload, and what three weeks with 2% of users showed.',
      snippet: plain(`PUT /api/files/{path}            (body = the whole file)
  1. API server reads the entire request body into memory
  2. computes an MD5 checksum of the body
  3. PUT object "u/{ownerId}{path}" in object storage (overwrites the previous content)
  4. UPSERT INTO files (... size, modified_at = <device clock from header>)
  5. 200 OK
  (connection dropped at any point: the client starts again from byte 0)

Beta metrics, week 3 (2% of users, 12 API servers with 16 GB RAM and 10 Gbit/s each)
  peak upload traffic through the API tier           2.4 Gbit/s
  uploads larger than 1 GB that failed and restarted 31%
  API servers restarted after running out of memory  17 a day
  p99 of "list folder" during upload peaks           4,800 ms   (normally 90 ms)
  bytes uploaded per day                             2.1 TB
  bytes inside the parts of files that changed       about 0.3 TB
  typical home uplink of affected users              100 Mbit/s`),
    },
    {
      id: 'beta-schema',
      title: 'Beta metadata schema (PostgreSQL)',
      description: 'The two tables that hold all metadata in the beta.',
      snippet: sql(`CREATE TABLE files (
  id           BIGSERIAL PRIMARY KEY,
  owner_id     BIGINT NOT NULL,
  path         TEXT NOT NULL,            -- '/Projects/2027/teaser.mov'
  object_key   TEXT NOT NULL,            -- 'u/{owner_id}{path}', overwritten on every save
  size_bytes   BIGINT NOT NULL,
  modified_at  TIMESTAMPTZ NOT NULL,     -- taken from the uploading device's clock
  UNIQUE (owner_id, path)
);
-- a rename or move copies the object to its new key, then deletes the old one

CREATE TABLE shares (
  owner_id     BIGINT NOT NULL,
  path         TEXT NOT NULL,            -- shared folder path in the owner's tree
  shared_with  BIGINT NOT NULL,
  can_edit     BOOLEAN NOT NULL
);`),
    },
    {
      id: 'beta-sync-client',
      title: 'Beta desktop sync loop (simplified)',
      description: 'What every desktop app does while it is running.',
      snippet: plain(`every 30 seconds:
  changes = GET /api/files?modifiedSince={lastSync}     // lastSync = this device's clock
  for each change:
    download the whole file and overwrite the local copy
  for each local file modified after lastSync:
    PUT /api/files/{path} with the whole file           // the server keeps the last PUT
  lastSync = now()                                      // this device's clock again

// Beta logs: 99.6% of polls return no changes.`),
    },
  ],
  tasks: [
    questionTask(
      'clarify-requirements',
      'Clarify the requirements',
      multiple({
        id: `${ID}-clarify-requirements`,
        difficulty: 2,
        prompt:
          'Before sketching the architecture, which questions are worth settling with the interviewer (or Product) because the answers change the design? Select all that apply.',
        options: [
          {
            text: 'How large can a single file get, and what do typical file sizes and counts per user look like?',
            correct: true,
          },
          {
            text: 'Which UI toolkit will the desktop app be built with?',
            correct: false,
          },
          {
            text: 'Can several people edit files in a shared folder, and what should happen when two of them change the same file while offline?',
            correct: true,
          },
          {
            text: 'How long must old versions and deleted files stay restorable?',
            correct: true,
          },
          {
            text: 'How many worker threads each API server process should start',
            correct: false,
          },
        ],
        hint: 'Keep the questions whose answers would make you draw different boxes or pick a different data model.',
        why: 'The largest file decides whether uploads must be chunked and resumable (a 50 GB file cannot go up in one request), and typical sizes and counts drive the storage and metadata estimates. Multi-user editing and offline work decide how conflicts are detected and resolved. Retention of versions and deleted files decides how long chunks must be kept and therefore storage cost and garbage collection. The desktop UI toolkit does not change the server architecture, and a thread count is a tuning detail that follows from estimates you have not made yet.',
      }),
    ),
    questionTask(
      'capacity-estimates',
      'Estimate the scale',
      blanks({
        id: `${ID}-capacity-estimates`,
        difficulty: 3,
        prompt:
          'From the context: 20 million users with about 500 files each, files average 1 MB, 100 million uploads a day, the largest file is 50 GB, and chunks are 4 MB. Use decimal units (1 GB = 1,000 MB, 1 TB = 1,000 GB) and a 86,400-second day. Answer with plain numbers.',
        template: plain(`average uploads per second (nearest hundred):           {{blank:uploads}}
average upload bandwidth before any savings (Gbit/s):  {{blank:bandwidth}}
chunks in one 50 GB file:                              {{blank:chunks}}
file metadata at about 1 KB per file (TB):             {{blank:metadata}}`),
        accepted: {
          uploads: ['1200', '1,200', '~1200', '~1,200', '1157', '1,157', '1160', '1,160'],
          bandwidth: [
            '9',
            '~9',
            '9.3',
            '9.26',
            '9 Gbit/s',
            '9 gbit/s',
            '9 Gbps',
            '9 gbps',
            '9Gbps',
            '9gbps',
          ],
          chunks: ['12500', '12,500', '12 500', '~12500', '~12,500'],
          metadata: ['10', '~10', '10 TB', '10 tb', '10TB', '10tb'],
        },
        hint: 'Work from the daily totals to per-second figures, and remember a byte has 8 bits. For the metadata, start from the total number of files.',
        why: [
          {
            kind: 'list',
            items: [
              'Uploads: 100,000,000 / 86,400 s = 1,157 per second, about 1,200 on average (around 3,500 at a 3x peak).',
              'Bandwidth: 100 million uploads x 1 MB = 100 TB a day. 100,000,000,000,000 B / 86,400 s = about 1.16 GB/s, and 1.16 x 8 = 9.3 Gbit/s on average before delta sync or deduplication, so roughly 28 Gbit/s at peak. The beta already pushed 2.4 Gbit/s through twelve API servers at 2% of users.',
              'Chunks: 50 GB = 50,000 MB, and 50,000 / 4 = 12,500 chunks. At 32 bytes per SHA-256 hash, the list of hashes for that file is 400 KB.',
              'Metadata: 20 million x 500 = 10 billion files; 10 billion x 1 KB = 10 TB, before version history. That is too much for one PostgreSQL primary to serve comfortably, so the metadata store has to be partitioned. File contents are far bigger: 10 billion x 1 MB = 10 PB before deduplication and replication.',
            ],
          },
        ],
      }),
    ),
    questionTask(
      'upload-path',
      'Fix the upload path',
      single({
        id: `${ID}-upload-path`,
        difficulty: 4,
        prompt:
          'Look at the beta upload path and its metrics. Uploads must resume after an interruption, must not pass through the API servers, and must not give clients standing access to the storage cluster. Which design meets all of this?',
        correct:
          'The client hashes the file’s 4 MB chunks and sends the list to the metadata service, which checks permissions and replies with a short-lived pre-signed PUT URL for each chunk the server does not have yet; the client uploads those chunks to object storage in parallel, retries only chunks that failed, and then asks the metadata service to commit the new version',
        wrong: [
          'Keep streaming files through the API servers, but give them 256 GB of memory each and add servers until the 50 GB files fit and the upload peaks are absorbed',
          'Hand the client one pre-signed URL for the whole object and let it send the file in a single PUT, so the API servers are bypassed and the upload is one request',
          'Ship the desktop app with a long-lived storage access key that can write to the bucket, so clients can upload chunks whenever they like without asking the API first',
        ],
        hint: 'Check each design for what happens 49 GB into a 50 GB upload when the connection drops, and for who could misuse the access it hands out.',
        why: [
          ...text(
            'At 100 Mbit/s, a 50 GB upload takes 50,000,000,000 x 8 / 100,000,000 = 4,000 seconds, about 67 minutes, so interruptions are normal rather than rare. With 4 MB chunks a dropped connection costs at most the chunk in flight (4 MB, about a third of a second at that speed), and chunks the server already has are not sent at all. Pre-signed URLs let the bytes go straight to object storage while the metadata service still decides who may write what: each URL is limited to one object key, one method and a few minutes.',
            'More memory and more servers keep the API tier in the data path: listings still compete with file bytes for the same NICs and threads (the 4,800 ms p99), and every interruption still restarts at byte 0. A single PUT for the whole object bypasses the servers but is not resumable, and many object stores cap one PUT at 5 GB anyway. A long-lived key embedded in an app can be extracted by anyone who installs it, and it grants access to every user’s data.',
          ),
        ],
      }),
    ),
    questionTask(
      'chunking-dedup',
      'Chunk, hash and deduplicate',
      multiple({
        id: `${ID}-chunking-dedup`,
        difficulty: 4,
        prompt:
          'Each chunk is named by its SHA-256 hash, and the object store keeps one object per distinct hash. Which statements are correct? Select all that apply.',
        options: [
          {
            text: 'Chunks can be named by file path and position (such as /Photos/beach.jpg part 3) instead of a hash, and deduplication across files keeps working',
            correct: false,
          },
          {
            text: 'When a user edits 10 KB in the middle of a 2 GB project file, the client only has to upload the one or two 4 MB chunks around the edit instead of all 2 GB',
            correct: true,
          },
          {
            text: 'With fixed 4 MB boundaries, inserting a few bytes near the start of a file shifts every later boundary and changes nearly every chunk hash; content-defined chunking, which places boundaries with a rolling hash of the data, keeps most chunks unchanged',
            correct: true,
          },
          {
            text: 'If the server lets a client skip uploading any chunk that some other account already stored, a client that merely knows a hash can attach that content to its own files, so cross-account skipping needs a safeguard',
            correct: true,
          },
          {
            text: 'Smaller chunks are always better: 64 KB chunks would find more duplicates and cost nothing extra',
            correct: false,
          },
        ],
        hint: 'For each statement, ask what identifies a chunk and what changes when a file changes.',
        why: [
          ...text(
            'A content hash changes only when the bytes change, so an edit touches the chunk that contains it, or two if it crosses a boundary: 4 to 8 MB uploaded instead of 2,000 MB. The beta numbers point the same way: 2.1 TB uploaded a day, but only about 0.3 TB in changed parts of files, so delta sync alone cuts upload bytes about 7 times.',
            'Fixed boundaries are fragile against insertions; content-defined chunking finds boundaries from the data itself, so after an insertion the boundaries realign and only the chunks near the change differ. Trusting a bare hash across accounts turns the hash into a capability: a known attack on early sync services used it to fetch other people’s files. Safe choices are to skip uploads only for chunks already in the same account (deduplicating across accounts on the server side) or to require proof that the client holds the bytes. Path-based names describe where a chunk sits, not what it contains, so two identical files would never match. Chunk size is a trade-off: 64 KB chunks would give the 50 GB file 50,000,000,000 / 64,000 = 781,250 chunks to track instead of 12,500, multiplying metadata rows and requests.',
          ),
        ],
      }),
    ),
    questionTask(
      'commit-and-cleanup',
      'Keep metadata and chunks consistent',
      single({
        id: `${ID}-commit-and-cleanup`,
        difficulty: 5,
        prompt:
          'The metadata database and the object store cannot share a transaction. In what order should a new file version be written so that no device ever sees a version with missing content, and how should chunks that no version refers to be removed?',
        correct:
          'Upload the chunks first; at commit the metadata service confirms every listed chunk exists, then in one database transaction records the version with its chunk list and appends a journal entry. A background job later deletes chunks that no version references and that are older than a grace period of several days',
        wrong: [
          'Write the version row first so other devices see the file right away, then upload the chunks; devices that try to download early simply retry until the chunks arrive',
          'Commit metadata after the chunks, and delete each chunk the moment no committed version refers to it, so storage never holds an unused byte',
          'Wrap the chunk uploads and the metadata insert in a two-phase commit between the database and the object store, so both always succeed or fail together',
        ],
        hint: 'Think about a device that reads the journal halfway through an upload, and about a chunk that was uploaded a second ago for a commit that has not arrived yet.',
        why: [
          ...text(
            'Chunks are immutable and named by their hashes, so writing them first is harmless: until the commit, nothing points at them. The commit is the single moment the new version appears, and because it happens in one metadata transaction (version row, chunk references, journal entry), any device that sees the version can fetch all its chunks. If the client crashes before committing, the only cost is some orphaned chunks.',
            'Those orphans, and chunks of versions older than the 30-day history, are removed by a mark-and-sweep job: it lists chunks no committed version references and deletes only those older than the grace period. Deleting at the moment the last reference disappears races with uploads in progress (their chunks have no references yet) and with deduplication (a new commit may be about to reuse that hash). Writing metadata first publishes files whose content may never arrive, for example when a laptop closes mid-upload. Object stores do not take part in two-phase commit, and coordinating 12,500 chunk writes with a database transaction would hold locks for over an hour.',
          ),
        ],
      }),
    ),
    questionTask(
      'sync-protocol',
      'Design the sync protocol',
      multiple({
        id: `${ID}-sync-protocol`,
        difficulty: 4,
        prompt:
          'The beta client asks for files modified since its own clock’s last sync time, every 30 seconds. At launch about 12 million devices are online at peak. Which statements about the replacement are correct? Select all that apply.',
        options: [
          {
            text: 'Each device should keep a cursor into a server-side change journal (an increasing sequence number per namespace, such as a user’s root folder or a shared folder) and ask for the entries after it, instead of comparing timestamps',
            correct: true,
          },
          {
            text: 'Polling every 30 seconds at launch means about 400,000 requests a second, nearly all of them returning nothing; a long-poll or push connection that says "this namespace changed" removes most of that load',
            correct: true,
          },
          {
            text: 'Device timestamps are safe for the modifiedSince query once every device synchronizes its clock with NTP, so the beta’s approach can stay',
            correct: false,
          },
          {
            text: 'The notification only signals that something changed; the device then reads the journal from its cursor, so a lost notification delays a sync but loses no change',
            correct: true,
          },
          {
            text: 'Send the full content of every changed file through the notification connection, so devices never need to call the metadata service or object storage',
            correct: false,
          },
        ],
        hint: 'Work out the polling load from the numbers given, and ask what a device that was asleep or offline needs in order to catch up exactly.',
        why: [
          ...text(
            'A journal sequence number is assigned by the server at commit, so it orders changes exactly as they became visible; a device that stores the last number it applied can catch up after a minute or a month and never misses or repeats an entry. Timestamps fail even with good clocks: an offline device uploads hours later with old modification times, and a transaction that started earlier can commit after one that started later, so a "since" query skips it. NTP narrows clock skew but fixes neither problem.',
            'Polling cost: 12,000,000 devices / 30 s = 400,000 requests a second, and the beta logs show 99.6% of polls find nothing. Holding one long-poll (or WebSocket) per device and answering it only when a namespace the device follows changes turns that into work proportional to actual changes, and gets a change to other devices in about a second instead of up to 30. Keeping the notification tiny and fetching from the journal makes the channel lossy-safe; a slow periodic poll stays as a fallback. Pushing file contents over that channel would send gigabytes to devices that may not want them yet and bypass chunk deduplication.',
          ),
        ],
      }),
    ),
    questionTask(
      'conflicts',
      'Handle conflicting edits',
      single({
        id: `${ID}-conflicts`,
        difficulty: 3,
        prompt:
          'Ana edits budget.xlsx on her laptop on a train with no connection. Meanwhile her colleague edits the same file in their shared folder, and that version syncs. When Ana reconnects, what should happen?',
        correct:
          'Each commit names the version it was based on; the server rejects Ana’s commit because the file has moved on, and her app saves her version next to the other as a conflicted copy (for example "budget (Ana’s laptop conflicted copy).xlsx"), while version history keeps both',
        wrong: [
          'The server keeps whichever version has the later modification time on its device, as the beta does, and discards the other',
          'Lock a file on every device as soon as someone opens it, so two people can never edit it at the same time',
          'The server merges the two versions byte by byte, keeping the bytes that each edit changed',
        ],
        hint: 'The requirement says no edit is lost. Check each option against an offline device and a binary file format.',
        why: 'Sending the base version with each commit is optimistic concurrency control: the server accepts a commit only if the file’s current version is the one the client started from, otherwise it reports a conflict instead of overwriting. Keeping both versions as visible files lets the people involved merge them with the right app, and history means nothing is lost even if someone deletes a copy. Last writer wins silently drops one person’s work, which is the "disappearing edits" from the beta, and device clocks make it arbitrary. Locks cannot be acquired by a device that is offline, and an app that crashes leaves files locked. Byte-level merges corrupt structured files such as spreadsheets, images and archives; only formats with their own merge logic (for example plain text or the company’s own collaborative documents) can merge safely.',
      }),
    ),
    questionTask(
      'sharing-downloads',
      'Share files and serve downloads',
      multiple({
        id: `${ID}-sharing-downloads`,
        difficulty: 3,
        prompt:
          'Shared folders must respect viewer and editor roles, removing someone must take effect at once for new requests, and downloads should be fast worldwide. Which decisions are right? Select all that apply.',
        options: [
          {
            text: 'Keep each share as an access-control entry on the shared folder in the metadata service, and check it on every metadata request and before handing out any upload or download URL',
            correct: true,
          },
          {
            text: 'Make chunk URLs public and permanent, because a SHA-256 hash in the URL cannot be guessed',
            correct: false,
          },
          {
            text: 'Serve chunks through a CDN using signed URLs that expire after a few minutes; since chunks never change once written, edges can cache them safely',
            correct: true,
          },
          {
            text: 'When a folder is shared, copy its files into each recipient’s account, so that no permission check is ever needed',
            correct: false,
          },
          {
            text: 'Let lifecycle rules move chunks that nobody has read for 90 days to a cheaper cold storage tier, keeping their metadata where it is so folders still list instantly',
            correct: true,
          },
        ],
        hint: 'Ask where the decision "may this person read this file right now?" is made, and what happens to a link after a share is removed.',
        why: 'The metadata service is the one place that knows both the user and the folder, so access control lives there, and object storage and the CDN only honor what it signs. A signed URL valid for a few minutes limits the damage of a leaked link and means a removed member is cut off once their last URL expires, while the CDN serves popular chunks from the edge. Chunks are content-addressed, so a cached chunk is never stale. Tiering by last access lowers the cost of the large share of data that is rarely opened, at the price of a slower first read. A permanent public URL cannot be revoked and spreads with every forwarded link, and the same hash is known to every user who has the same file. Copying files on share multiplies storage and makes edits in the shared folder diverge between copies, and removing someone would mean finding and deleting their copy.',
      }),
    ),
    questionTask(
      'durability-overhead',
      'Compare replication and erasure coding',
      blanks({
        id: `${ID}-durability-overhead`,
        difficulty: 3,
        prompt:
          'After deduplication Quillstone expects about 8 PB of unique chunk data in the first year. The storage team compares keeping 3 full copies of every chunk with Reed-Solomon erasure coding that splits each chunk into 10 data fragments plus 4 parity fragments, all on different disks. Answer with plain numbers.',
        template: plain(`raw capacity with 3 full copies (PB):                {{blank:replicated}}
raw capacity with 10 data + 4 parity fragments (PB): {{blank:coded}}
extra capacity of the erasure-coded layout (%):      {{blank:overhead}}
disks a chunk can lose with 3 copies:                {{blank:replicaloss}}
fragments a chunk can lose with 10 + 4:              {{blank:codedloss}}`),
        accepted: {
          replicated: ['24', '~24', '24 PB', '24 pb', '24PB', '24pb'],
          coded: ['11.2', '~11.2', '11.2 PB', '11.2 pb', '11.2PB', '11.2pb'],
          overhead: ['40', '40%', '40 %', '40 percent'],
          replicaloss: ['2', 'two', 'Two'],
          codedloss: ['4', 'four', 'Four'],
        },
        hint: 'Count how many units are stored for every unit of data in each layout, and how many of them must survive to rebuild the data.',
        why: [
          {
            kind: 'list',
            items: [
              'Three copies store 3 units per unit of data: 8 x 3 = 24 PB raw, an overhead of 200%. Any one copy is enough, so 2 can be lost.',
              'Erasure coding stores 14 fragments, each a tenth of the chunk, so 14 / 10 = 1.4 units per unit: 8 x 1.4 = 11.2 PB raw, 40% extra. Any 10 of the 14 fragments rebuild the chunk, so 4 can be lost: more failures tolerated with less than half the raw capacity (12.8 PB saved).',
              'The price: reading or repairing a chunk touches 10 disks instead of 1, and encoding costs CPU. A common layout keeps fresh, hot data replicated for fast access and converts it to erasure-coded storage as it cools, with fragments spread over the three data centers so one site can be lost.',
            ],
          },
        ],
      }),
    ),
  ],
  limitations:
    'This case study is assessed by the structured questions only: each checks one design decision or estimate against a fixed answer. Your own free-form design (diagrams, data model, the trade-offs you would argue in an interview) is not graded. Sketch it first, then compare it with the model answer, which shows one good design among several reasonable ones.',
  modelAnswer: [
    { kind: 'heading', text: 'Scope' },
    ...text(
      'In scope: storing files up to 50 GB, keeping desktop folders in sync across devices, offline edits and conflicts, 30 days of versions and deleted files, shared folders with viewer and editor roles, and fast downloads. Out of scope for this round: real-time co-editing of documents, full-text search, the web UI, and billing.',
      'The central idea is to split the system in two. A metadata service owns everything small and transactional (namespaces, folders, files, versions, permissions, the change journal). A content store owns everything large and immutable (chunks named by their hashes). Clients move bytes directly to and from the content store; the servers only decide what may be moved.',
    ),
    { kind: 'heading', text: 'Estimates' },
    {
      kind: 'list',
      items: [
        'Files: 20 million users at roughly 500 each comes to 10 billion files. At around a kilobyte of metadata each that is about 10 TB, more with history, so the metadata store is sharded.',
        'Content: 10 billion files of about 1 MB is 10 PB logically. Deduplication and the fact that many versions share most chunks bring the unique data down; the storage team plans for 8 PB in year one.',
        'Uploads: 100 million a day is close to 1,160 per second on average and about 3,500 at a threefold peak. Moving whole files would mean about 100 TB a day, roughly 9.3 Gbit/s on average.',
        'Delta sync: the beta uploaded 2.1 TB a day but only about 0.3 TB of it had changed, so sending changed chunks only should shrink upload bytes about sevenfold.',
        'The largest file: 50,000 MB in 4 MB pieces is 12,500 chunks, with a 400 KB list of SHA-256 hashes. On a 100 Mbit/s uplink it takes about 67 minutes, so resuming matters.',
        'Notifications: about 12 million devices online at peak. The beta’s 30-second polling would cost 400,000 requests a second; held connections cost memory instead (at a few tens of KB each, a few hundred GB across a fleet of notification servers).',
      ],
    },
    { kind: 'heading', text: 'API' },
    {
      kind: 'code',
      code: `POST /api/uploads                    { namespaceId, path, size, baseVersion?, chunks: [sha256...] }
  200 { uploadId, missing: [{ hash, putUrl }] }      put URLs expire after 15 minutes
POST /api/uploads/{uploadId}/commit
  200 { fileId, version, journalSeq }
  409 Conflict  { currentVersion }                   baseVersion is no longer current
GET  /api/namespaces/{ns}/changes?cursor=18422&limit=500
  200 { entries: [...], cursor: 18922, hasMore }
GET  /api/notify?ns=a:18922,b:771     long poll, returns within 60 s or when a namespace moves on
GET  /api/files/{fileId}/download?version=7
  200 { chunks: [{ hash, url }] }                    CDN URLs signed for 5 minutes
POST /api/folders/{folderId}/members  { userId, role: viewer | editor }
GET  /api/files/{fileId}/versions     POST /api/files/{fileId}/restore { version }`,
    },
    { kind: 'heading', text: 'Data model' },
    {
      kind: 'code',
      code: `namespaces      ns_id, owner_id, kind (user root | shared folder)
members         ns_id, user_id, role (owner | editor | viewer), mount_path per user
files           ns_id, file_id, parent_id, name, current_version, deleted_at
versions        ns_id, file_id, version, size, chunk_hashes[], author_device, created_at
journal         ns_id, seq (increasing per namespace), file_id, op, version, at
chunks          hash (SHA-256), size, tier (hot | cold), created_at, last_read_at
devices         device_id, user_id, cursors (ns_id -> seq)
Partitioning: every table except chunks is sharded by ns_id; chunks by hash.`,
    },
    ...text(
      'Partitioning by namespace keeps a folder tree, its versions and its journal on one shard, so a commit is a local transaction and the journal sequence is a simple per-namespace counter. A shared folder is its own namespace, mounted into each member’s tree, so sharing never copies anything and a rename is one metadata row, not a copy of bytes. Very large team namespaces can get a shard of their own.',
    ),
    { kind: 'heading', text: 'Uploading a file' },
    {
      kind: 'diagram',
      mermaid: `sequenceDiagram
  participant C as Desktop app
  participant M as Metadata service
  participant O as Object storage
  participant N as Notification service
  participant D as Other device
  C->>C: split into 4 MB chunks, hash each with SHA-256
  C->>M: start upload with path, base version and chunk hashes
  M->>M: check edit permission, find hashes not stored yet
  M-->>C: upload id and a pre-signed PUT URL per missing chunk
  loop each missing chunk, several in parallel
    C->>O: PUT chunk with pre-signed URL
    O-->>C: 200 with checksum
  end
  C->>M: commit upload
  M->>O: confirm all listed chunks exist
  M->>M: one transaction for version row, chunk refs and journal entry
  M-->>C: new version and journal sequence
  M-)N: namespace advanced
  N-)D: answer pending long poll
  D->>M: read journal after its cursor`,
      caption:
        'Sequence of an upload: the desktop app chunks and hashes the file and asks the metadata service to start an upload. The service checks permission and returns pre-signed URLs for chunks it lacks. The app uploads those chunks straight to object storage in parallel, then commits; the service confirms the chunks exist and records the version and a journal entry in one transaction. The notification service then wakes the long poll of another device, which reads the journal from its cursor.',
    },
    ...text(
      'A commit checks that the base version the client sent is still current; if another device committed first, the service returns 409 and the client keeps its edit as a conflicted copy named after the device and date. Both versions stay in history. Because a commit is the only way a version becomes visible, a half-finished upload is invisible and harmless; the client keeps its upload id and the list of chunks already sent, so after a crash or a train tunnel it asks again which hashes are missing and carries on.',
      'Chunk boundaries are content-defined (a rolling hash with an average of 4 MB, a minimum of 1 MB and a maximum of 8 MB), so inserting data early in a large file leaves later chunks intact. Upload skipping is limited to chunks the same account already holds; deduplication across accounts happens on the storage side after the bytes have arrived, so a hash on its own never grants access.',
    ),
    { kind: 'heading', text: 'Sync' },
    ...text(
      'Each device stores, per namespace it can see, the journal sequence it has applied. It holds one long poll to the notification service listing those namespaces and cursors. Commits publish "namespace X is now at sequence N" to a change stream, the notification service answers the polls that are behind, and the device pulls the journal entries, then downloads only the chunks it does not have locally. Mobile apps, which should not hold connections in the background, get a platform push notification instead and sync on open.',
      'Notifications carry no data, so losing one only delays a sync. Devices also poll every few minutes as a safety net, and a device that comes back after weeks simply reads the journal from its cursor. If its cursor is older than the journal’s retention, it falls back to a full listing compared with its local state.',
    ),
    { kind: 'heading', text: 'Sharing and downloads' },
    ...text(
      'Every metadata call resolves the caller’s role on the namespace (cached for seconds, invalidated when membership changes) before it lists, commits or signs anything. Downloads return a list of chunk URLs on the CDN, each signed for a few minutes; the CDN fetches misses from object storage. Chunks never change once written, so edges can cache them as long as they like without any invalidation, and removing a member stops new URLs at once while old ones die within minutes.',
    ),
    { kind: 'heading', text: 'Consistency and garbage collection' },
    ...text(
      'The order is always chunks first, metadata second, so a committed version never points at a missing chunk. Garbage collection runs the other way: a daily job marks every hash referenced by a version still inside the 30-day history and sweeps chunks that are unmarked and older than a seven-day grace period. The grace period protects uploads in progress and commits that are about to reuse a hash. Deletion is logged and delayed one more day so a bug in the marking phase can be caught before data is gone.',
    ),
    { kind: 'heading', text: 'Durability and cost' },
    {
      kind: 'list',
      items: [
        'New chunks are written as three copies in three data centers, so an upload is acknowledged quickly and fresh data reads fast.',
        'After a few days, chunks are re-encoded as 10 data and 4 parity fragments spread across sites. Eight petabytes then need about 11.2 PB of raw disk instead of 24 PB, and any four fragments can be lost.',
        'Each chunk’s hash doubles as an end-to-end checksum: clients verify downloads, and a background scrubber rereads stored fragments and repairs silent corruption.',
        'A lifecycle rule moves chunks unread for 90 days to a cold tier on dense, cheaper disks; metadata stays hot, so folders list instantly and only opening a cold file is slower.',
      ],
    },
    { kind: 'heading', text: 'Final architecture' },
    {
      kind: 'diagram',
      mermaid: `flowchart LR
  clients["Desktop, mobile and web clients"] --> lb["Load balancer"]
  lb --> meta["Metadata service, stateless"]
  meta --> db[("Metadata DB, sharded by namespace")]
  clients -->|"chunk uploads, pre-signed URLs"| obj[("Object storage, chunks by hash")]
  clients -->|"chunk downloads, signed URLs"| cdn["CDN"]
  cdn --> obj
  clients -->|"long poll"| notify["Notification service"]
  db -->|"journal changes"| stream["Change stream"]
  stream --> notify
  meta --> obj
  gc["Garbage collector"] --> db
  gc --> obj
  obj -->|"unread for 90 days"| cold[("Cold tier")]`,
      caption:
        'Final architecture: clients call a stateless metadata service through a load balancer; it keeps namespaces, versions, permissions and the change journal in a database sharded by namespace. Clients upload chunks directly to object storage with pre-signed URLs and download them through a CDN with signed URLs. Journal changes flow through a change stream to a notification service that answers the clients’ long polls. A garbage collector compares database references with stored chunks, and chunks unread for 90 days move to a cold tier.',
    },
    { kind: 'heading', text: 'Trade-offs' },
    {
      kind: 'list',
      items: [
        'Content addressing makes deduplication, delta sync and CDN caching nearly free, but deletion becomes a garbage-collection problem instead of a simple delete.',
        'Direct uploads take the bytes off the API tier, at the cost of a commit step and a short window where uploaded chunks exist without any version pointing at them.',
        'Sharding metadata by namespace makes commits and journals local, but moving a file between two namespaces is a cross-shard operation (handled as a copy of the version row plus a delete, both recorded in the journals).',
        'Conflicted copies never lose work but leave merging to people; only formats with their own merge logic can do better.',
        'Erasure coding cuts raw capacity by more than half compared with three copies, but slows repair and cold reads, which is why fresh data stays replicated for a few days.',
        'Signed URLs that live for minutes mean a removed member can finish a download already started; shorter lifetimes would add signing load and break slow downloads.',
      ],
    },
    { kind: 'heading', text: 'What I would do at 10x' },
    ...text(
      'At 200 million users the service would hold about 100 billion files and about 100 TB of metadata, take around 11,600 uploads a second on average, and keep about 120 million devices connected at peak.',
    ),
    {
      kind: 'list',
      items: [
        'Run the metadata service in several regions with each namespace homed in one region, close to most of its members; cross-region members pay extra latency on commits only.',
        'Scale the notification tier horizontally by device id, with the change stream partitioned by namespace so each server subscribes only to namespaces its devices follow.',
        'Add regional upload endpoints that write to the nearest data center and replicate asynchronously, since chunks are immutable and conflicts are impossible at that level.',
        'Revisit the cold tier: with tens of petabytes, a cheaper archival layer for files untouched for a year becomes worth its slower restores.',
      ],
    },
  ],
  designRound: {
    minutes: 45,
    prompt: [
      ...text(
        'Design a cloud drive like the one in this case study: people store files, keep a folder in sync across their desktop and mobile devices, and share folders with others.',
        'Assume about 20 million users with around 500 files each, files of about 1 MB on average but up to 50 GB, and about 100 million uploads a day. Walk me through your design, and tell me what you would ask before you start.',
      ),
    ],
    plan: [
      { phase: 'Clarify requirements and scope', minutes: 5 },
      { phase: 'Estimate storage, traffic and metadata size', minutes: 5 },
      { phase: 'API and data model', minutes: 8 },
      { phase: 'High-level design and the upload path', minutes: 12 },
      { phase: 'Sync, conflicts and sharing', minutes: 10 },
      { phase: 'Durability, cost, failures and wrap-up', minutes: 5 },
    ],
    rubric: [
      {
        criterion: 'Requirements and estimates',
        lookFor: [
          'Asks about maximum file size, offline editing, sharing roles and how long versions are kept before designing.',
          'Derives about 10 billion files, about 10 PB of logical content and about 10 TB of metadata.',
          'Converts 100 million uploads a day into about 1,200 a second and about 9 Gbit/s of whole-file traffic.',
          'Counts 12,500 chunks for a 50 GB file at 4 MB and notes the hour-long upload on a home connection.',
        ],
      },
      {
        criterion: 'Metadata separated from content',
        lookFor: [
          'Keeps file trees, versions, permissions and the journal in a metadata store, and file bytes in object storage.',
          'Partitions metadata by user or shared-folder namespace and explains why.',
          'Treats renames and moves as metadata changes that copy no bytes.',
        ],
      },
      {
        criterion: 'Upload path, chunking and deduplication',
        lookFor: [
          'Uploads chunks straight to object storage with short-lived pre-signed URLs, so app servers never carry file bytes.',
          'Makes uploads resumable per chunk and sends only chunks the server lacks (delta sync).',
          'Names chunks by content hash, mentions content-defined chunking, and does not let a bare hash grant access across accounts.',
        ],
      },
      {
        criterion: 'Consistency and cleanup',
        lookFor: [
          'Commits the version in metadata only after every chunk is stored, in one transaction with the journal entry.',
          'Removes unreferenced chunks with a background job and a grace period, not at the moment references drop to zero.',
        ],
      },
      {
        criterion: 'Sync protocol and conflicts',
        lookFor: [
          'Uses a server-assigned journal sequence as each device’s cursor instead of device timestamps.',
          'Replaces fixed-interval polling with long polling or push, with a slow poll as a fallback.',
          'Detects conflicts with the base version and keeps the losing edit as a conflicted copy plus version history.',
        ],
      },
      {
        criterion: 'Sharing, downloads and durability',
        lookFor: [
          'Checks permissions in the metadata service before issuing any signed URL, and serves chunks through a CDN with short-lived URLs.',
          'Compares three copies (3x, 200% extra) with erasure coding such as 10 + 4 (1.4x, 40% extra) and explains the trade-off.',
          'Moves rarely read chunks to a cheaper tier while keeping metadata hot.',
        ],
      },
    ],
  },
};
