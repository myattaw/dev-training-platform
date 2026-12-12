import type { ScenarioSource } from '@pracstack/content-model';
import { plain, sql, text } from '../skill-mastery/helpers';
import { blanks, multiple, questionTask, single } from './builders';

const ID = 'design-chat-system';

export const designChatSystem: ScenarioSource = {
  id: ID,
  version: 1,
  title: 'Design a Chat System',
  summary:
    'A team-messaging product outgrew its polling prototype: estimate the load, then design real-time delivery, storage, ordering, deduplication, fan-out, presence and multi-device sync.',
  difficulty: 'hard',
  estimatedMinutes: 50,
  technologies: ['System design', 'WebSockets', 'Message queues', 'Wide-column store'],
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
      'Relaywire (a fictional team-messaging product) lets people chat one to one and in groups of up to 500 members. Users expect to see who is online, delivery and read receipts, push notifications when the app is closed, and the same history on their phone, laptop and browser.',
      'The prototype was built in a hurry: every client polls the API every 2 seconds, and messages live in a MySQL table sharded by recipient. It worked for the pilot customers. Relaywire now has 50 million daily active users, the database team is alarmed, and a bug report about duplicated, reordered and missing messages has reached the top of the backlog.',
      'You join the design review. The draft design document, the messages table and the bug report are below. Work through the tasks in order: each one settles one part of the new design.',
    ),
    {
      kind: 'diagram',
      mermaid: `flowchart LR
  C["Clients (web, iOS, Android)"] -->|"GET /messages every 2 s"| LB["Load balancer"]
  C -->|"POST /messages"| LB
  LB --> API["API servers (stateless)"]
  API --> DB[("MySQL, sharded by recipient user_id")]
  API --> U[("users table: last_poll_at")]`,
      caption:
        'The draft architecture: web, iOS and Android clients send messages with POST and poll for new ones with GET every 2 seconds through a load balancer to stateless API servers, which read and write a MySQL messages table sharded by recipient and record presence as a last poll time in the users table.',
    },
  ],
  requirements: [
    {
      kind: 'list',
      items: [
        'One-to-one chats and group chats of up to 500 members.',
        'Online users receive a message within 200 ms (p99) of the sender’s server acknowledging it.',
        'Users who are offline get a push notification and see the message when they open the app.',
        'Online presence for contacts, and delivery and read receipts.',
        'History is identical on every device of a user and is kept for 5 years.',
        'Scale: 50 million daily active users, 40 messages per user per day, 100 bytes per message on average, a peak-to-average factor of 3 and 10 million concurrently connected devices at peak.',
      ],
    },
  ],
  acceptanceCriteria: [
    'No acknowledged message is ever lost.',
    'Every member of a conversation sees its messages in the same order, and a device can tell when it has missed one.',
    'Delivery is at least once, and retries never show a message twice (deduplication by an idempotency key).',
    'Delivery to online devices does not depend on polling, and the gateway fleet survives the loss of one availability zone at peak.',
    'Each of a user’s devices catches up on everything it missed after being offline.',
  ],
  artifacts: [
    {
      id: 'draft-design',
      title: 'Draft design document v0.3',
      description: 'The prototype’s design, written for the pilot and never revisited.',
      snippet: plain(`Relaywire messaging: draft design v0.3

Scale assumptions (current)
  Daily active users               50 million
  Messages sent per user per day   40
  Average message size             100 bytes (text only; files go to object storage)
  Peak-to-average factor           3
  Concurrently connected devices   10 million at peak
  Retention                        5 years

Sending
  POST /messages {conversation_id, body, created_at}
  The API server writes one row per recipient into the messages table
  (a 500-member group produces 500 rows). created_at comes from the
  sender's device.

Receiving
  Every connected client calls
    GET /messages?since=<created_at of the newest message it has seen>
  every 2 seconds. The API server queries the recipient's shard for rows
  with created_at > since and returns them sorted by created_at.

Presence
  Each poll updates users.last_poll_at. A contact is shown as online if
  last_poll_at is less than 10 seconds ago.

Offline users
  Nothing yet: they see new messages the next time they open the app.

Estimated load
  Polling requests per second at peak: TODO
  Messages sent per second (average / peak): TODO`),
    },
    {
      id: 'messages-table',
      title: 'messages table (MySQL, one per shard)',
      description: 'The draft schema; shards are chosen by hashing user_id.',
      snippet: sql(`CREATE TABLE messages (
  id              BIGINT AUTO_INCREMENT PRIMARY KEY,  -- unique per shard only
  user_id         BIGINT        NOT NULL,             -- recipient; the shard key
  conversation_id BIGINT        NOT NULL,
  sender_id       BIGINT        NOT NULL,
  body            VARCHAR(4000) NOT NULL,
  created_at      DATETIME(3)   NOT NULL,             -- sender's device clock
  is_read         BOOLEAN       NOT NULL DEFAULT FALSE,
  INDEX ix_recipient_time (user_id, created_at)
);`),
    },
    {
      id: 'bug-report',
      title: 'BUG-2291: duplicated, reordered and missing messages',
      description:
        'Events reconstructed from server logs for one group conversation, #launch-planning.',
      snippet: plain(`BUG-2291  "#launch-planning shows Dana's question twice, in the wrong place,
           and Priya never saw it"

Server time    Event
09:59:50.000   Lee sends "Draft release notes are up". created_at = 09:59:50.000
09:59:51.000   Priya's browser polls and receives Lee's message.
               Priya's since = 09:59:50.000
10:00:00.000   Dana (Android, phone clock 41 s slow) sends "Ship it Friday?"
               created_at = 09:59:19.000
10:00:00.300   API writes one row per member. The HTTP response is lost when
               Dana's train enters a tunnel.
10:00:05.000   Dana's app times out and retries the same POST.
10:00:05.200   API writes one row per member again (new ids).
10:00:20.000   Omar sends "Yes, Friday works". created_at = 10:00:20.000
10:00:21.000   Priya's browser polls with since = 09:59:50.000 and receives
               only Omar's message: Dana's rows are older than "since".
10:02:00.000   Omar opens the conversation on his laptop (full reload, sorted
               by created_at):
                 09:59:19  Dana  Ship it Friday?
                 09:59:19  Dana  Ship it Friday?
                 09:59:50  Lee   Draft release notes are up
                 10:00:20  Omar  Yes, Friday works`),
    },
  ],
  tasks: [
    questionTask(
      'estimate-the-load',
      'Estimate the load of the draft',
      blanks({
        id: `${ID}-estimate-the-load`,
        difficulty: 2,
        prompt:
          'Fill in the TODO lines of the draft design document. Write whole numbers; round the message rates to the nearest thousand.',
        template: plain(`Polling requests per second at peak
  = 10,000,000 connected devices / one poll every 2 s
  = {{blank:polls}}

Messages sent per day
  = 50,000,000 users x 40 messages
  = 2,000,000,000

Average messages sent per second
  = 2,000,000,000 / 86,400 seconds in a day
  ≈ {{blank:average}}

Peak messages sent per second
  = average x peak-to-average factor
  ≈ {{blank:peak}}`),
        accepted: {
          polls: ['5000000', '5,000,000', '5 000 000', '5M', '5m', '5 million'],
          average: ['23000', '23,000', '23 000', '23k', '23K'],
          peak: ['69000', '69,000', '69 000', '69k', '69K'],
        },
        hint: 'A day has 86,400 seconds. Round only at the end.',
        why: 'Every connected device polls every 2 seconds, so 10,000,000 / 2 = 5,000,000 requests per second, at all times of day when that many devices are connected. Messages: 2,000,000,000 / 86,400 ≈ 23,148, so about 23,000 per second on average and 23,148 x 3 ≈ 69,444, about 69,000 per second at peak. Even at peak there are about 72 polls for every message sent (5,000,000 / 69,000), so almost every poll returns nothing, and each one is a database query on the recipient’s shard. The polling traffic, not the messages, dominates the load.',
      }),
    ),
    questionTask(
      'choose-the-transport',
      'Choose how messages reach online devices',
      single({
        id: `${ID}-choose-the-transport`,
        difficulty: 3,
        prompt:
          'Online devices must receive messages within 200 ms, and they also send messages, typing indicators, receipts and acknowledgments. Which transport should replace polling?',
        correct:
          'WebSockets: each device keeps one persistent, full-duplex connection, so the server pushes a message the moment it is stored and the device sends its own traffic over the same connection',
        wrong: [
          'Keep polling every 2 seconds and add API servers, because the 200 ms target only applies to the time the server spends on a request',
          'Server-Sent Events for all traffic, because one SSE stream carries messages from the device to the server as well as from the server to the device',
          'Long polling, because one held HTTP request can carry messages in both directions at the same time',
          'Send every message to online devices as an APNs or FCM push notification, because push services guarantee delivery within 200 ms',
        ],
        hint: 'Which option lets the server send first, and lets the client send too, without a new request each time?',
        why: [
          {
            kind: 'paragraph',
            text: 'With 2-second polling a message waits up to 2 seconds (1 second on average) before anyone asks for it, so the 200 ms target cannot be met however many servers are added, and the 5,000,000 requests per second are mostly empty. A WebSocket is one TCP connection upgraded from HTTP that stays open and carries frames both ways, so the server pushes as soon as a message is stored.',
          },
          {
            kind: 'paragraph',
            text: 'Server-Sent Events are one-way, server to client; the client would still need separate HTTP requests to send. Long polling holds a request open until the server has something to return, which removes most empty responses but is still server-to-client only and costs a new request after every delivery. Push notifications are best effort with no latency guarantee; they are for devices that are not connected.',
          },
        ],
      }),
    ),
    questionTask(
      'size-the-gateways',
      'Size the connection gateway fleet',
      single({
        id: `${ID}-size-the-gateways`,
        difficulty: 3,
        prompt:
          'WebSocket connections terminate on dedicated gateway servers. A load test shows one gateway holds 50,000 connections while meeting the latency target. Gateways are spread evenly over 3 availability zones, and the fleet must still hold the 10 million peak connections when one whole zone is lost. What is the smallest fleet?',
        correct: '300 gateway servers',
        wrong: ['200 gateway servers', '400 gateway servers', '600 gateway servers'],
        hint: 'First work out how many servers must survive, then how many zones they are in.',
        why: '10,000,000 / 50,000 = 200 servers must be running after a zone is lost. Those 200 are in the 2 remaining zones, so each zone needs 100, and 3 zones x 100 = 300. With 200 servers the fleet would be at full capacity with no failure at all; 400 assumes a complete second copy (more than needed with 3 zones), and 600 is three times the base. When a zone fails, its 3.3 million devices reconnect to the other zones, so clients must reconnect with jittered backoff to avoid a thundering herd.',
      }),
    ),
    questionTask(
      'route-to-the-recipient',
      'Route a message to the recipient’s gateway',
      multiple({
        id: `${ID}-route-to-the-recipient`,
        difficulty: 4,
        prompt:
          'Alice’s phone is connected to gateway 17 and Bob’s laptop to gateway 212. When Alice sends Bob a message, how does it reach gateway 212? Select all that apply.',
        options: [
          {
            text: 'Keep a session registry in a fast in-memory store that maps each user to their connected devices and the gateway holding each one; gateways add an entry on connect and remove it on disconnect, with a TTL in case a gateway dies',
            correct: true,
          },
          {
            text: 'The chat service looks up every device of every recipient and forwards the message to each of those gateways; a user with a phone and a laptop may be on two different gateways',
            correct: true,
          },
          {
            text: 'Instead of direct lookups, each gateway can subscribe to a pub/sub channel for the users it holds, and the chat service publishes to the recipient’s channel',
            correct: true,
          },
          {
            text: 'Configure sticky sessions on the load balancer, so that the members of a conversation are always connected to the same gateway',
            correct: false,
          },
          {
            text: 'Publish every message to all 300 gateways and let each gateway drop the messages for users it does not hold',
            correct: false,
          },
        ],
        hint: 'Gateways are stateful (they hold sockets) but each one holds only a small share of the users. What has to be shared between them?',
        why: 'Each gateway knows only its own connections, so the system needs a shared answer to "where is this device connected?": a session registry (about 10 million entries of a few hundred bytes, a few GB, fits in memory) or pub/sub channels per user that the owning gateway subscribes to. Multi-device users have several entries, and the message goes to all of them. Sticky sessions pin one client to one server; they cannot put two different users, connected from different places at different times, on the same server, and a conversation can have 500 members. Broadcasting to every gateway turns 69,000 messages per second into about 20.7 million internal deliveries per second (69,000 x 300), almost all of them discarded.',
      }),
    ),
    questionTask(
      'order-the-messages',
      'Give messages a reliable order',
      single({
        id: `${ID}-order-the-messages`,
        difficulty: 4,
        prompt: [
          {
            kind: 'paragraph',
            text: 'In BUG-2291, Dana’s question is shown before Lee’s earlier message, and Priya never receives it at all. The new design must give every member the same order within a conversation and let a device detect a gap (a message it missed). Which way of numbering messages meets both requirements?',
          },
        ],
        correct:
          'The chat service gives each stored message the next number of a counter kept per conversation (1, 2, 3 and so on), after deduplication; devices sort and page by that number and treat a jump as a gap to fetch',
        wrong: [
          'Keep the sender’s `created_at`, and require every device to enable automatic network time so clocks agree',
          'A random UUID version 4 per message, sorted as a string',
          'The `AUTO_INCREMENT` id of each recipient’s row, which already increases with every insert',
          'Snowflake-style 64-bit IDs from any chat server; devices detect gaps by checking that consecutive messages have consecutive IDs',
        ],
        hint: 'Gap detection needs numbers with no holes in them, assigned in one place per conversation.',
        why: [
          {
            kind: 'paragraph',
            text: 'A per-conversation sequence is assigned by one authority for that conversation (for example the chat service instance that owns the conversation’s partition, or an atomic increment on a counter row), so all members see the same order, and because the numbers are dense, a device that has 1041 and then receives 1043 knows to fetch 1042.',
          },
          {
            kind: 'paragraph',
            text: 'Device clocks are wrong by seconds or minutes (Dana’s was 41 seconds slow) and can be changed by the user. UUIDv4 values are random, so their order means nothing. `AUTO_INCREMENT` ids come from each recipient’s shard, so the same message gets a different id per recipient, and the order across senders follows insert time on that shard. Snowflake IDs are unique and roughly time-ordered, which is fine for uniqueness, but they are not consecutive within a conversation, so a missing ID cannot be told apart from an ID that was used elsewhere.',
          },
        ],
      }),
    ),
    questionTask(
      'store-the-messages',
      'Choose the message store’s keys',
      blanks({
        id: `${ID}-store-the-messages`,
        difficulty: 4,
        prompt:
          'Messages move to a wide-column store (Cassandra-style CQL). The most frequent read is "the latest 50 messages of a conversation", followed by "the messages after number N" when a device catches up. Complete the table so that each of those reads hits a single partition and comes back already in order. `message_id` is the per-conversation sequence number from the previous task.',
        template: sql(`CREATE TABLE messages (
  conversation_id   bigint,
  message_id        bigint,    -- per-conversation sequence number
  sender_id         bigint,
  client_message_id uuid,
  body              text,
  sent_at           timestamp, -- server time, for display only
  PRIMARY KEY (({{blank:partition}}), {{blank:clustering}})
) WITH CLUSTERING ORDER BY ({{blank:sortcolumn}} {{blank:direction}});`),
        accepted: {
          partition: ['conversation_id'],
          clustering: ['message_id'],
          sortcolumn: ['message_id'],
          direction: ['DESC', 'desc', 'Desc'],
        },
        hint: 'Which column do all of a conversation’s messages share, and which one orders them? Which end of the conversation is read most often?',
        why: [
          {
            kind: 'paragraph',
            text: 'Partitioning by `conversation_id` keeps a conversation’s messages together on one set of replicas, and clustering by `message_id` stores them sorted inside the partition; descending order makes "latest 50" a read from the start of the partition, and "after N" is a range on the clustering key. The message is written once, not once per member.',
          },
          {
            kind: 'paragraph',
            text: 'The draft partitioned by recipient `user_id`, which forces one copy per member: a single message in a 500-member group becomes 500 writes and 500 stored copies, and the copies can disagree. Clustering by `sent_at` would let two messages in the same millisecond collide on the key. A very busy conversation kept for 5 years can still outgrow a comfortable partition size; the usual fix is to add a time bucket to the partition key, for example `((conversation_id, month), message_id)`.',
          },
        ],
      }),
    ),
    questionTask(
      'deliver-without-duplicates',
      'Deliver every message, exactly once on screen',
      multiple({
        id: `${ID}-deliver-without-duplicates`,
        difficulty: 5,
        prompt:
          'BUG-2291 also shows Dana’s question twice, and Priya’s laptop sometimes misses messages after sleeping. Which mechanisms together give at-least-once delivery to every device without showing duplicates? Select all that apply.',
        options: [
          {
            text: 'The sending device creates a UUID for each message once, saves it with the unsent message and sends the same UUID on every retry; the server treats (conversation, UUID) as unique and answers a repeat with the sequence number it already assigned',
            correct: true,
          },
          {
            text: 'The server acknowledges a send only after the message is durably stored with its sequence number, and the device keeps retrying until that acknowledgment arrives',
            correct: true,
          },
          {
            text: 'Each device remembers, per conversation, the highest sequence number it has received in order; after reconnecting it asks for everything above that number',
            correct: true,
          },
          {
            text: 'Rely on the message queue’s exactly-once delivery setting, which makes the client-side message id unnecessary',
            correct: false,
          },
          {
            text: 'Deduplicate on the server by comparing sender and body within a 10-second window',
            correct: false,
          },
          {
            text: 'Keep one delivery position per user rather than per device, so a message delivered to the phone is not sent to the laptop again',
            correct: false,
          },
        ],
        hint: 'A retry can happen at three places: the sender’s request, the server’s push, and the device’s reconnect. Each needs its own protection.',
        why: [
          {
            kind: 'paragraph',
            text: 'Dana’s duplicate happened because the retry looked like a new message. A client-generated idempotency key turns the retry into a lookup: the server finds the stored message and returns its sequence number. Acknowledging only after a durable write means an acknowledged message is never lost, and the sender retries anything unacknowledged, which is safe because of the key. On the receiving side, pushes can be lost on a flaky connection; a per-device cursor lets each device fetch what it missed, and the device ignores sequence numbers it already has.',
          },
          {
            kind: 'paragraph',
            text: 'Exactly-once settings in a broker cover the broker’s own hop at best; they cannot see an HTTP or WebSocket retry from a phone in a tunnel. Comparing bodies drops legitimate repeats ("ok", "+1") and misses retries that arrive after the window (Dana’s retry came 5 seconds later, but one after a long tunnel would not). A per-user position means the laptop never receives what the phone already got.',
          },
        ],
      }),
    ),
    questionTask(
      'fan-out-and-notify',
      'Fan out to groups and notify offline users',
      multiple({
        id: `${ID}-fan-out-and-notify`,
        difficulty: 4,
        prompt:
          'Groups have up to 500 members, and product wants "announcement channels" with up to 100,000 followers next year. Which statements about fan-out and offline delivery are correct? Select all that apply.',
        options: [
          {
            text: 'Store a group message once in its conversation and fan out only the delivery: push it to each online member’s devices and update each member’s conversation list (unread count, latest message)',
            correct: true,
          },
          {
            text: 'Fan-out on write is acceptable for groups because 500 members bounds the work per message; for a 100,000-follower channel, followers should instead read the channel’s messages when they open it (fan-out on read), with pushes limited to followers who are online',
            correct: true,
          },
          {
            text: 'For members with no connected device, the chat service puts a notification event on a durable queue, and separate workers send pushes through APNs and FCM, collapsing bursts from busy groups and skipping muted conversations',
            correct: true,
          },
          {
            text: 'Call APNs and FCM inside the send request, and acknowledge the sender only after every offline member’s push has been accepted',
            correct: false,
          },
          {
            text: 'Carry the full message only in the push payload, and let the device add it to its history when the push arrives, so offline devices need no catch-up request',
            correct: false,
          },
        ],
        hint: 'Separate what must be durable (the message) from what is best effort (the notification), and compare the cost of fan-out at 500 and at 100,000 recipients.',
        why: 'Writing the message once and fanning out lightweight deliveries keeps storage linear in messages, not in messages x members. With at most 500 members, fan-out on write costs at most 500 deliveries per message and gives readers instant updates; at 100,000 followers a single post would cost 100,000 inbox writes, so large channels switch to fan-out on read. Push notifications are slow and best effort, so they belong behind a queue: the send path stays fast, and the workers can retry, rate-limit and collapse. A push is only a nudge: APNs and FCM may drop or coalesce notifications and limit their size, so the device always fetches from its cursor when it opens.',
      }),
    ),
    questionTask(
      'track-presence',
      'Track online presence',
      single({
        id: `${ID}-track-presence`,
        difficulty: 3,
        prompt:
          'Presence must survive phones that lose signal without closing their connection cleanly, and must not overload the system. Which design should replace `users.last_poll_at`?',
        correct:
          'Devices send a heartbeat over their WebSocket every 30 seconds; the gateway refreshes a presence key with a 90-second TTL in an in-memory store, the user counts as offline when the key expires, and changes are published only to users currently looking at that contact',
        wrong: [
          'Mark a user offline only when the app sends an explicit sign-out or close event',
          'Send a heartbeat every 30 seconds and give the presence key a 30-second TTL, so presence is as fresh as possible',
          'Broadcast every heartbeat to all of the user’s contacts and group members, so their screens are always exact',
        ],
        hint: 'What happens when a heartbeat arrives a little late? And how many people are in a user’s groups?',
        why: 'A phone in a tunnel never sends a close event, so presence must expire on its own: a TTL of about three heartbeat intervals tolerates one or two late or lost heartbeats without flapping, while a TTL equal to the interval flips users offline whenever a heartbeat is a few milliseconds late. 10 million devices every 30 seconds is about 333,000 refreshes per second, which an in-memory store handles (gateways can batch them); the TTL makes cleanup automatic. Broadcasting each heartbeat to up to 500 members of each group multiplies that by hundreds; publishing only online and offline changes, and only to people viewing the contact, keeps it bounded.',
      }),
    ),
  ],
  limitations:
    'Structured assessment only: the tasks are graded as questions against a private key. Your free-form design (diagrams, estimates, trade-offs you would discuss in an interview) is not graded; compare it with the model answer, which shows one reasonable design, not the only one.',
  modelAnswer: [
    { kind: 'heading', text: 'Requirements and estimates' },
    {
      kind: 'list',
      items: [
        'Functional: one-to-one and group chats (up to 500 members), presence, delivery and read receipts, push notifications for offline users, synced history on every device for 5 years.',
        'Non-functional: no acknowledged message lost, one order per conversation, no visible duplicates, p99 delivery under 200 ms for online devices, high availability across zones.',
        'Traffic: 50 million users x 40 messages = 2 billion messages a day, about 23,000 per second on average and about 69,000 per second at a peak factor of 3.',
        'Connections: 10 million devices online at peak. At 50,000 connections per gateway that is 200 servers of capacity, and 300 across 3 zones so that any 2 zones can carry the peak.',
        'Storage: 2 billion x 100 bytes = 200 GB of message text a day, about 73 TB a year and about 365 TB for 5 years; with 3 replicas, roughly 1.1 PB before metadata, indexes and compression.',
        'Presence: a 30-second heartbeat from 10 million devices is about 333,000 refreshes per second, held in memory.',
      ],
    },
    { kind: 'heading', text: 'Architecture' },
    {
      kind: 'diagram',
      mermaid: `flowchart LR
  P["Phone"] -->|"WebSocket"| LB["Layer 4 load balancer"]
  L["Laptop or browser"] -->|"WebSocket"| LB
  LB --> GW["Gateway fleet (300 servers, 3 zones)"]
  GW -->|"send, ack, heartbeat"| CS["Chat service (owns conversations by hash)"]
  CS --> MS[("Message store: wide-column, partition per conversation")]
  CS --> SR[("Session registry and presence: in-memory, TTL")]
  GW --> SR
  CS -->|"deliver"| GW
  CS --> NQ[["Notification queue"]]
  NQ --> PW["Push workers"]
  PW --> PS["APNs and FCM"]
  P -->|"HTTPS: history and catch-up"| HA["History API"]
  L -->|"HTTPS: history and catch-up"| HA
  HA --> MS
  HA --> CC[("Cache of recent messages")]`,
      caption:
        'The final architecture: phones, laptops and browsers hold WebSocket connections through a layer 4 load balancer to a gateway fleet in three zones. Gateways pass sends, acknowledgments and heartbeats to the chat service, which stores messages in a wide-column store partitioned by conversation, looks up recipients’ gateways in an in-memory session registry, delivers through those gateways, and puts notifications for offline users on a queue read by push workers that call APNs and FCM. Devices load history and catch up over HTTPS through a history API backed by the message store and a cache of recent messages.',
    },
    {
      kind: 'list',
      items: [
        'Gateways only hold connections: they authenticate the handshake, keep the socket, forward frames to the chat service and push deliveries to devices. Keeping business logic out of them makes deployments and reconnect storms cheaper.',
        'The chat service is stateless apart from ownership: conversations are assigned to instances by consistent hashing, so one instance at a time numbers the messages of a conversation. If that instance fails, ownership moves and the new owner continues from the last stored number.',
        'History reads (opening a conversation, scrolling back, catching up after being offline) go over plain HTTPS to a separate history API, so large pages do not block the real-time sockets. Recent messages of active conversations are cached.',
      ],
    },
    { kind: 'heading', text: 'Sending and delivering a message' },
    {
      kind: 'diagram',
      mermaid: `sequenceDiagram
  participant A as Alice phone
  participant GA as Gateway 17
  participant CS as Chat service
  participant MS as Message store
  participant SR as Session registry
  participant GB as Gateway 212
  participant B as Bob laptop
  participant NQ as Notification queue
  participant PW as Push worker
  A->>GA: send(conversation 88, key k1, text)
  GA->>CS: forward
  CS->>MS: key k1 already stored? No. Store as number 1042
  CS-->>GA: ack(k1, 1042)
  GA-->>A: ack(k1, 1042)
  CS->>SR: where are the members' devices?
  SR-->>CS: Bob laptop on gateway 212, Carol has no device online
  CS->>GB: deliver(88, 1042)
  GB->>B: message 1042
  B-->>GB: delivered up to 1042
  GB->>CS: receipt for Alice
  CS->>NQ: notify Carol about conversation 88
  NQ->>PW: notification event
  PW->>PW: collapse, check mute, send through APNs or FCM
  Note over B,PW: When Carol opens the app, her device fetches everything after its cursor`,
      caption:
        'Sequence of one send: Alice’s phone sends the message with idempotency key k1 through gateway 17 to the chat service, which checks the key, stores the message as number 1042 and acknowledges it back to Alice. It then asks the session registry where the members are connected, delivers number 1042 through gateway 212 to Bob’s laptop, which reports it delivered so Alice can get a receipt, and puts a notification for Carol, who is offline, on the queue, where a push worker sends it through APNs or FCM. When Carol opens the app, her device catches up from its cursor.',
    },
    {
      kind: 'list',
      items: [
        'The acknowledgment to the sender comes right after the durable write; deliveries and notifications happen afterwards and in parallel, so a slow recipient never slows the sender.',
        'The device shows the message as pending until the acknowledgment arrives, and retries with the same key if it does not. A repeat key returns the original number, so the retry is harmless.',
        'Receipts are messages too: "delivered up to N" and "read up to N" per user and conversation, sent to the other members, so they cost one small update per device rather than one per message.',
      ],
    },
    { kind: 'heading', text: 'Data model' },
    {
      kind: 'code',
      code: `-- Messages: written once, read by conversation, newest first
CREATE TABLE messages (
  conversation_id   bigint,
  bucket            int,       -- month number; keeps partitions bounded over 5 years
  message_id        bigint,    -- dense per-conversation sequence
  sender_id         bigint,
  client_message_id uuid,
  body              text,
  sent_at           timestamp,
  PRIMARY KEY ((conversation_id, bucket), message_id)
) WITH CLUSTERING ORDER BY (message_id DESC);

-- Idempotency: one row per (conversation, client key), written with the message
CREATE TABLE message_keys (
  conversation_id   bigint,
  client_message_id uuid,
  message_id        bigint,
  PRIMARY KEY ((conversation_id), client_message_id)
);

-- A user's conversation list (the inbox), updated on fan-out
CREATE TABLE user_conversations (
  user_id         bigint,
  conversation_id bigint,
  last_message_id bigint,
  read_up_to      bigint,
  muted           boolean,
  PRIMARY KEY ((user_id), conversation_id)
);

-- Sync position of each device
CREATE TABLE device_cursors (
  user_id         bigint,
  device_id       uuid,
  conversation_id bigint,
  delivered_up_to bigint,
  PRIMARY KEY ((user_id, device_id), conversation_id)
);`,
    },
    {
      kind: 'list',
      items: [
        'Messages are partitioned by conversation (plus a month bucket) rather than by recipient, so a group message is stored once, and both "latest page" and "after N" are single-partition range reads.',
        'Read state is per user (reading on the laptop clears the badge on the phone); delivery state is per device, because each device needs its own copy.',
        'Member lists and conversation metadata are small, relational and read constantly, so they live in a relational database with a cache in front; the message store holds only the high-volume, append-only data.',
      ],
    },
    { kind: 'heading', text: 'Ordering, delivery guarantees and sync' },
    {
      kind: 'list',
      items: [
        'Order: the owning chat service instance numbers messages 1, 2, 3 within each conversation after deduplication. Server time is kept only for display; device clocks are never used for order.',
        'Durability: a message is acknowledged only after it is written to a quorum of replicas, so an acknowledged message survives a node failure.',
        'Deduplication: a key chosen by the sending device once per message turns retries into lookups. Devices also ignore any number they already hold, which covers duplicate pushes.',
        'Sync: every device keeps, per conversation, the highest number it holds without a gap. On reconnect it sends those positions and the history API returns what is missing; a jump in numbers during a live session triggers the same catch-up.',
      ],
    },
    { kind: 'heading', text: 'Fan-out, notifications and presence' },
    {
      kind: 'list',
      items: [
        'Groups (up to 500 members): fan out deliveries and inbox updates when the message is written. Announcement channels with very large audiences: store once, let followers pull when they open the channel, and push only to followers who are connected.',
        'Offline members: a notification event goes on a durable queue; push workers batch and collapse notifications from busy conversations, honor mute settings and retry failures. The push is a hint; the device always catches up from its cursor.',
        'Presence: heartbeats every 30 seconds refresh a key with a 90-second TTL; expiry means offline. Only changes are published, and only to users who are viewing the contact or the conversation, which keeps presence traffic from multiplying by group size.',
      ],
    },
    { kind: 'heading', text: 'Trade-offs' },
    {
      kind: 'list',
      items: [
        'A single owner per conversation makes numbering simple and gap detection possible, at the cost of a short pause in that conversation during failover. Unique, roughly time-ordered IDs generated anywhere would avoid the owner but give up dense numbers.',
        'Fan-out on write gives instant inbox updates and cheap reads but costs work per member; fan-out on read is cheap to write but makes every open of a large channel a query. The 500-member cap is what makes fan-out on write safe here.',
        'WebSockets make gateways stateful: deployments must drain connections gradually, and a lost zone causes millions of reconnects, so clients reconnect with exponential backoff and jitter.',
        'A wide-column store gives cheap, partitioned writes at about 69,000 messages per second and simple range reads, but no joins or ad hoc queries; search across messages needs a separate index fed from the message stream.',
      ],
    },
    { kind: 'heading', text: 'Scaling path' },
    {
      kind: 'list',
      items: [
        'Phase 1: replace polling with WebSocket gateways and the session registry, keep the existing database, and add idempotency keys and server-assigned numbers. This fixes BUG-2291 and removes the 5 million polls per second.',
        'Phase 2: move messages to the wide-column store partitioned by conversation, migrating with dual writes and a backfill, and switch reads once the copies agree.',
        'Phase 3: add the notification queue and push workers, presence with TTLs, and per-device cursors for multi-device sync.',
        'Later: multiple regions with users homed in one region and conversations owned by one region, cold storage for history older than a year, and fan-out on read for large announcement channels.',
      ],
    },
  ],
  designRound: {
    minutes: 45,
    prompt: text(
      'Design a chat system for a team-messaging app: people send messages one to one and in groups, on their phones, laptops and in the browser.',
      'Users expect messages to show up almost instantly, to see who is online, to get notified when the app is closed, and to see the same history on every device. Where would you start?',
    ),
    plan: [
      { phase: 'Requirements and scope', minutes: 5 },
      { phase: 'Estimates', minutes: 5 },
      { phase: 'API and connection model', minutes: 5 },
      { phase: 'High-level design', minutes: 10 },
      { phase: 'Deep dives: ordering, delivery guarantees, storage, fan-out', minutes: 16 },
      { phase: 'Wrap-up: trade-offs and failure modes', minutes: 4 },
    ],
    rubric: [
      {
        criterion: 'Requirements and estimates',
        lookFor: [
          'Asks about daily users, messages per user, group size limits, concurrent connections and retention',
          'Derives average and peak messages per second and multi-year storage including replicas',
          'Sizes the connection tier from concurrent devices and connections per server, with headroom for losing a zone',
        ],
      },
      {
        criterion: 'Real-time transport',
        lookFor: [
          'Replaces polling with persistent two-way connections such as WebSockets, and explains why polling cannot meet the latency target',
          'Separates connection-holding gateways from the business logic',
          'Plans for reconnect storms with backoff and jitter',
        ],
      },
      {
        criterion: 'Routing to recipients',
        lookFor: [
          'Uses a shared session registry or per-user pub/sub to find the gateway holding each device',
          'Delivers to every connected device of a user, not just one',
          'Rejects broadcasting every message to all gateways and explains the cost',
        ],
      },
      {
        criterion: 'Ordering and gap detection',
        lookFor: [
          'Orders messages by a server-assigned number per conversation, never by device clocks',
          'Explains why dense numbers let a device detect a missed message, unlike random or globally unique ids',
          'Names one authority per conversation that assigns numbers and how it fails over',
        ],
      },
      {
        criterion: 'Delivery guarantees',
        lookFor: [
          'Acknowledges a send only after a durable write',
          'Makes retries safe with a client-generated message id that the server deduplicates',
          'Keeps a sync cursor per device so each device catches up on what it missed',
          'Does not rely on broker exactly-once settings or comparing message bodies',
        ],
      },
      {
        criterion: 'Storage and data model',
        lookFor: [
          'Stores each message once, partitioned by conversation and sorted by sequence number',
          'Bounds partition size over years, for example with a time bucket in the partition key',
          'Keeps read state per user and delivery state per device',
        ],
      },
      {
        criterion: 'Fan-out, notifications and presence',
        lookFor: [
          'Fans out delivery on write for bounded groups and switches to fan-out on read for very large channels',
          'Sends push notifications asynchronously through a queue and treats them as a hint, not the delivery',
          'Uses heartbeats with a TTL of a few intervals for presence and publishes only changes to interested viewers',
        ],
      },
    ],
  },
};
