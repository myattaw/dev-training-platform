import type { QuestionSource } from '@pracstack/content-model';
import { scenarioFamily, selectFamily } from '../engineering/builders';

/*
 * The design interview method: requirements, estimates, API design and running
 * the round. Estimates use round numbers (a day is about 100,000 seconds) the
 * way interviews do; every numeric option is far enough from the right one that
 * rounding cannot make it correct. Reviewed by hand.
 */

export const interviewMethodFamilies: readonly QuestionSource[] = [
  // ---------------------------------------------------------- Requirements
  ...scenarioFamily(
    'sd-requirements',
    1,
    'A design is only as good as the problem it solves: pin down what the system must do and how well before choosing anything.',
    [
      {
        key: 'first-step',
        question:
          'Your interviewer says: "Design a URL shortener." You have 45 minutes. What should you do first?',
        correct:
          'Ask clarifying questions: which features are in scope, who the users are, and how much traffic to expect',
        wrong: [
          'Draw the database schema, since storage is the core of a URL shortener',
          'List the technologies you would use, such as Kafka and Cassandra, to show breadth',
          'Write the function that turns an id into a short code',
        ],
        why: 'The prompt is deliberately vague. Interviewers expect you to agree on features (custom aliases? expiry? analytics?) and scale (links per day, reads per link) first, because those answers decide the design. Jumping into a schema or a technology list designs for a problem nobody agreed on.',
      },
      {
        key: 'non-functional',
        difficulty: 2,
        question: 'Which of these is a non-functional requirement for a URL shortener?',
        correct: '99.9% of redirects complete in under 100 ms',
        wrong: [
          'Users can choose a custom alias for a link',
          'Links can expire on a date the user chooses',
          'Users can see how many times each link was clicked',
        ],
        why: 'Functional requirements say what the system does (custom aliases, expiry, click counts). Non-functional requirements say how well it does it: latency, availability, durability, scale and cost. Latency targets like this one shape the architecture (caching, data placement) more than any single feature does.',
      },
      {
        key: 'read-write-ratio',
        difficulty: 3,
        question:
          'The interviewer says each short link is created once and then opened about 100 times. What should the design optimize first?',
        correct:
          'The read path: redirects dominate, so focus on fast lookups (caching, read replicas); writes are comparatively rare',
        wrong: [
          'The write path: creating links must be sharded first, since every read depends on a write',
          'Neither: a 100:1 ratio means reads and writes need the same attention',
          'Nothing yet: the read and write ratio does not affect the design',
        ],
        why: 'A 100:1 read-to-write ratio makes the system read-heavy. Most of the load is lookups by short code, which caches and read replicas absorb well. Writes still need to be correct and unique, but at 1% of the traffic they are rarely the first bottleneck.',
      },
    ],
  ),
  ...selectFamily(
    'sd-requirements-select',
    2,
    'Non-functional requirements are about scale, speed, availability and consistency, not about features.',
    [
      {
        key: 'chat-nfr-questions',
        question:
          'You are designing a chat app. Which of these questions clarify non-functional requirements?',
        right: [
          'How many daily active users should it support?',
          'Is it acceptable for a new message to take a few seconds to appear on another device?',
          'How quickly must older conversation history load?',
        ],
        wrong: ['Should messages support emoji reactions?', 'Can users create group chats?'],
        why: 'Scale (daily active users), delivery delay (a consistency and latency question) and history load time are non-functional: they set targets the design must meet. Emoji reactions and group chats are features, so they are functional requirements.',
      },
      {
        key: 'stale-ok',
        difficulty: 3,
        question:
          'For which of these features is it normally acceptable to show data that is a few seconds out of date?',
        right: [
          'The view count under a video',
          'A list of trending topics',
          "The follower count on someone's profile",
        ],
        wrong: [
          'The account balance checked before approving a withdrawal',
          'Whether a seat is still free at the final step of booking it',
        ],
        why: 'Counters and rankings tolerate a short delay, so they can be served from caches or replicas and updated asynchronously (eventual consistency). A balance that approves money leaving and a seat being booked are decisions: acting on stale data oversells or overdraws, so they must read the source of truth.',
      },
    ],
  ),

  // ------------------------------------------------------------ Estimation
  ...scenarioFamily(
    'sd-estimation',
    2,
    'A day has 86,400 seconds: round it to 100,000 (10^5) for quick estimates.',
    [
      {
        key: 'seconds-per-day',
        difficulty: 1,
        question: 'For back-of-the-envelope estimates, roughly how many seconds are in a day?',
        correct: 'About 100,000 (exactly 86,400)',
        wrong: ['About 10,000', 'About 1,000,000', 'About 3,600'],
        why: '24 × 60 × 60 = 86,400. Rounding to 10^5 makes "per day" to "per second" conversions a matter of moving the decimal point: 1 million events a day is about 10 per second.',
      },
      {
        key: 'write-qps',
        question:
          'A service creates 100 million new short links per day. What is the average write rate?',
        correct: 'About 1,200 writes per second',
        wrong: [
          'About 120 writes per second',
          'About 12,000 writes per second',
          'About 100,000 writes per second',
        ],
        why: '100,000,000 / 86,400 ≈ 1,157, so about 1,200 per second (or 1,000 with the 10^5 shortcut). Estimates only need the right order of magnitude: 120 or 12,000 would lead to a very different design.',
      },
      {
        key: 'peak-qps',
        difficulty: 3,
        question:
          'A service averages 2,000 reads per second, and evening traffic peaks at about 3 times the average. What should you size the system for?',
        correct: 'About 6,000 reads per second, plus some headroom',
        wrong: [
          '2,000 reads per second: autoscaling covers the peak',
          'About 670 reads per second (2,000 / 3)',
          'About 18,000 reads per second (3 × 3 × 2,000)',
        ],
        why: 'Capacity must cover the peak, not the average: 3 × 2,000 = 6,000 per second, with headroom for growth and failures. Autoscaling helps over minutes, but it only adds capacity after load has risen, so the baseline and scaling limits still have to be planned for the peak.',
      },
      {
        key: 'storage',
        difficulty: 3,
        question:
          'A service stores 100 million new records per day, about 500 bytes each, and keeps them for 5 years. Roughly how much storage is needed (before replication)?',
        correct: 'About 90 TB',
        wrong: ['About 9 TB', 'About 900 TB', 'About 90 GB'],
        why: '100 million × 500 bytes = 50 GB per day. 50 GB × 365 × 5 ≈ 91,000 GB, about 90 TB. Replication (often 3 copies) and indexes multiply that, which is worth saying out loud in an interview.',
      },
      {
        key: 'bandwidth',
        difficulty: 4,
        question:
          'At peak, a photo app serves 10 million photo views per hour, and an average photo is 200 KB. Roughly what outgoing bandwidth is needed?',
        correct: 'About 550 MB per second (roughly 4.5 Gbit/s)',
        wrong: ['About 55 MB per second', 'About 5.5 GB per second', 'About 2 GB per second'],
        why: '10,000,000 / 3,600 ≈ 2,800 views per second. 2,800 × 200 KB ≈ 560,000 KB/s, about 550 MB/s; × 8 bits ≈ 4.4 Gbit/s. Numbers like this are why images are served from a CDN rather than from application servers.',
      },
      {
        key: 'servers',
        difficulty: 4,
        question:
          'Peak load is 50,000 requests per second. A load test shows one application server handles 2,000 requests per second at the target latency. Servers are spread evenly over 3 availability zones, and losing a whole zone must not overload the rest. How many servers do you need?',
        correct:
          'About 39: 13 per zone, so the 26 left after losing a zone still cover the 25 needed',
        wrong: [
          '25: that is exactly 50,000 / 2,000',
          '75: run every server three times over, once per zone',
          '27: the 25 needed plus 2 spares',
        ],
        why: '50,000 / 2,000 = 25 servers must survive a zone failure. With 3 equal zones, the 2 remaining zones must hold all 25, so each zone needs 13 (2 × 13 = 26), and 3 × 13 = 39 in total. 25 has no redundancy, 2 spares cannot replace a zone of 8 or 9 servers, and 75 over-provisions.',
      },
      {
        key: 'cache-memory',
        difficulty: 4,
        question:
          'You want to cache the 20% most popular of 500 million short links. Each cache entry (code, long URL, overhead) takes about 200 bytes. Roughly how much memory is that?',
        correct: 'About 20 GB: a small cache cluster holds it easily',
        wrong: ['About 2 GB', 'About 200 GB', 'About 2 TB'],
        why: '20% of 500 million = 100 million entries. 100,000,000 × 200 bytes = 20,000,000,000 bytes, about 20 GB. That fits in the memory of one or a few cache nodes, so caching the hot set is cheap.',
      },
      {
        key: 'keyspace',
        difficulty: 5,
        question:
          'Short codes use base62 (a to z, A to Z, 0 to 9). The service creates 100 million links per day and never deletes them. Is a 7-character code enough for 100 years?',
        correct:
          'Not quite: 62^7 is about 3.5 trillion codes, but 100 years needs about 3.65 trillion; 8 characters (about 218 trillion) leave ample room',
        wrong: [
          'Yes, easily: 62^7 is about 3.5 quadrillion codes',
          'No: 7 characters only give about 3.5 billion codes, enough for about a month',
          'Yes: 7 characters give 62 × 7 = 434 codes per position, which multiplies to more than enough',
        ],
        why: '62^7 = 3,521,614,606,208 (about 3.5 × 10^12). 100 million × 365 × 100 = 3.65 × 10^12, slightly more. 62^8 ≈ 2.18 × 10^14, about 60 times more than needed. Checking the keyspace like this justifies the code length instead of guessing.',
      },
    ],
  ),

  // ------------------------------------------------------------ API design
  ...scenarioFamily(
    'sd-api-design',
    3,
    'Think about what the client needs, what the browser and network do with each response, and what happens when a request is retried.',
    [
      {
        key: 'create-link',
        difficulty: 2,
        question: 'Which API is the best fit for creating a short link?',
        correct:
          '`POST /v1/links` with the long URL in a JSON body, returning `201 Created` and the new short code',
        wrong: [
          '`GET /v1/createLink?url=...`, returning the short code',
          '`PUT /v1/links/{longUrl}`, with the long URL in the path',
          '`DELETE /v1/links` with the long URL in the body',
        ],
        why: 'Creating a resource whose id the server chooses is a `POST` to the collection, answered with `201 Created`. A `GET` must not change state (caches and crawlers may call it), and a long URL in a path needs awkward encoding.',
      },
      {
        key: 'redirect-status',
        question:
          'Product wants to count every click on a short link for analytics. Which redirect status should the service return?',
        correct:
          '`302 Found` (or `307`): browsers do not cache it, so every click reaches the service',
        wrong: [
          '`301 Moved Permanently`: it is faster and the click is still counted',
          '`200 OK` with the long URL in the response body',
          '`404 Not Found` with a `Location` header',
        ],
        why: 'Browsers cache a `301` and go straight to the long URL next time, so repeat clicks never reach the service and are not counted. A `302` or `307` asks the browser to come back each time. `301` suits links whose clicks you do not need to see, because it reduces load.',
      },
      {
        key: 'pagination',
        question:
          'A feed API returns posts newest first, and new posts are added constantly. Users report seeing the same post twice when they load the next page. What pagination fits?',
        correct:
          'Cursor-based pagination: `?after=<cursor>&limit=20`, where the cursor marks the last item already returned',
        wrong: [
          'Offset pagination: `?page=2&size=20`, with a smaller page size',
          'Return the whole feed in one response so pages cannot shift',
          'Offset pagination, cached for an hour so pages stay stable',
        ],
        why: 'With offsets, every new post at the top shifts the list, so page 2 repeats items from page 1 (or skips some on deletes). A cursor continues after a specific item, so inserts at the top do not affect the next page, and the database can seek directly with an index instead of counting past the offset.',
      },
      {
        key: 'idempotency',
        difficulty: 4,
        question:
          'A mobile app retries `POST /payments` when the response times out, and some customers are charged twice. What fixes this at the API level?',
        correct:
          'The client sends an idempotency key with each payment; the server stores the key with its result and returns that stored result for any repeat',
        wrong: [
          'Change the endpoint to `PUT /payments`, since `PUT` is idempotent',
          'Increase the client timeout so retries happen less often',
          'Rate-limit each customer to one payment per minute',
        ],
        why: 'A timeout does not tell the client whether the payment happened, so retries are necessary and the server must recognize them. Storing a client-generated key with the outcome makes repeats safe. Changing the verb alone does nothing: the server still processes each request as new. A longer timeout or a rate limit only makes duplicates rarer, or blocks legitimate payments.',
      },
    ],
  ),

  // ---------------------------------------------------------- The round
  ...scenarioFamily(
    'sd-interview-round',
    4,
    'Interviewers look for a structured approach and explicit trade-offs backed by numbers, not for one perfect architecture.',
    [
      {
        key: 'time-plan',
        question: 'Which time plan for a 45-minute design round works best?',
        correct:
          'About 5 minutes on requirements, 5 on estimates and the API, 10 to 15 on a high-level design, about 15 on deep dives, and the last minutes on bottlenecks and a wrap-up',
        wrong: [
          'About 25 minutes on requirements so nothing is missed, then the design',
          'Skip requirements and spend the whole time on a deep dive into the database',
          'About 30 minutes drawing every component in full detail, then requirements',
        ],
        why: 'A complete, simple design early on gives the deep dives something to improve. Spending most of the time on requirements or on detailed drawings leaves no room for the trade-off discussion that interviewers weigh most, and diving into one component first risks designing the wrong system.',
      },
      {
        key: 'sql-or-nosql',
        difficulty: 5,
        question:
          'The interviewer asks: "SQL or NoSQL for the short-link table?" Which answer is strongest?',
        correct:
          'Reason from the access pattern: lookups by a single key, no joins, billions of rows. A key-value store scales out easily; a relational database with an index also works but needs sharding at this size. State the trade-off and pick one',
        wrong: [
          'NoSQL, because NoSQL databases are always faster than SQL databases',
          'SQL, because NoSQL databases cannot store data durably',
          'It does not matter for this design, so move on to the next component',
        ],
        why: 'Interviewers want the reasoning: the access pattern (point reads by key), the volume and the consistency needs decide the store. Blanket claims ("always faster", "not durable") are false: performance depends on the workload, and mainstream NoSQL stores persist and replicate data.',
      },
      {
        key: 'writes-grow',
        difficulty: 5,
        question:
          'You proposed a single PostgreSQL primary with read replicas. The interviewer says: "Writes will grow 50 times." Which response is best?',
        correct:
          'Estimate the new write rate against what one primary can sustain; if it is too high, partition the data by a key that spreads writes (such as a hash of the short code) and explain what gets harder: cross-partition queries and rebalancing',
        wrong: [
          'Add more read replicas so the primary has less work',
          'Put a cache in front of the database to absorb the extra writes',
          'Move to a bigger machine; vertical scaling always covers 50 times more load',
        ],
        why: 'Every write still goes to the one primary: replicas only take reads, and a read cache does not reduce writes. A bigger machine buys some time but has a hard ceiling. Quantifying first, then partitioning on a well-spread key, and naming its costs, is the answer interviewers look for.',
      },
    ],
  ),
];
