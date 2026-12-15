import type { LessonSource } from '@pracstack/content-model';
import { doc, fragment, text } from '../helpers';

/*
 * Data storage at scale. Teaches with its own examples (a podcast platform, a
 * team chat app, a ride-hailing trip archive), never the questions' scenarios
 * or answers.
 */
export const dataStorageLesson: LessonSource = {
  skillId: 'sd-data-storage',
  version: 1,
  versions:
    'Technology-neutral; PostgreSQL 17, Apache Cassandra 5 and AWS services named as of 2026',
  summary:
    'Where data lives as a system grows: picking the right kind of store for each access pattern, adding replicas for reads, partitioning for size and write volume, and moving large or old data to cheaper storage.',
  introduction: [
    {
      kind: 'paragraph',
      text: 'Application servers are easy to multiply because they hold no state. The data tier is where scaling gets hard: data has to live somewhere, copies must agree closely enough, and moving it is slow. Most designs start with one relational database and change it in a predictable order, each step solving a specific limit and adding a specific cost.',
    },
    {
      kind: 'list',
      items: [
        'Slow queries: add the right indexes before anything else.',
        'Too many reads: add read replicas (and caches), and decide which reads may be slightly stale.',
        'Large files: move them to object storage and keep only references in the database.',
        'Old data nobody reads: partition by time and move or drop old partitions.',
        'Too much data or too many writes for one primary: shard, choosing the partition key with care.',
        'An access pattern the database serves badly (text search, huge append-only streams): add a store built for it.',
      ],
    },
    {
      kind: 'note',
      tone: 'tip',
      text: 'In a design interview, name the limit before the remedy. "The primary handles 3,000 writes per second and we expect 20,000" justifies sharding; "it needs to scale" does not.',
    },
  ],
  concepts: [
    {
      term: 'Kinds of data stores',
      text: 'Relational databases store rows in tables with a schema, joins, constraints and multi-row transactions. Key-value stores fetch a value by its key and little else, very fast. Document databases store self-describing records (usually JSON-like), good when each record is read whole and fields vary. Wide-column stores such as Cassandra spread huge, write-heavy datasets over many nodes and keep rows sorted within a partition. Search engines keep an inverted index for ranked full-text queries. Object storage keeps files of any size cheaply and durably.',
    },
    {
      term: 'Polyglot persistence',
      text: 'Large systems use several stores, each for the access pattern it serves best. One of them is the source of truth for each piece of data; the others (search indexes, caches, analytics copies) are derived from it, usually through a change stream, and can be rebuilt from it.',
    },
    {
      term: 'Indexes',
      text: 'An index is a separate sorted structure (usually a B-tree) that maps column values to rows, so a lookup reads a few pages instead of the whole table. A composite index on `(a, b)` helps queries that filter on `a`, or on `a` and then `b`, much like a phone book sorted by last name, then first name. Every index makes writes slower and takes disk space, so index for the queries you actually run.',
    },
    {
      term: 'Replication and lag',
      text: 'With single-leader replication, the primary accepts all writes and streams them to replicas, which serve reads. Asynchronous replication keeps writes fast, but replicas trail the primary by milliseconds to seconds (more under load), and a failover can lose the newest commits. Synchronous replication waits for a standby to confirm each commit: no loss on failover, but higher write latency.',
    },
    {
      term: 'Read-your-writes',
      text: 'A guarantee that after you change something, your own next read shows the change, even if other users may still see the old version briefly. Common techniques: read from the primary for a short window after a user writes, or remember the log position of the user’s last write and only use replicas that have reached it.',
    },
    {
      term: 'Vertical and horizontal partitioning',
      text: 'Vertical partitioning splits by columns or by feature: rarely used or bulky columns move to another table, or each service gets its own database. Horizontal partitioning splits by rows: each partition holds a subset of the rows with the same schema. When partitions live on different servers, horizontal partitioning is called sharding.',
    },
    {
      term: 'Partition keys: hash and range',
      text: 'The partition key decides where each row lives. Hash partitioning spreads keys evenly but scatters ranges, so "all rows between X and Y" must visit every partition. Range partitioning keeps neighboring keys together, which makes range scans cheap, but sends all writes for a growing key (a timestamp, a sequence) to the newest range. A key with few distinct values, or one value far more popular than the rest, creates hot partitions either way.',
    },
    {
      term: 'Consistent hashing',
      text: 'Nodes and keys are hashed onto the same ring, and each key belongs to the first node clockwise from it. Adding a node takes over only the keys between it and its predecessor, about 1/N of the total. Giving every physical node many positions (virtual nodes) evens out load and spreads a lost node’s keys over many survivors.',
    },
    {
      term: 'Denormalization',
      text: 'Storing a copy of data where it is read, to avoid a join or a second lookup. It is often necessary once data is sharded. The cost is that every copy must be updated (or allowed to go stale) when the original changes, so denormalize data that rarely changes, or data that should be frozen at the moment it was copied.',
    },
    {
      term: 'Object storage and tiering',
      text: 'Services such as Amazon S3 or Azure Blob Storage store files by key, cheaply and durably, and serve them over HTTP. The usual pattern keeps the file in object storage and a row in the database with its key, size, owner and other searchable facts. Storage classes or access tiers trade lower storage price for higher retrieval cost or delay, and lifecycle rules move or delete objects by age.',
    },
  ],
  syntax: [
    {
      title: 'Range partitioning by time in PostgreSQL',
      text: 'Declarative partitioning: queries see one table, while each month is stored separately and can be detached or dropped on its own.',
      code: fragment(
        'sql',
        `CREATE TABLE trip_events (
    trip_id     bigint      NOT NULL,
    occurred_at timestamptz NOT NULL,
    kind        text        NOT NULL,
    payload     jsonb
) PARTITION BY RANGE (occurred_at);

CREATE TABLE trip_events_2026_11 PARTITION OF trip_events
    FOR VALUES FROM ('2026-11-01') TO ('2026-12-01');

-- Later: take a month out of the table without deleting row by row.
ALTER TABLE trip_events DETACH PARTITION trip_events_2026_11;`,
      ),
    },
  ],
  examples: [
    {
      title: 'Choosing stores for a podcast platform',
      goal: 'A podcast platform hosts 3 million episodes. Listeners subscribe to shows, search for episodes, stream audio and resume where they stopped on any device.',
      code: text(`Data                         Store                      Why
----                         -----                      ---
Shows, episodes, subscribers relational (source of truth) relations, constraints, transactions
Audio files (30-150 MB)      object storage + CDN       large, immutable, streamed
Episode search               search index, fed by CDC   ranking, stemming, typo tolerance
Playback position            key-value, key = user+ep   one tiny read and write per pause
Listening history            wide-column, partition =   append-only, huge, read per user
                             (user, month)`),
      steps: [
        'The relational database owns the core entities, so subscriptions and show ownership stay consistent and reportable.',
        'Audio lives in object storage; the episode row stores only its object key, duration and size, and listeners download through the CDN.',
        'The search index is a derived copy, updated from the database’s change stream; if it breaks, it can be rebuilt from the source.',
        'Playback positions are written every few seconds and always read by the same composite key, a perfect fit for a key-value store.',
        'Listening history grows without limit and is only read per listener, so a wide-column store partitioned by listener and month keeps each partition bounded.',
      ],
    },
    {
      title: 'Picking a partition key for a team chat app',
      goal: 'A chat app stores 2 billion new messages a month. The main query is "the latest 50 messages in a channel, then older ones as the user scrolls".',
      code: text(`Candidate key             Result
-------------             ------
message_id (hashed)       even spread, but one channel's page touches every node
sent_at (range)           every new message lands on the newest partition
channel_id                one node per channel read; busy channels grow forever
(channel_id, week)        bounded partitions; a page reads one or two of them
  clustered by sent_at`),
      steps: [
        'Hashing message ids balances writes perfectly but turns every channel read into a scatter-gather across all nodes.',
        'A pure time range concentrates the entire write load on one partition at a time.',
        'Channel id matches the query, but a large company-wide channel becomes one ever-growing, hot partition.',
        'Adding a time bucket caps partition size and spreads a busy channel across many partitions, while a page of recent messages still reads one partition, sorted by time.',
      ],
    },
  ],
  mistakes: [
    {
      title: 'Sharding first',
      text: 'Sharding is the most expensive step: cross-shard queries, transactions and resharding become permanent work. A single well-indexed primary with replicas and caches handles a lot of traffic, so exhaust indexes, replicas, caching, archiving and a bigger machine first, and shard when the numbers show one primary cannot keep up.',
    },
    {
      title: 'Choosing a partition key without the queries',
      text: 'A key that spreads data evenly can still be wrong if every common query needs data from all partitions. List the main queries first, then pick the key that keeps each of them on one partition while staying evenly spread.',
    },
    {
      title: 'Forgetting that replicas lag',
      text: 'Code that writes to the primary and immediately reads from a replica works in testing, where lag is near zero, and fails under production load. Decide per read whether staleness is acceptable, and route the reads that need fresh data accordingly.',
    },
    {
      title: 'Treating NoSQL as schema-free',
      text: 'Document and wide-column stores do not enforce a schema, but the data still has one, now spread across application code. In wide-column stores, the table design follows the queries, so adding a new query pattern later can mean a new table and a backfill.',
    },
    {
      title: 'Keeping everything forever on the most expensive storage',
      text: 'Data that is never read still costs money and slows backups, restores and migrations. Agree on retention per kind of data early, then use time partitions, lifecycle rules and archive tiers to apply it automatically.',
    },
  ],
  patterns: [
    {
      title: 'Logical shards on physical servers',
      text: 'Split the data into many more partitions than you have servers and keep a routing map from partition to server. Growing the cluster then means moving whole partitions, one at a time, instead of rehashing every key.',
    },
    {
      title: 'Change data capture to feed derived stores',
      text: 'Stream committed changes from the source-of-truth database (its write-ahead log or binlog) into search indexes, caches and analytics stores. Each consumer can lag or be rebuilt without affecting writes.',
    },
  ],
  docs: [
    doc(
      'Data partitioning guidance (Azure Architecture Center)',
      'https://learn.microsoft.com/en-us/azure/architecture/best-practices/data-partitioning',
    ),
    doc(
      'Sharding pattern (Azure Architecture Center)',
      'https://learn.microsoft.com/en-us/azure/architecture/patterns/sharding',
    ),
    doc(
      'Table partitioning (PostgreSQL documentation)',
      'https://www.postgresql.org/docs/current/ddl-partitioning.html',
    ),
    doc(
      'High availability, load balancing, and replication (PostgreSQL documentation)',
      'https://www.postgresql.org/docs/current/high-availability.html',
    ),
    doc(
      'Designing partition keys to distribute your workload in DynamoDB',
      'https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/bp-partition-key-design.html',
    ),
    doc(
      'Managing the lifecycle of objects (Amazon S3)',
      'https://docs.aws.amazon.com/AmazonS3/latest/userguide/object-lifecycle-mgmt.html',
    ),
  ],
};
