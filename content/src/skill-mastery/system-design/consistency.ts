import type { QuestionSource } from '@pracstack/content-model';
import { scenarioFamily, selectFamily } from '../engineering/builders';

/*
 * Consistency and distributed systems: CAP and PACELC, consistency models,
 * replication, quorums, conflict resolution, leader election and fencing,
 * distributed transactions (two-phase commit, sagas, the outbox), idempotency,
 * distributed locks, unique ID generation and clock skew. Reviewed by hand.
 */

export const consistencyFamilies: readonly QuestionSource[] = [
  // ------------------------------------------------ Consistency models
  ...scenarioFamily(
    'sd-consistency-models',
    2,
    'Replicas lag behind each other; each consistency model says which stale reads a client may or may not see.',
    [
      {
        key: 'eventual',
        difficulty: 1,
        question: 'What does eventual consistency promise?',
        correct:
          'If writes stop, all replicas converge to the same value after a while; until then, reads may return stale data',
        wrong: [
          'Every read returns the latest write once a fixed delay, such as one second, has passed',
          'Acknowledged writes survive even if every replica fails',
          'All reads are served by the leader, so they are never stale',
        ],
        why: 'Eventual consistency is a convergence guarantee only: replicas agree once updates stop arriving, with no bound on how long that takes and no promise about any single read. It says nothing about durability, and reading from the leader is a way to get stronger consistency, not what the term means.',
      },
      {
        key: 'cap',
        question:
          'A database is replicated across two data centers, and the network link between them fails. According to the CAP theorem, what must the database choose while the link is down?',
        correct:
          'Consistency (refuse or delay some requests so no one reads stale data) or availability (answer every request, possibly with stale data)',
        wrong: [
          'Consistency or partition tolerance: it gives up partition tolerance so the link keeps working',
          'Nothing: with at least three replicas it can stay both consistent and available',
          'Low latency or high throughput',
        ],
        why: 'Partitions happen whether or not you plan for them, so partition tolerance is not optional. CAP says that during a partition a replicated system cannot be both linearizable and available to every request; it must pick one. Adding replicas does not help when the replicas cannot talk to each other.',
      },
      {
        key: 'read-your-writes',
        question:
          'A user changes their display name and saves. The page reloads and still shows the old name; a few seconds later the new name appears. Reads are served by asynchronously updated replicas. Which guarantee is this user missing?',
        correct: 'Read-your-writes (read-after-write) consistency',
        wrong: ['Monotonic reads', 'Durability', 'Partition tolerance'],
        why: 'Read-your-writes promises that a user always sees their own updates. Here the reload hit a replica that had not received the write yet. Common fixes: read the user’s own data from the leader for a short time after they write, or wait until a replica has caught up to the user’s last write position. The user never saw the new name and then lost it, so monotonic reads are not what broke, and the write was not lost.',
      },
      {
        key: 'monotonic',
        difficulty: 3,
        question:
          'A user refreshes a discussion page twice. The first refresh shows a new reply from someone else; the second refresh no longer shows it; a minute later it is back. Each refresh may go to a different replica. Which guarantee is violated, and what is a common fix?',
        correct:
          'Monotonic reads; send each user’s reads to the same replica, for example by hashing the user id',
        wrong: [
          'Read-your-writes; send the user’s writes to every replica',
          'Durability; flush every write to disk on all replicas',
          'Partition tolerance; add a second network link between replicas',
        ],
        why: 'Monotonic reads promise that a user never sees time go backwards: after seeing a value, later reads do not return an older one. Reading from a more up-to-date replica and then a lagging one breaks it. Sticking each user to one replica fixes it. The reply was written by someone else, so read-your-writes is not involved, and nothing was lost.',
      },
      {
        key: 'pacelc',
        difficulty: 4,
        question: 'What does PACELC add to the CAP theorem?',
        correct:
          'Even when there is no partition, a replicated system trades latency against consistency',
        wrong: [
          'Without a partition, a system must choose between availability and partition tolerance',
          'During a partition, a system trades latency against durability',
          'Systems that are both consistent and available exist as long as the network is reliable, so partitions can be ignored',
        ],
        why: 'PACELC reads: if there is a Partition, choose Availability or Consistency; Else, choose Latency or Consistency. Waiting for replicas to confirm every write keeps them consistent but adds round trips on every request, partition or not. CAP alone says nothing about the normal case.',
      },
    ],
  ),
  ...selectFamily(
    'sd-consistency-needs',
    3,
    'Ask what goes wrong if the read is a few seconds old: if the answer is a wrong decision, not a stale display, it needs the source of truth.',
    [
      {
        key: 'strong-needed',
        question:
          'Which of these need a strongly consistent read, or an atomic check on the source of truth?',
        right: [
          'Making sure each username is registered only once',
          'Deciding whether the last seat on a flight can still be sold',
          'Granting a lease that only one worker may hold at a time',
        ],
        wrong: [
          'Showing how many likes a post has',
          'Showing a "last seen 5 minutes ago" label next to a contact',
        ],
        why: 'Uniqueness, the last unit of inventory and mutual exclusion are decisions: two clients reading stale data would both succeed, and the damage cannot be undone by waiting. Like counts and presence labels are displays; a slightly old value is harmless and corrects itself, so eventual consistency is fine.',
      },
    ],
  ),

  // -------------------------------------------------- Replication and quorums
  ...scenarioFamily(
    'sd-replication',
    3,
    'Replication keeps copies on several nodes; the design decides who accepts writes and how many copies must confirm them.',
    [
      {
        key: 'single-leader',
        difficulty: 1,
        question: 'How are writes handled in single-leader (leader-follower) replication?',
        correct:
          'All writes go to the leader, which sends its changes to the followers; followers can serve reads',
        wrong: [
          'Any replica accepts writes, and replicas merge their changes later',
          'Writes go to a follower first, which forwards them to the leader',
          'Each replica stores a different subset of the rows',
        ],
        why: 'One leader orders all writes, so replicas never disagree about which write came last. Accepting writes anywhere describes multi-leader or leaderless replication, and storing different subsets of rows on different nodes is partitioning (sharding), not replication.',
      },
      {
        key: 'quorum-overlap',
        difficulty: 2,
        question:
          'A leaderless store keeps N = 3 copies of each key. Writes wait for W = 2 replicas, and reads ask R = 2 replicas and keep the newest version. Why does a read see the latest acknowledged write?',
        correct:
          'R + W > N, so the replicas a read asks always include at least one replica that took the write',
        wrong: [
          'Because R equals W',
          'Because the reads are always sent to the leader',
          'Because N is an odd number',
        ],
        why: 'With 3 replicas, any 2 that took a write and any 2 that answer a read must share at least one node, and that node returns the new version. The overlap comes from R + W > N, not from R and W being equal (R = 1, W = 3 also overlaps) or from N being odd. Leaderless stores have no leader.',
      },
      {
        key: 'async-failover',
        question:
          'A leader replicates asynchronously. It acknowledges a write to the client, then crashes before sending the write to any follower. A follower is promoted to leader. What happens to that write?',
        correct:
          'It is lost: the new leader never received it, even though the client was told it succeeded',
        wrong: [
          'The new leader copies it from the old leader’s disk before accepting new writes',
          'Clients still see it, because acknowledged writes are always durable',
          'The load balancer replays it to the new leader',
        ],
        why: 'Asynchronous replication acknowledges before followers have the data, so a failover can lose the most recent writes. If the old leader comes back, its extra writes conflict with the new history and are usually discarded. Synchronous or semi-synchronous replication (wait for at least one follower) closes this gap at the cost of write latency.',
      },
      {
        key: 'multi-leader',
        question:
          'An app runs a leader in the US and one in Europe, and each region writes to its local leader; the leaders replicate to each other. What does this give, and what is the main cost?',
        correct:
          'Low-latency local writes that keep working if the other region is down; concurrent edits of the same record in both regions conflict and must be resolved',
        wrong: [
          'Writes become linearizable across both regions, at the cost of slower reads',
          'Replication lag disappears, so both regions always read the same data',
          'Conflicts cannot happen, because the database orders writes from both leaders',
        ],
        why: 'Each leader accepts writes without waiting for the other, which is fast and survives a region outage. The same independence means two users can change the same record at the same time in different regions, and neither leader knew; the system needs a conflict resolution strategy. Replication between the regions is asynchronous, so lag remains.',
      },
      {
        key: 'quorum-numbers',
        difficulty: 4,
        question:
          'A leaderless store keeps N = 5 copies. Which settings make every read overlap the latest write, while both reads and writes keep working with two replicas down?',
        correct: 'W = 3, R = 3',
        wrong: ['W = 2, R = 3', 'W = 5, R = 1', 'W = 1, R = 1'],
        why: 'W = 3, R = 3 gives R + W = 6 > 5, and 3 of the remaining 3 replicas can still answer. W = 2, R = 3 sums to 5, which is not greater than N, so a read can miss the write. W = 5, R = 1 overlaps, but a write fails as soon as one replica is down. W = 1, R = 1 tolerates failures but gives no overlap.',
      },
    ],
  ),

  // ------------------------------------------------- Conflicts and clocks
  ...scenarioFamily(
    'sd-conflict-resolution',
    4,
    'Wall clocks on different machines disagree, so "latest" by timestamp is not the same as "happened last".',
    [
      {
        key: 'lww-loss',
        difficulty: 3,
        question:
          'Two replicas accept concurrent writes to the same shopping cart: one adds a book, the other adds a lamp. The store resolves conflicts with last-write-wins (LWW) on timestamps. What is the result?',
        correct: 'One of the two additions is silently discarded, although both were acknowledged',
        wrong: [
          'Both items end up in the cart, because last-write-wins merges the values',
          'The write with the earlier timestamp is kept',
          'The second write is rejected with a conflict error the client can retry',
        ],
        why: 'LWW keeps the value with the highest timestamp and throws the other away, with no error to anyone. That is fine for data where any one recent value will do, but it loses updates whenever writes are truly concurrent. A cart needs a merge (keep both additions), for example with a set CRDT or by keeping both versions and merging in the application.',
      },
      {
        key: 'clock-skew',
        question:
          'Node A’s clock runs 3 seconds ahead of node B’s. A client writes `x = 1` through A, then one second later writes `x = 2` through B. Conflicts are resolved by last-write-wins on each node’s wall-clock timestamp. What is the final value?',
        correct:
          '`x = 1`: the older write carries the larger timestamp, so the newer write is discarded',
        wrong: [
          '`x = 2`, because it was written later',
          'Both values, kept side by side as conflicting versions',
          'Neither: the write through B is rejected because the clocks disagree',
        ],
        why: 'A stamps its write about 3 seconds in the future, and B stamps the later write only 1 second after the real time of the first, so A’s timestamp is larger and wins. Clock skew silently reverses the order of writes, which is why timestamps from different machines cannot be trusted to order events closer together than the skew.',
      },
      {
        key: 'crdt-counter',
        question:
          'A view counter is incremented concurrently on several replicas, which sync with each other from time to time. Which design merges correctly without losing or double-counting increments?',
        correct:
          'A CRDT counter (G-Counter): each replica keeps one count per replica, merging takes the maximum of each entry, and the value is the sum',
        wrong: [
          'A single integer resolved with last-write-wins',
          'A single integer, where each replica sends its total and the receiver adds it to its own',
          'A single integer that each replica protects with its own local lock',
        ],
        why: 'Per-replica entries never conflict, because only one replica increments each entry, and taking the maximum makes merging the same state twice harmless. LWW loses increments made concurrently elsewhere; adding totals counts the same increments again on every sync; a local lock does nothing about other replicas.',
      },
      {
        key: 'version-vectors',
        difficulty: 5,
        question:
          'What can a store tell from version vectors that it cannot tell from last-write-wins timestamps?',
        correct:
          'Whether two writes were concurrent (neither saw the other) or one replaced the other knowingly, so real conflicts can be kept and merged instead of silently dropped',
        wrong: [
          'The exact wall-clock time at which each write happened',
          'Which replica has the most accurate clock',
          'How to merge any two values automatically, with no application logic',
        ],
        why: 'A version vector holds a counter per replica. If one vector is greater than or equal to the other in every entry, that write happened after the other and can replace it; otherwise the writes are concurrent and both must be kept as siblings. Version vectors capture causality, not time, and deciding how to merge siblings is still up to the application or a CRDT.',
      },
    ],
  ),

  // ----------------------------------------- Leader election and fencing
  ...scenarioFamily(
    'sd-leader-election',
    4,
    'Only a majority can elect a leader, and a node that was paused may not know it is no longer the leader.',
    [
      {
        key: 'split-brain',
        difficulty: 3,
        question:
          'A two-node database cluster fails over automatically. The network link between the nodes breaks; each decides the other is dead and promotes itself to primary, and both accept writes. What is this called, and what prevents it?',
        correct:
          'Split brain; require a majority (for example, three nodes, or two nodes plus a witness), so only the side that can reach a majority may act as primary',
        wrong: [
          'Clock skew; synchronize both nodes with NTP',
          'Split brain; shorten the heartbeat timeout so failover happens faster',
          'A cache stampede; add jitter to the failover timeout',
        ],
        why: 'With two nodes, neither can tell "the other node died" from "the link died", so each side may promote itself and the data diverges. A majority rule means at most one side can win: one node of two is not a majority, two of three are. Shorter timeouts make false failovers more likely, not less.',
      },
      {
        key: 'fencing',
        difficulty: 5,
        question:
          'A worker holds a 30-second lease that lets it write to a shared file. It stalls for 40 seconds in a garbage-collection pause; the lease expires and another worker gets it and writes. The first worker then resumes and writes too, still believing it holds the lease. What prevents the corruption?',
        correct:
          'Fencing tokens: each lease comes with a number that increases every time it is granted, and the storage rejects writes carrying a lower number than one it has already accepted',
        wrong: [
          'Have the worker check that its lease is still valid just before each write',
          'Make the lease longer than any pause could possibly last',
          'Store the lease in Redis instead of the database',
        ],
        why: 'A pause can happen between the check and the write, so checking first does not help, and no lease length bounds every pause (GC, swapping, a stopped VM). Fencing moves the decision to the storage: the second worker’s token is 34 and the first worker’s is 33, so the late write is refused. Where the lease is stored changes nothing.',
      },
    ],
  ),

  // ------------------------------------------- Distributed transactions
  ...scenarioFamily(
    'sd-distributed-transactions',
    4,
    'Across services there is no shared transaction: either coordinate a commit (and block when the coordinator fails) or make each step local and undoable.',
    [
      {
        key: 'saga',
        difficulty: 3,
        question:
          'Placing an order calls three services, each with its own database: reserve stock, charge the card, book shipping. They are coordinated as a saga. The card is declined after stock was reserved. What happens?',
        correct:
          'A compensating action undoes each step that completed; here the stock reservation is released',
        wrong: [
          'The stock database rolls back the reservation automatically, as in a local transaction',
          'The saga retries the payment until it succeeds',
          'Shipping is booked anyway and fixed later by hand',
        ],
        why: 'Each saga step is a local transaction that has already committed, so nothing rolls back by itself. A saga defines, for each step, a compensating action that semantically undoes it, and runs them in reverse order when a later step fails. Retrying a declined card forever never finishes.',
      },
      {
        key: 'two-phase-commit',
        question:
          'In two-phase commit, every participant has voted "yes" (prepared), and the coordinator crashes before sending its decision. What happens to the participants?',
        correct:
          'They must keep their locks and wait: they cannot safely commit or abort on their own until they learn the coordinator’s decision',
        wrong: [
          'They abort after a timeout, which is always safe',
          'They commit, because every participant voted yes',
          'The client retries the transaction, and the participants start over',
        ],
        why: 'After voting yes, a participant has promised to commit if told to, and the coordinator may already have told some participants to commit. A participant does not know whether everyone voted yes, so committing alone is unsafe, and aborting alone is unsafe too. This blocking, with locks held, is the main drawback of two-phase commit.',
      },
      {
        key: 'outbox',
        question:
          'A service saves an order to its database, then publishes an `OrderPlaced` event to a message broker. Occasionally the process crashes between the two steps, and other services never hear about the order. What is the standard fix?',
        correct:
          'A transactional outbox: insert the event into an outbox table in the same database transaction as the order, and have a separate relay publish outbox rows to the broker',
        wrong: [
          'Publish the event first, then save the order',
          'Wrap the publish in a try/catch block and retry it a few times',
          'Increase the broker’s replication factor',
        ],
        why: 'The order and the event must succeed or fail together, and one local transaction gives that. The relay retries until the broker confirms, so the event is published at least once. Publishing first just reverses the problem (an event for an order that was never saved), and in-process retries are lost with the process. Broker replication protects messages the broker already has.',
      },
      {
        key: 'saga-isolation',
        difficulty: 5,
        question:
          'Which ACID property does a saga not provide, compared with a single database transaction?',
        correct:
          'Isolation: other requests can see intermediate states, such as stock reserved for an order that is about to be canceled',
        wrong: [
          'Atomicity of each individual step',
          'Durability of committed steps',
          'A way to undo steps that already completed',
        ],
        why: 'Each step commits on its own, so its effects are visible before the saga finishes, and a compensation may later undo what someone already read. Designs handle this with countermeasures such as semantic locks (a "pending" status) or ordering steps so the riskiest ones go first. Every step is still an atomic, durable local transaction, and compensations are how a saga undoes completed steps.',
      },
    ],
  ),

  // ------------------------------------ Idempotency and distributed locks
  ...scenarioFamily(
    'sd-idempotency-locks',
    4,
    'Messages and retries can arrive twice, and a lock with an expiry can run out while its holder is still working.',
    [
      {
        key: 'exactly-once',
        difficulty: 3,
        question:
          'A payment consumer reads from a queue that delivers messages at least once, so some messages arrive twice. How do you get exactly-once effects?',
        correct:
          'Make the handler idempotent: record each processed message id in the same transaction as its effect, and skip ids that were already processed',
        wrong: [
          'Acknowledge each message before processing it',
          'Switch the queue to at-most-once delivery so duplicates cannot arrive',
          'Wait a few seconds before processing, so duplicates expire',
        ],
        why: 'Delivery can be retried, so duplicates are unavoidable; what can be exactly once is the effect. Storing the message id with the result, atomically, turns a redelivery into a no-op. Acknowledging first, or at-most-once delivery, avoids duplicates by losing messages when the consumer crashes, which is worse for payments.',
      },
      {
        key: 'lock-expiry',
        question:
          'A nightly job takes a Redis lock with `SET lock:report <random-token> NX PX 30000` so only one worker runs it. One night the job takes 45 seconds. What goes wrong?',
        correct:
          'The lock expires after 30 seconds while the job is still running, so another worker can acquire it and both run at once',
        wrong: [
          'The second worker’s `SET` blocks until the first worker finishes',
          'Redis extends the expiry automatically while the first worker stays connected',
          'Nothing: the key exists until the first worker deletes it',
        ],
        why: '`PX 30000` deletes the key after 30 seconds no matter what the holder is doing, and `NX` simply fails for other workers while the key exists; it never waits. Locks with expiries need either renewal while the work runs or work that is safe to run twice, plus fencing if overlapping writes would corrupt data.',
      },
    ],
  ),

  // ------------------------------------------------------- Unique IDs
  ...scenarioFamily(
    'sd-unique-ids',
    3,
    'Unique IDs without coordination come from randomness, or from a timestamp plus a worker id plus a counter.',
    [
      {
        key: 'snowflake',
        difficulty: 2,
        question: 'What makes up a Snowflake-style 64-bit ID?',
        correct: 'A millisecond timestamp, a worker (machine) id and a per-worker sequence number',
        wrong: [
          '122 random bits',
          'A hash of the row’s content',
          'The next value of a sequence in a central database',
        ],
        why: 'The timestamp in the high bits makes IDs roughly sortable by time, the worker id keeps different machines from colliding, and the sequence allows many IDs per millisecond on one worker; no coordination is needed per ID. 122 random bits describes a version 4 UUID, which is 128 bits long.',
      },
      {
        key: 'uuid-index',
        question:
          'A table with billions of rows uses random version 4 UUIDs as its primary key, and inserts slow down as it grows. What is the cause, and what keeps keys unique without coordination while fixing it?',
        correct:
          'Random keys land at random places in the index, so inserts touch pages all over it; time-ordered IDs such as UUIDv7 or Snowflake IDs insert near the end',
        wrong: [
          'Random UUIDs collide at that size; switch to longer random strings',
          'UUIDs have to be issued by a central server; generate them on each application server instead',
          'Use an auto-increment column on each database shard',
        ],
        why: 'In a B-tree index, random keys spread inserts over the whole index, so the working set no longer fits in memory and pages split everywhere. Time-ordered IDs append near the right edge. Version 4 collisions are negligible, UUIDs are generated locally already, and per-shard auto-increment values repeat across shards.',
      },
      {
        key: 'clock-backwards',
        difficulty: 5,
        question:
          'An NTP correction moves a Snowflake ID generator’s clock back by 2 seconds. What is the risk, and what should the generator do?',
        correct:
          'It may issue IDs it has already issued; it should detect the clock going backwards and wait (or refuse to issue IDs) until the clock passes the last timestamp it used',
        wrong: [
          'No risk: the sequence number keeps IDs unique whatever the clock does',
          'The new IDs are larger, which is harmless',
          'It should reset the sequence number to zero',
        ],
        why: 'Timestamp, worker id and sequence repeat when the same millisecond comes around twice, and the sequence restarts in each new millisecond. Generators therefore remember the last timestamp they used and stall or fail when the clock is behind it. IDs issued after the jump are smaller, not larger, and resetting the sequence makes repeats more likely.',
      },
    ],
  ),
];
