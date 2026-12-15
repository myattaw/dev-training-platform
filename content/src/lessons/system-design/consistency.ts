import type { LessonSource } from '@pracstack/content-model';
import { doc, fragment, text } from '../helpers';

/**
 * Consistency and distributed systems. Teaches with its own examples (a
 * sensor-readings store, a trip-booking saga, a members service that announces
 * sign-ups), never the questions' scenarios or answers.
 */
export const consistencyLesson: LessonSource = {
  skillId: 'sd-consistency',
  version: 1,
  versions: 'Technology-neutral; products and cloud services named as of 2026',
  summary:
    'What changes when data lives on several machines: which stale reads clients may see, how replicas agree or resolve conflicts, how to coordinate work across services without a shared transaction, and why clocks and locks cannot be trusted blindly.',
  introduction: [
    {
      kind: 'paragraph',
      text: 'On one machine, a write either happened or it did not, and every reader sees the same thing. Spread the data over several machines and three new facts appear. Messages between machines can be delayed or lost, so a node cannot tell a dead peer from a slow network. Clocks on different machines disagree. And any process can pause (for garbage collection, swapping or a frozen virtual machine) and wake up acting on old information. Every technique in this lesson exists to stay correct despite those three facts.',
    },
    {
      kind: 'list',
      items: [
        'Consistency models: which stale or out-of-order reads a client is allowed to see.',
        'Replication: who accepts writes, and how many copies must confirm them.',
        'Conflict resolution: what happens when two replicas accepted different writes to the same data.',
        'Coordination: electing one leader, and stopping a former leader from doing damage.',
        'Cross-service work: sagas, the outbox and idempotent handlers instead of one big transaction.',
        'Identity and time: generating unique IDs without a central counter, and living with clock skew.',
      ],
    },
    {
      kind: 'note',
      tone: 'tip',
      text: 'In an interview, decide consistency per operation, not per system. "Browsing the catalog can be eventually consistent; reserving the last unit cannot" is a far stronger answer than "we will use a strongly consistent database".',
    },
  ],
  concepts: [
    {
      term: 'CAP and PACELC',
      text: 'CAP: when a network partition splits the replicas, a system must either stay consistent (some requests wait or fail) or stay available (every request gets an answer that may be stale). Partitions are not optional, so "CA" is not a real choice for a distributed store. PACELC adds the everyday case: Else, with the network healthy, you still trade latency for consistency, because waiting for other replicas costs round trips.',
    },
    {
      term: 'Consistency models',
      text: 'Strong consistency (linearizability): the system behaves as if there were one copy, and a read reflects every write that completed before it. Eventual consistency: replicas converge once writes stop, with no promise about any one read. In between are per-client guarantees: read-your-writes (you see your own updates), monotonic reads (you never see newer data and then older data), and causal consistency (a reply is never visible before the message it answers).',
    },
    {
      term: 'Replication topologies',
      text: 'Single-leader: one node orders all writes and streams them to followers, which is simple and conflict-free, but failover can drop writes the followers had not received if replication is asynchronous. Multi-leader: several nodes, often one per region, accept writes and exchange them, so concurrent edits can conflict. Leaderless (Dynamo style, as in Cassandra): clients write to and read from several replicas directly and rely on quorums.',
    },
    {
      term: 'Quorums',
      text: 'With N copies, a write waits for W acknowledgments and a read asks R replicas. When R + W > N, every read set shares at least one node with every write set, so a read can find the newest acknowledged version. Lower W makes writes faster and more available; lower R does the same for reads; the sum decides whether they overlap.',
    },
    {
      term: 'Conflict resolution',
      text: 'Last-write-wins keeps the value with the highest timestamp: simple, but concurrent writes are silently lost, and skewed clocks can make an older write win. Version vectors (one counter per replica) detect whether two versions are concurrent, so both can be kept and merged. CRDTs are data types designed so that replicas can merge in any order and still agree, such as counters, sets and registers.',
    },
    {
      term: 'Leader election, split brain and fencing',
      text: 'A leader is chosen by a majority vote (Raft, Paxos, or a service built on them such as etcd or ZooKeeper), so at most one leader exists per term. Without a majority rule, both halves of a split cluster can elect leaders: split brain. A deposed leader may not know it was replaced, so resources it writes to should check a fencing token, a number that grows with every new leader or lease, and reject requests with an older one.',
    },
    {
      term: 'Two-phase commit and sagas',
      text: 'Two-phase commit (2PC) makes several resources commit atomically: a coordinator asks everyone to prepare, then tells everyone to commit. It holds locks across the network and blocks if the coordinator disappears after the prepare phase. A saga instead runs a sequence of local transactions, each with a compensating action that semantically undoes it, and gives up isolation in exchange for no global locks. Sagas are coordinated by a central orchestrator or by services reacting to each other’s events (choreography).',
    },
    {
      term: 'Outbox and idempotency',
      text: 'Writing to a database and publishing a message are two separate systems, so a crash between them leaves one without the other (the dual-write problem). The transactional outbox stores the message in the same local transaction as the data, and a relay publishes it afterward, at least once. Consumers then deduplicate by message id, which gives exactly-once effects on top of at-least-once delivery.',
    },
    {
      term: 'Distributed locks',
      text: 'A lock held over the network needs an expiry, or a crashed holder would keep it forever. An expiry means the lock can run out while the holder still believes it owns it. Treat such a lock as an efficiency measure (usually only one worker does the job) unless the protected resource also enforces fencing tokens.',
    },
    {
      term: 'Unique IDs and clock skew',
      text: 'Random UUIDs (version 4) need no coordination but are unordered. Time-ordered IDs, such as UUIDv7 (RFC 9562) or Snowflake-style IDs (timestamp, worker id, sequence), are also generated locally and sort roughly by creation time, which suits database indexes. Machine clocks drift and get corrected by NTP, sometimes backwards, so wall-clock time can order events only when they are further apart than the worst skew.',
    },
  ],
  syntax: [
    {
      title: 'Quorum arithmetic',
      text: 'Reads see the newest acknowledged write when R + W > N. Each operation survives as many replica failures as there are spare copies beyond what it waits for.',
      code: text(`N = 7 copies          overlap?   writes survive   reads survive
W = 4, R = 4          8 > 7 yes   3 down          3 down
W = 6, R = 2          8 > 7 yes   1 down          5 down
W = 7, R = 1          8 > 7 yes   0 down          6 down
W = 3, R = 3          6 > 7 no    4 down          4 down`),
    },
  ],
  examples: [
    {
      title: 'Choosing quorum settings for a sensor store',
      goal: 'A leaderless store keeps 7 copies of readings from industrial sensors. Readings arrive constantly, dashboards read them, and the operations team wants writes to keep flowing while up to two replicas are down.',
      code: text(`Option              Overlap   Write tolerates   Read tolerates   Fits?
W = 4, R = 4        yes       3 failures        3 failures       yes: balanced
W = 2, R = 6        yes       5 failures        1 failure        reads fragile
W = 2, R = 2        no        5 failures        5 failures       stale reads possible
W = 1, R = 7        yes       6 failures        0 failures       one lost node stops reads`),
      steps: [
        'Start from the requirement: writes must survive losing two replicas, so W must leave at least two spare copies, and the dashboards should not break either.',
        'W = 4, R = 4 overlaps (8 > 7) and both sides keep working with three replicas gone, which covers the requirement with margin.',
        'Lowering W further speeds up writes but forces R up to keep the overlap, which makes reads fail sooner.',
        'If slightly stale dashboards were acceptable, W = 2, R = 2 would be cheaper, but it no longer guarantees that a read sees the latest reading.',
      ],
    },
    {
      title: 'A trip-booking saga',
      goal: 'Booking a trip reserves a flight, a hotel room and a rental car through three providers. There is no transaction across them. Design what happens when the car rental fails.',
      code: text(`Step                 Action                 Compensation
1. Flight            hold seat on FL-208    release the hold
2. Hotel             book 2 nights          cancel the booking
3. Car               reserve compact car    (none: last step)

Run:  1 ok -> 2 ok -> 3 FAILS (no cars left)
Undo: cancel hotel booking -> release flight hold
Trip status: PENDING -> CANCELED, customer notified`),
      steps: [
        'Every step is a local operation at one provider that commits immediately, so each needs its own compensation.',
        'When a step fails, the orchestrator runs the compensations for the completed steps, newest first.',
        'Compensations can fail or be retried too, so they must be idempotent: canceling an already canceled booking must succeed quietly.',
        'While the saga runs, the trip is visibly PENDING. Other parts of the system can see the held seat, which is the isolation a saga gives up, so the status makes that state explicit.',
        'Putting the step most likely to fail early (or a step that cannot be undone, such as charging a card, last) reduces how often compensation is needed.',
      ],
    },
    {
      title: 'Announcing new members with an outbox',
      goal: 'When someone joins a community site, the members service must store them and tell the newsletter and badge services, without ever announcing a member who was not saved or saving one who is never announced.',
      code: fragment(
        'sql',
        `-- In the members service, one local transaction:
BEGIN;
INSERT INTO members (id, email) VALUES ('m-5521', 'rosa.lind@example.org');
INSERT INTO outbox (event_id, type, payload)
  VALUES ('e-90f1', 'MemberJoined', '{"memberId":"m-5521"}');
COMMIT;

-- The relay, in a loop: publish unsent rows, then mark them sent.
SELECT event_id, type, payload FROM outbox WHERE sent_at IS NULL ORDER BY created_at;
UPDATE outbox SET sent_at = now() WHERE event_id = 'e-90f1';

-- In the badge service, the handler's own transaction:
INSERT INTO handled_events (event_id) VALUES ('e-90f1')
  ON CONFLICT (event_id) DO NOTHING;   -- 0 rows inserted means a repeat: skip it
INSERT INTO badges (member_id, badge) VALUES ('m-5521', 'newcomer');`,
      ),
      steps: [
        'The member row and the outbox row commit together, so either both exist or neither does.',
        'The relay may publish a row and crash before marking it sent, so the same event can be delivered twice. That is acceptable because the relay never loses one.',
        'Each consumer records the event id in the same transaction as its own change, so a second delivery finds the id and does nothing.',
        'Alternatives to polling the table include change data capture, which reads the outbox inserts from the database log.',
      ],
    },
  ],
  mistakes: [
    {
      title: 'Reading CAP as "pick any two"',
      text: 'You cannot opt out of partitions, so the real question is what the system does during one: refuse some requests, or answer them with possibly stale data. And most of the time there is no partition at all; then the trade-off is latency against consistency.',
    },
    {
      title: 'Ordering events by wall-clock time across machines',
      text: 'Timestamps from different hosts can be off by milliseconds or more, and NTP can step a clock backwards. Use a single sequencer (a leader or a database sequence), logical clocks or version vectors when order matters, and keep wall-clock time for display and rough sorting.',
    },
    {
      title: 'Treating an expiring lock as mutual exclusion',
      text: 'A holder can stall past the expiry and then act anyway. If two holders at once would corrupt data, the resource must reject stale holders with a fencing token, or the work must be safe to repeat.',
    },
    {
      title: 'Expecting exactly-once delivery',
      text: 'Networks force a choice between possibly losing a message and possibly delivering it twice. Pick at-least-once, then make every handler idempotent; the effect happens once even when the message does not.',
    },
    {
      title: 'Writing to two systems in a row and hoping',
      text: 'Saving to the database and then calling a broker, a search index or another service is a dual write: a crash in between leaves them disagreeing forever. Use an outbox or change data capture so the second system is fed from the first one’s committed data.',
    },
  ],
  patterns: [
    {
      title: 'Read your own writes from the leader',
      text: 'Serve most reads from followers, but route a user’s reads of their own data to the leader for a short window after they change it, or pass the log position of their last write and wait until the follower has reached it.',
    },
    {
      title: 'Idempotency keys on public APIs',
      text: 'Clients send a unique key with every state-changing request; the server stores the key with the result and returns the stored result for a repeat. Retries after a timeout then cannot create a second order or a second charge.',
    },
    {
      title: 'Use managed coordination instead of your own',
      text: 'Leader election, locks and configuration that must agree across nodes are best left to a consensus system such as etcd or ZooKeeper, or to the leases a managed database provides. Writing your own election protocol is a classic source of split brain.',
    },
  ],
  docs: [
    doc(
      'Saga pattern (Azure Architecture Center)',
      'https://learn.microsoft.com/en-us/azure/architecture/patterns/saga',
    ),
    doc(
      'Compensating Transaction pattern (Azure Architecture Center)',
      'https://learn.microsoft.com/en-us/azure/architecture/patterns/compensating-transaction',
    ),
    doc(
      'Leader Election pattern (Azure Architecture Center)',
      'https://learn.microsoft.com/en-us/azure/architecture/patterns/leader-election',
    ),
    doc(
      'Transactional outbox pattern (AWS Prescriptive Guidance)',
      'https://docs.aws.amazon.com/prescriptive-guidance/latest/cloud-design-patterns/transactional-outbox.html',
    ),
    doc(
      'Consistency levels in Azure Cosmos DB',
      'https://learn.microsoft.com/en-us/azure/cosmos-db/consistency-levels',
    ),
    doc(
      'DynamoDB read consistency',
      'https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/HowItWorks.ReadConsistency.html',
    ),
  ],
};
