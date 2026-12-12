import type { QuestionSource } from '@pracstack/content-model';
import { scenarioFamily, selectFamily } from '../engineering/builders';

/*
 * Data storage at scale: choosing a kind of data store, indexing, read
 * replicas and replication lag, partitioning and sharding (keys, hot
 * partitions, consistent hashing, resharding), cross-shard queries,
 * denormalization, object storage for blobs, and retention and tiering.
 * Reviewed by hand.
 */

export const dataStorageFamilies: readonly QuestionSource[] = [
  // ------------------------------------------------ Choosing a data store
  ...scenarioFamily(
    'sd-store-choice',
    2,
    'Start from the access pattern: how the data is looked up, how much of it is written, and which guarantees the business needs.',
    [
      {
        key: 'relational',
        difficulty: 1,
        question:
          'A payments service records orders, line items and payments. A payment and the order status it changes must be saved together or not at all, and finance runs ad hoc reports joining these tables. Which kind of store fits best?',
        correct: 'A relational database such as PostgreSQL',
        wrong: [
          'A key-value store such as Redis',
          'Object storage such as Amazon S3',
          'A search index such as OpenSearch',
        ],
        why: 'Related records, multi-row ACID transactions and flexible joins for reporting are exactly what relational databases are built for. A key-value store looks data up by key only, object storage holds whole files, and a search index is a secondary copy optimized for text search, not the system of record for money.',
      },
      {
        key: 'key-value',
        difficulty: 1,
        question:
          'Every API request looks up a session by its random session id, about 50,000 times per second. Sessions are never queried any other way and expire after 30 minutes of inactivity. Which kind of store fits best?',
        correct: 'A key-value store with expiry, such as Redis or DynamoDB with a TTL attribute',
        wrong: [
          'A relational database with a join between sessions and users on every request',
          'A search index, so sessions can be found by any field',
          'Object storage, with one file per session',
        ],
        why: 'A single lookup by a known key, at high volume, with automatic expiry is the core use case of a key-value store. Joins and search features add cost the access pattern never uses, and object storage has far higher per-request latency than an in-memory or key-value store.',
      },
      {
        key: 'search',
        question:
          'Users of a job board want to type "senior pyhton developer berlin" and get relevant postings ranked by how well they match, despite the typo. The postings live in PostgreSQL. What is the usual design?',
        correct:
          'Keep PostgreSQL as the source of truth and copy postings into a search index such as OpenSearch or Elasticsearch, which supports relevance ranking and fuzzy matching',
        wrong: [
          'Run `WHERE description LIKE \'%pyhton%\'` with a B-tree index on the description column',
          'Move all postings into a key-value store keyed by job title',
          'Store each posting as a file in object storage and scan the files for each search',
        ],
        why: 'Search engines build an inverted index (term to documents), score results by relevance, and tolerate typos with fuzzy queries. A B-tree index cannot serve a pattern with a leading wildcard, so the LIKE query scans every row and still finds nothing for the typo. The index is fed from the database, which stays authoritative.',
      },
      {
        key: 'wide-column',
        difficulty: 3,
        question:
          'Two million sensors each send a reading every 10 seconds (200,000 writes per second). Readings are never updated, and the only query is "readings for one sensor in a time range". Which data model fits best?',
        correct:
          'A wide-column store such as Apache Cassandra, partitioned by sensor (and day) and sorted by timestamp within each partition',
        wrong: [
          'A single relational table with foreign keys to a sensors table, on one primary server',
          'A document store with one document per sensor that grows with every reading',
          'A graph database with an edge between consecutive readings',
        ],
        why: 'Wide-column stores spread partitions over many nodes and are optimized for high write volume, and clustering columns keep each partition sorted, so a time-range read for one sensor is one sequential read. One relational primary would have to absorb every write. A document that grows forever hits document size limits (16 MB in MongoDB), and nothing in the queries needs a graph.',
      },
    ],
  ),
  ...selectFamily(
    'sd-store-choice-select',
    3,
    'Each kind of store is very good at some access patterns and poor at others; none is better at everything.',
    [
      {
        key: 'facts',
        question: 'Which statements about kinds of data stores are true?',
        right: [
          'A document database suits records whose attributes vary from one record to the next, such as products in different categories',
          'Relational databases can enforce constraints such as foreign keys and uniqueness across tables',
          'A key-value store answers lookups by key quickly, but finding items by another attribute needs a secondary index or a full scan',
        ],
        wrong: [
          'NoSQL databases cannot run transactions of any kind',
          'Relational databases cannot be scaled beyond a single server',
        ],
        why: 'Documents carry their own structure, so varied attributes need no schema change. Constraints across tables are a core relational feature. Key-value stores are fast because they only know the key. Many NoSQL databases support transactions (MongoDB and DynamoDB both offer multi-item transactions), and relational databases scale out with read replicas and sharding (for example Citus for PostgreSQL or Vitess for MySQL).',
      },
    ],
  ),

  // ------------------------------------------------------------ Indexing
  ...scenarioFamily(
    'sd-db-indexing',
    3,
    'An index is a sorted copy of some columns that lets the database find rows without reading the whole table, and it must be kept up to date on every write.',
    [
      {
        key: 'missing-index',
        difficulty: 2,
        question:
          'Sign-in runs `SELECT * FROM users WHERE email = ?` on a table of 40 million users. Each sign-in takes two seconds, and the query plan shows a sequential scan. What is the fix?',
        correct: 'Add an index on `email` (a unique index, since emails identify users)',
        wrong: [
          'Add a read replica and send sign-in queries to it',
          'Cache every user row in memory on the application servers',
          'Add an index on the `id` primary key column',
        ],
        why: 'Without an index on the filtered column, the database reads all 40 million rows for every sign-in. A B-tree index finds the row in a handful of page reads. A replica would scan just as slowly, caching every user is wasteful and still needs a lookup by email, and the primary key already has an index that this query does not use.',
      },
      {
        key: 'write-cost',
        question:
          'An events table has 14 indexes, added over the years for reports. Inserts have become slow and the indexes take more disk than the table. What explains this, and what helps?',
        correct:
          'Every insert must update all 14 indexes; find indexes that queries no longer use and drop them',
        wrong: [
          'Indexes only cost anything on reads; the slow inserts come from the network',
          'The table needs more indexes so inserts can find free space faster',
          'Inserts are slow because the indexes were created in the wrong order',
        ],
        why: 'Indexes speed up reads at the cost of writes and storage: each insert adds an entry to every index. Unused indexes are pure cost. PostgreSQL, for example, reports how often each index is scanned in `pg_stat_user_indexes`, which shows candidates to remove.',
      },
      {
        key: 'composite-order',
        difficulty: 4,
        question:
          'An `orders` table has one composite index on `(customer_id, created_at)`. Which query does this index serve best?',
        correct:
          '`WHERE customer_id = ? ORDER BY created_at DESC LIMIT 20`',
        wrong: [
          '`WHERE created_at > now() - interval \'1 day\'` for all customers',
          '`WHERE status = \'shipped\'`',
          '`ORDER BY total DESC LIMIT 20`',
        ],
        why: 'A composite B-tree index is sorted by its first column, then by the second within each value of the first. Equality on `customer_id` jumps to one customer’s entries, which are already in `created_at` order, so the database reads just 20 index entries. A filter on `created_at` alone cannot use that order directly, and `status` and `total` are not in the index at all.',
      },
    ],
  ),

  // -------------------------------------------- Replication and replicas
  ...scenarioFamily(
    'sd-read-replicas',
    3,
    'A replica receives a copy of every write from the primary, usually a little later; it can serve reads but not take writes.',
    [
      {
        key: 'read-scaling',
        difficulty: 2,
        question:
          'A recipe site’s database serves 95% reads and 5% writes. The primary’s CPU is at 90%, almost all of it from read queries that can tolerate data a second old. What is the standard next step?',
        correct: 'Add read replicas and send those read queries to them',
        wrong: [
          'Shard the database by recipe id',
          'Switch to synchronous replication',
          'Move the writes to a separate database',
        ],
        why: 'Read replicas multiply read capacity, and readers that tolerate a little staleness are the ideal traffic to move. Sharding also adds capacity, but it is far more complex and aimed at write volume or data size, which are not the problem here. Synchronous replication adds write latency without adding read capacity.',
      },
      {
        key: 'writes-do-not-scale',
        question:
          'A logging database is limited by write throughput. The team adds four read replicas, and write throughput does not improve at all. Why?',
        correct:
          'All writes still go to the single primary, and every replica must apply every write too; scaling writes needs partitioning (sharding)',
        wrong: [
          'The replicas need a few days to warm up before they accept writes',
          'Replicas only help when replication is synchronous',
          'Four replicas are not enough; write throughput improves from about eight',
        ],
        why: 'In single-leader replication only the primary accepts writes, so its capacity is the write ceiling no matter how many replicas exist. Each replica repeats the same writes, so replicas add read capacity and availability, not write capacity. Splitting the data so different servers own different writes is what raises the ceiling.',
      },
      {
        key: 'read-your-writes',
        difficulty: 4,
        question:
          'A user changes their display name and the page reloads showing the old name; a few seconds later the new name appears. Reads go to asynchronous replicas. What fixes this for the user who made the change?',
        correct:
          'Read-your-writes: for a short time after a user writes, read that user’s data from the primary, or from a replica that has caught up to the write’s position',
        wrong: [
          'Increase the number of replicas so each one is less busy',
          'Cache the profile page for a few minutes',
          'Send all reads for every user to the primary from now on',
        ],
        why: 'The reload hit a replica that had not yet applied the change: replication lag. Routing the writer’s own reads to the primary for a while (or waiting until a replica has reached the write’s log position) gives that user a consistent view while everyone else keeps reading from replicas. More replicas do not remove lag, caching makes stale reads last longer, and sending everything to the primary throws away the replicas.',
      },
      {
        key: 'async-failover',
        difficulty: 5,
        question:
          'The primary database crashes and a replica, replicating asynchronously, is promoted. Customers report that orders confirmed in the last few seconds before the crash are missing. What happened, and what would prevent it?',
        correct:
          'Those writes were acknowledged before reaching the replica and were lost with the primary; synchronous replication to at least one standby prevents this, at the cost of slower writes',
        wrong: [
          'The promoted replica has the orders but needs a full restart to show them',
          'The orders are in the replica’s cache and will appear once it expires',
          'Adding more asynchronous replicas would have guaranteed that one of them had the orders',
        ],
        why: 'With asynchronous replication, the primary confirms a commit before any replica has it, so a crash can lose the most recent acknowledged writes. Synchronous replication (in PostgreSQL, `synchronous_standby_names` with `synchronous_commit`) waits until a standby has the write, so a promoted standby has everything acknowledged. More asynchronous replicas can all lag in the same way.',
      },
    ],
  ),

  // ------------------------------------------------ Partitioning and keys
  ...scenarioFamily(
    'sd-partitioning',
    4,
    'A good partition key spreads data and traffic evenly and keeps the common queries on one partition.',
    [
      {
        key: 'vertical',
        difficulty: 2,
        question:
          'A `users` table is read constantly for name and email, but also holds a large `profile_html` column and a `preferences` blob that are rarely read. The team moves those two columns to a separate table with the same user id. What is this called?',
        correct: 'Vertical partitioning',
        wrong: ['Horizontal partitioning (sharding)', 'Denormalization', 'Replication'],
        why: 'Vertical partitioning splits a table by columns, so frequent queries read small rows and rarely used data lives elsewhere. Horizontal partitioning splits by rows (different users in different partitions). Denormalization copies data to avoid joins, and replication copies all of it to another server.',
      },
      {
        key: 'hash-vs-range',
        difficulty: 3,
        question:
          'Orders are sharded by ranges of their auto-incrementing id: ids 1 to 10 million on shard 1, the next 10 million on shard 2, and so on. The newest shard receives every new order while the others sit idle. What shard key spreads writes evenly?',
        correct: 'A hash of the order id (or of the customer id), so new orders land on all shards',
        wrong: [
          'Smaller ranges of the order id, such as one million ids per shard',
          'Ranges of the order date instead of the order id',
          'The order status, so pending and shipped orders are separated',
        ],
        why: 'Range partitioning on an ever-increasing value always sends new writes to the last range, however small the ranges are, and dates increase just the same. Hashing scatters consecutive ids across all shards. A status column has only a few values, so it can never spread load over many shards.',
      },
      {
        key: 'tenant-key',
        difficulty: 4,
        question:
          'A B2B project-management service stores data for 20,000 customer companies. Almost every query reads data of one company only. Which shard key fits best?',
        correct:
          'The company (tenant) id, so each query touches a single shard; very large tenants can get a shard of their own',
        wrong: [
          'The project id hashed, so projects spread evenly regardless of company',
          'The created-at date, so recent data is on the newest shards',
          'A random value per row, for the most even spread possible',
        ],
        why: 'The shard key should match the dominant query: with tenant id, one company’s data sits together and queries and transactions stay on one shard. Hashing by project or row spreads one company over many shards, so every company-level query becomes a cross-shard query. Date ranges concentrate all new writes on one shard.',
      },
      {
        key: 'celebrity',
        difficulty: 5,
        question:
          'A social network stores posts in a wide-column store partitioned by author id. Most authors are fine, but one celebrity’s partition receives a huge share of reads and writes and its nodes are overloaded. What is the usual fix in the data model?',
        correct:
          'Split that hot key further, for example partitioning the celebrity’s data by author id plus a bucket number or time window, so it spreads over several partitions',
        wrong: [
          'Add more nodes to the cluster, which divides each partition among them',
          'Switch from hash partitioning to range partitioning by author id',
          'Increase the replication factor so writes are spread over more replicas',
        ],
        why: 'Every row with the same partition key lives on the same nodes, so adding nodes never splits one partition, and range partitioning still keeps one author in one place. More replicas can share reads but every replica must still take every write. Adding a bucket or time window to the key (write sharding) turns one hot partition into many; readers then query and merge the buckets.',
      },
    ],
  ),

  // -------------------------------------- Consistent hashing and resharding
  ...scenarioFamily(
    'sd-consistent-hashing',
    5,
    'The goal when adding or removing servers is to move as little data as possible and keep load even.',
    [
      {
        key: 'modulo',
        difficulty: 4,
        question:
          'Keys are placed with `shard = hash(key) mod N`. Growing from 4 to 5 shards, roughly what share of the keys moves to a different shard, and what reduces it?',
        correct:
          'About 80%; consistent hashing moves only about a fifth of the keys, those taken over by the new shard',
        wrong: [
          'About 20%; modulo placement already moves only what the new shard needs',
          'About 50%; consistent hashing cannot do better',
          'None, as long as the hash function stays the same',
        ],
        why: 'A key stays put only if `hash mod 4` equals `hash mod 5`, which holds for 4 of every 20 hash values, so about 80% of keys move. On a consistent-hashing ring, each key belongs to the next node clockwise, so a new node takes over only part of the ring, roughly 1/N of the keys, and every other key stays where it was.',
      },
      {
        key: 'virtual-nodes',
        question:
          'A cache cluster uses consistent hashing with one position on the ring per server. Load is uneven, and when a server fails, its whole share lands on one neighbor, which then overloads. What fixes both problems?',
        correct:
          'Give each server many virtual nodes (positions) spread around the ring',
        wrong: [
          'Go back to `hash(key) mod N` placement',
          'Use a cryptographic hash such as SHA-256 instead of a faster one',
          'Order the servers on the ring by IP address',
        ],
        why: 'With one position each, a few servers own large arcs of the ring by chance, and a failed server’s arc goes entirely to its successor. With many virtual nodes per server, each server owns many small arcs, so shares even out, and a failed server’s arcs are taken over by many different servers. Cassandra (vnodes) and the original Amazon Dynamo design use this technique.',
      },
      {
        key: 'resharding',
        question:
          'A database sharded across 4 servers must grow to 8 without downtime. Which approach moves data most safely and simply, now and the next time?',
        correct:
          'Split the data into many more logical partitions than servers (say 1,024), map partitions to servers in a routing table, and move whole partitions: copy, catch up, then switch the route',
        wrong: [
          'Change the placement to `hash(key) mod 8` and restart all application servers at once',
          'Add 4 servers and send only new data to them, leaving existing rows where they are',
          'Stop writes, export everything, and reload it into an 8-server cluster',
        ],
        why: 'With fixed logical partitions, growing means moving some partitions to new servers and updating the routing table, one partition at a time and online; keys never change partition. Changing the modulo moves most keys at once. Leaving old data in place breaks lookups by key and leaves the old servers as full as before, and a full export and reload means downtime.',
      },
    ],
  ),

  // ------------------------------------- Cross-shard queries, denormalizing
  ...scenarioFamily(
    'sd-cross-shard',
    5,
    'Queries that include the shard key go to one shard; all others go to every shard.',
    [
      {
        key: 'scatter-gather',
        difficulty: 4,
        question:
          'Orders are sharded by customer id across 32 shards. A new dashboard shows the 10 largest orders placed today across all customers. What does each dashboard load cost, and what is the usual remedy if it is frequent?',
        correct:
          'It queries all 32 shards and merges the results, so it is as slow as the slowest shard; maintain the result separately, for example in an analytics store fed by a change stream',
        wrong: [
          'It queries one shard, chosen by hashing today’s date',
          'It queries all 32 shards, but this is free because they run in parallel',
          'It cannot be answered at all once data is sharded',
        ],
        why: 'Without the shard key in the filter, the router must ask every shard for its top 10 and merge them (scatter-gather). The shards work in parallel, but the response waits for the slowest one and every shard spends work on every call. Frequent cross-shard reports belong in a store built for them, fed from the shards.',
      },
      {
        key: 'cross-shard-join',
        question:
          'Orders are sharded by customer id; products are sharded by product id on different shards. The order-history page joins every order line to its product for the name and price paid, which now means calls to many shards per page. What fixes this?',
        correct:
          'Copy the product name and the price paid into each order line when the order is placed (denormalize)',
        wrong: [
          'Run a distributed join across all shards on every page view',
          'Shard products by customer id too',
          'Move the join into a database view on each shard',
        ],
        why: 'The order page needs the product as it was at purchase time anyway, so storing those fields in the order is both correct and fast: the page reads one shard. A distributed join pays the cross-shard cost on every view. Products are not owned by a customer, so sharding them by customer id makes no sense, and a view on one shard cannot see rows that live on another.',
      },
    ],
  ),
  ...selectFamily(
    'sd-sharding-select',
    5,
    'Sharding solves size and write volume, and gives up things a single database did for free.',
    [
      {
        key: 'costs',
        question: 'Which statements about a sharded database are true?',
        right: [
          'A transaction that changes rows on two shards needs a distributed protocol such as two-phase commit, or a design that avoids it',
          'A unique index on one shard cannot guarantee uniqueness across all shards for a column other than the shard key',
          'Each shard still needs its own replicas to survive a server failure',
        ],
        wrong: [
          'Every query becomes faster, whatever its filter',
          'Joins work across shards just as on a single database, at the same cost',
        ],
        why: 'Each shard is a separate database: its transactions, constraints and indexes see only its own rows, so cross-shard atomicity needs coordination and global uniqueness needs a separate mechanism (such as a lookup table or globally unique ids). Sharding does not replace replication. Queries without the shard key get slower, since they fan out, and cross-shard joins move data over the network.',
      },
    ],
  ),

  // -------------------------------------------- Blobs, retention, tiering
  ...scenarioFamily(
    'sd-blob-tiering',
    3,
    'Keep large files in object storage and their searchable facts in the database; keep each piece of data on the cheapest storage that still meets its access needs.',
    [
      {
        key: 'blobs-in-db',
        difficulty: 2,
        question:
          'A real-estate site stores listing photos (about 4 MB each) in a BLOB column of its relational database. The database has grown to 9 TB, backups take all night and replicas take days to rebuild. What is the standard design?',
        correct:
          'Store the photos in object storage such as Amazon S3, keep only their keys and metadata in the database, and serve them through a CDN',
        wrong: [
          'Compress the BLOB column and keep the photos in the database',
          'Move the photos to a key-value cache such as Redis',
          'Store the photos on the application servers’ local disks',
        ],
        why: 'Object storage is built for large immutable files: it is far cheaper per gigabyte, durable, and serves files directly or through a CDN. The database then holds small rows that back up and replicate quickly. Compressing JPEGs saves little, a cache is not durable storage, and local disks tie files to one server.',
      },
      {
        key: 'lifecycle',
        question:
          'Uploaded invoices (PDFs in Amazon S3) are read often for 30 days, rarely for a year, almost never after that, and must be deleted after 7 years. What is the simplest way to cut storage cost?',
        correct:
          'An S3 lifecycle configuration that moves objects to cheaper storage classes (such as Standard-IA, then a Glacier class) by age and expires them after 7 years',
        wrong: [
          'A nightly job that downloads old invoices and uploads them again with compression',
          'Keep everything in S3 Standard and delete invoices older than 30 days',
          'Move the invoices into the relational database after 30 days',
        ],
        why: 'Lifecycle rules apply transitions and expiration by object age automatically. Infrequent-access and archive classes cost less to store but more (or slower) to retrieve, which matches invoices that are rarely read. Deleting after 30 days breaks the retention requirement, and a database is a more expensive place for old files.',
      },
      {
        key: 'drop-partitions',
        difficulty: 5,
        question:
          'A PostgreSQL `page_views` table holds 3 billion rows; only the last 90 days are queried, and older data must be removed. A nightly `DELETE ... WHERE viewed_at < ...` runs for hours, bloats the table and slows everything. What is the better design?',
        correct:
          'Partition the table by month (declarative range partitioning on `viewed_at`) and detach or drop whole partitions as they age out, archiving them to object storage first if needed',
        wrong: [
          'Run the same `DELETE` every hour instead of nightly',
          'Add an index on `viewed_at` so the `DELETE` finds rows faster',
          'Replace the `DELETE` with `TRUNCATE page_views WHERE viewed_at < ...`',
        ],
        why: 'Dropping or detaching a partition removes a month of rows almost instantly, with no row-by-row deletes and no dead rows left for vacuum. Queries filtered on recent dates also skip old partitions (partition pruning). Smaller deletes or an index still delete billions of rows one by one, and `TRUNCATE` takes no `WHERE` clause: it empties the whole table.',
      },
    ],
  ),
];
