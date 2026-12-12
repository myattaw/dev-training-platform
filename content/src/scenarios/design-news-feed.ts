import type { ScenarioSource } from '@pracstack/content-model';
import { plain, sql, text } from '../skill-mastery/helpers';
import { blanks, multiple, questionTask, single } from './builders';

const ID = 'design-news-feed';

export const designNewsFeed: ScenarioSource = {
  id: ID,
  version: 1,
  title: 'Design a News Feed',
  summary:
    'Replace a home timeline that joins follows and posts on every read with a feed that serves 23,000 reads a second: fan-out strategies, celebrity accounts, feed caches, cursors, media, counters and consistency.',
  difficulty: 'hard',
  estimatedMinutes: 50,
  technologies: ['System design', 'Caching', 'Message queue', 'Object storage', 'CDN'],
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
      'Fernhollow (a fictional photo and short-text social app) shows every user a home feed: the latest posts from the accounts they follow, newest first, with photos, like counts and infinite scroll. The feed was built when the app had a few hundred thousand users, and it now times out every evening.',
      'Today Fernhollow has 600 million registered users, 300 million of them active in a month and 200 million active on a given day. Each daily user opens the feed about 10 times a day, so the service answers about 2 billion feed requests a day, with an evening peak about 3 times the average. Users publish 50 million posts a day. The author of a typical post has about 200 followers, and an average user follows about 300 accounts (the maximum is 5,000).',
      'A small number of accounts are enormous: about 4,000 accounts have more than 1 million followers, the largest has 30 million. Together they publish about 12,000 posts a day, and each of those posts reaches 2.5 million followers on average.',
      'The current feed is one SQL query that joins follows and posts for every request. A colleague has drafted a replacement: a fan-out worker that copies each new post into its followers’ feeds in Redis. Both drafts and a slow-query log from last night are below. You are reviewing the design: work through it in the order you would in a system design interview.',
    ),
    {
      kind: 'diagram',
      mermaid: `flowchart LR
  app["Mobile and web clients"] --> lb["Load balancer"]
  lb --> api["Feed and post API servers"]
  api -->|"feed query: join follows and posts, sort, OFFSET"| db[("PostgreSQL primary: users, follows, posts with image bytes, like counts")]
  api -.->|"proposed: fan out each new post inside the request"| redis[("Redis: one list per follower")]`,
      caption:
        'The current design: clients reach the feed and post API servers through a load balancer, and every feed request runs a join of follows and posts in one PostgreSQL primary that also stores image bytes and like counts. The dashed arrow is the proposed change: the post request itself copies each new post into a Redis list per follower.',
    },
  ],
  requirements: [
    { kind: 'heading', text: 'Functional' },
    {
      kind: 'list',
      items: [
        'Publish a post with text and up to 4 photos; delete your own post.',
        'Follow and unfollow accounts.',
        'Home feed: posts from followed accounts, newest first, in pages of 20 with infinite scroll back through at least the latest 500 posts. Scrolling must not show duplicates or skip posts when new posts arrive meanwhile.',
        'Like and unlike a post (once per user); posts show a like count that may lag a few seconds.',
        'Optional push notification when a chosen account posts (users opt in per account).',
        'A ranked feed is planned for next year; the architecture must leave room for it, but the launch feed is chronological.',
      ],
    },
    { kind: 'heading', text: 'Non-functional' },
    {
      kind: 'list',
      items: [
        'Feed reads: 99.95% availability, first page under 200 ms at the 99th percentile measured at the server.',
        'An author sees their own new post in their feed immediately; followers see it within 10 seconds normally and within a minute at peak.',
        'Users returning after months away get a useful feed on their first request, without a long wait.',
        'Photos load fast worldwide.',
      ],
    },
  ],
  acceptanceCriteria: [
    'Estimates of request rates and fan-out write volume are correct, including the share caused by very large accounts.',
    'The cause of the slow feed query is identified from the log, and a fan-out strategy is chosen that handles celebrity accounts.',
    'The fan-out worker is asynchronous, idempotent, bounded in memory and skips inactive followers.',
    'Feed cache size is estimated, and the feed stores references rather than copies of posts.',
    'Pagination is stable under new posts, media is served from object storage through a CDN, counters are aggregated asynchronously, and authors read their own posts.',
  ],
  artifacts: [
    {
      id: 'feed-query',
      title: 'Schema and feed query (current, PostgreSQL)',
      description: 'The tables and the query that builds every home feed page today.',
      snippet: sql(`CREATE TABLE follows (
  follower_id BIGINT NOT NULL,
  followee_id BIGINT NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (follower_id, followee_id)
);

CREATE TABLE posts (
  id          BIGSERIAL PRIMARY KEY,
  author_id   BIGINT NOT NULL,
  body        TEXT,
  image       BYTEA,                 -- photo bytes stored in the row
  like_count  INT NOT NULL DEFAULT 0, -- UPDATE ... + 1 on every like
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX posts_author_created_idx ON posts (author_id, created_at DESC);

-- GET /api/feed?page=N   (20 posts per page)
SELECT p.id, p.author_id, p.body, p.image, p.like_count, p.created_at
FROM posts p
JOIN follows f ON f.followee_id = p.author_id
WHERE f.follower_id = $1
ORDER BY p.created_at DESC
LIMIT 20 OFFSET ($2 - 1) * 20;`),
    },
    {
      id: 'slow-query-log',
      title: 'Slow-query log, evening peak (excerpt)',
      description:
        'Two feed queries from last night’s peak with their plans, and the hour’s summary.',
      snippet:
        plain(`2027-03-14 19:02:11 UTC  duration: 2412 ms  user_id=88213045  follows=1840  page=1
  Limit  rows=20
    Sort (top-N heapsort)  sort key: p.created_at DESC
      Nested Loop  rows=412,160
        Index Scan using follows_pkey on follows f        rows=1,840
        Index Scan using posts_author_created_idx on posts p
                                                          rows=224 (average per loop)

2027-03-14 19:02:12 UTC  duration: 3105 ms  user_id=10334871  follows=2210  page=4
  Limit  rows=20  (offset 60)
    Sort (top-N heapsort)  sort key: p.created_at DESC
      Nested Loop  rows=503,880
        Index Scan using follows_pkey on follows f        rows=2,210
        Index Scan using posts_author_created_idx on posts p
                                                          rows=228 (average per loop)

summary 19:00-20:00: feed queries 250,000,000  p50 310 ms  p99 2,950 ms
                     CPU on primary 97%, read replicas lag 40 s`),
    },
    {
      id: 'fanout-worker-draft',
      title: 'Fan-out worker (proposed draft)',
      description:
        'The colleague’s replacement: copy each new post into every follower’s Redis list.',
      snippet: plain(`// Called inside POST /api/posts, after the INSERT INTO posts.
// The request returns 201 Created only when fanOut() has finished.
async function fanOut(post) {
  // every follower, in one result set
  const followers = await db.query(
    'SELECT follower_id FROM follows WHERE followee_id = $1', [post.authorId]);

  for (const row of followers.rows) {
    // whole post: text, photo URLs, like count, author name and avatar
    await redis.lpush('feed:' + row.follower_id, JSON.stringify(post));
  }
}

// GET /api/feed  ->  LRANGE feed:<user> 0 19, then parse each JSON entry`),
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
          'Before choosing between fan-out designs, which questions are worth settling with the interviewer (or Product) because the answer changes the architecture? Select all that apply.',
        options: [
          {
            text: 'How skewed are follower counts: how many accounts have millions of followers, and how often do they post?',
            correct: true,
          },
          {
            text: 'How quickly must followers see a new post, and must authors see their own post at once?',
            correct: true,
          },
          {
            text: 'Is the feed chronological, ranked, or planned to become ranked later?',
            correct: true,
          },
          {
            text: 'Which JSON serialization library the post service uses',
            correct: false,
          },
          {
            text: 'What shade of blue the like button uses in dark mode',
            correct: false,
          },
        ],
        hint: 'A useful clarifying question has an answer that would make you draw different boxes or move work between the write path and the read path.',
        why: 'Follower skew decides whether pure fan-out on write is affordable: one account with 30 million followers turns a single post into 30 million feed writes. The freshness requirement sets how much lag the asynchronous fan-out may have and whether the author needs a special path to see their own post. Ranking changes what the feed cache holds (candidates to score rather than a final ordered list) and adds a ranking step to the read path. The serialization library and the button color are implementation and design details that do not change the architecture.',
      }),
    ),
    questionTask(
      'capacity-estimates',
      'Estimate the load and the fan-out writes',
      blanks({
        id: `${ID}-capacity-estimates`,
        difficulty: 3,
        prompt:
          'From the numbers in the context (86,400 seconds in a day), estimate the averages. Answer with plain numbers.',
        template:
          plain(`new posts per second (nearest ten):                          {{blank:posts}}
feed requests per second (nearest thousand):                 {{blank:reads}}
feed inserts per day from regular accounts (billions):       {{blank:regular}}
feed inserts per day if large accounts also fan out (billions): {{blank:celebrity}}`),
        accepted: {
          posts: ['580', '~580', '580/s', '580 /s'],
          reads: [
            '23000',
            '23,000',
            '~23000',
            '~23,000',
            '23k',
            '23K',
            '~23k',
            '~23K',
            '23000/s',
            '23,000/s',
          ],
          regular: ['10', '~10', '10.0', '10 billion', '10b', '10B', '10 B', '10 bn', '10bn'],
          celebrity: ['30', '~30', '30.0', '30 billion', '30b', '30B', '30 B', '30 bn', '30bn'],
        },
        hint: 'A feed insert happens once per follower of each post. Treat the posts by large accounts separately from everyone else’s, using the averages given for each group.',
        why: [
          {
            kind: 'list',
            items: [
              'Posts: 50,000,000 / 86,400 = 578.7, about 580 a second on average and about 1,700 at a 3x peak.',
              'Feed requests: 200 million daily users x 10 opens = 2,000,000,000 a day; / 86,400 = 23,148, about 23,000 a second, roughly 70,000 at peak. Reads outnumber posts 40 to 1.',
              'Regular fan-out: (50,000,000 - 12,000) posts x 200 followers = 9.998 billion, about 10 billion feed inserts a day, or about 116,000 a second.',
              'Large accounts: 12,000 posts x 2,500,000 followers = 30,000,000,000, 30 billion inserts a day. Posts by large accounts are 0.024% of all posts (12,000 / 50 million) but would cause three times as many feed writes as everyone else together, and each one arrives as a single burst of millions of writes.',
            ],
          },
        ],
      }),
    ),
    questionTask(
      'diagnose-feed-query',
      'Diagnose the slow feed query',
      single({
        id: `${ID}-diagnose-feed-query`,
        difficulty: 3,
        prompt:
          'Read the slow-query log. What is the main reason the current feed is slow and cannot be fixed by tuning?',
        correct:
          'Every request rebuilds the feed from scratch: it walks the posts of each followed account (412,160 rows for one reader) and sorts them, so the cost grows with the follow count and is paid again on each of about 23,000 reads a second',
        wrong: [
          'The posts table is missing an index on (author_id, created_at); adding it would turn the nested loop into a single index lookup',
          'Only deep pages are slow because of OFFSET; the first page is cheap, so the fix is to stop users from scrolling past page 3',
          'The connection pool is too small; doubling it would let the primary run twice as many queries and bring the 99th percentile down',
        ],
        hint: 'Look at what the plan reads for page 1, and which indexes it already uses.',
        why: 'The plan already uses `posts_author_created_idx`, so an index is not missing. Page 1 takes 2.4 s, so OFFSET is not the main cause (although it does add the skipped rows to every deeper page). The join reads 1,840 x 224 = 412,160 rows to return 20, and that work repeats on every open: 250 million queries in the peak hour (about 69,000 a second) with the primary at 97% CPU, where more connections would only add contention. The feed is read about 40 times for every post written, so it is cheaper to do the merge work once when a post is written (fan-out on write) and make the read a lookup of a precomputed list.',
      }),
    ),
    questionTask(
      'fanout-strategy',
      'Choose a fan-out strategy',
      single({
        id: `${ID}-fanout-strategy`,
        difficulty: 5,
        prompt:
          'Feeds will be precomputed. About 4,000 accounts have over 1 million followers (the largest 30 million), and the requirement is that followers see a post within 10 seconds. Which strategy fits?',
        correct:
          'Hybrid: fan out on write for accounts under a follower threshold (around 1 million); posts from accounts above it are not copied, and each feed read merges the reader’s precomputed list with the recent posts of the large accounts they follow',
        wrong: [
          'Fan out on write for every account and add fan-out workers until large accounts keep up, because writes are cheap in Redis',
          'Keep fan-out on read for everyone and remove the load from the primary by adding more read replicas of the posts database',
          'Fan out on write for every account, but deliver each large account’s post to a random 10% of its followers to cap the write cost',
        ],
        hint: 'Compare where each option spends work: per post written, per follower, or per feed read. Then check each against every requirement.',
        why: [
          ...text(
            'Pushing to everyone means 30 billion extra writes a day from 12,000 posts, and a single post by the largest account is 30 million writes: even with the whole fleet’s average fan-out capacity of about 116,000 inserts a second, that one post would take 30,000,000 / 116,000 = about 260 seconds to reach everyone and delay every other post queued behind it. More workers raise cost without removing the burst.',
            'Fan-out on read for everyone is the current design; replicas spread the same per-read merge across more machines but each request still reads hundreds of thousands of rows, and the log already shows replicas 40 seconds behind. Sampling followers simply breaks the feed for 90% of them.',
            'The hybrid keeps writes proportional to normal follower counts, and the read side merges only a handful of short lists (a user follows a few large accounts, whose recent posts are kept in a hot cache) instead of hundreds. The threshold is a tuning knob: it can also consider how often an account posts.',
          ),
        ],
      }),
    ),
    questionTask(
      'review-fanout-worker',
      'Review the fan-out worker',
      multiple({
        id: `${ID}-review-fanout-worker`,
        difficulty: 4,
        prompt: 'Which changes to the drafted fan-out worker are right? Select all that apply.',
        options: [
          {
            text: 'Return 201 once the post is stored and a "post created" event is published to a durable queue; separate workers consume the event and retry on failure',
            correct: true,
          },
          {
            text: 'Store only the post id in each feed, in a sorted set scored by post time so a retried batch does not create duplicates, and trim every feed to its newest 500 entries',
            correct: true,
          },
          {
            text: 'Read followers in pages of a few thousand, write each page with one pipelined round trip, and skip followers who have not opened the app for 30 days',
            correct: true,
          },
          {
            text: 'Keep the whole post JSON in each feed entry, because the feed read then needs no second lookup and is faster',
            correct: false,
          },
          {
            text: 'Run the fan-out in the same database transaction as the post insert, so a post is never delivered to only some followers',
            correct: false,
          },
        ],
        hint: 'Look at what happens to the post request, to Redis memory, and to the worker process when an author with 2 million followers posts, and again when the worker crashes halfway.',
        why: 'Inside the request, fan-out makes the author wait for every follower write (minutes for a large account) and loses the remaining writes if the server dies; a durable queue with retries makes delivery reliable and the request fast. Retries mean at-least-once delivery, so writes must be idempotent: a sorted set member is the post id itself, so adding it twice changes nothing, whereas `LPUSH` would duplicate it. Without a trim, lists grow forever. Loading every follower in one result set can hold millions of rows in memory, and one round trip per follower wastes time; pages plus pipelining fix both. Users inactive for 30 days would just accumulate entries nobody reads; their feed is rebuilt when they return. A full post copy is about 1 KB versus 8 bytes for an id, so it multiplies memory over a hundredfold, and edits, deletions and like counts go stale in every copy. A database transaction cannot include Redis writes, and holding one open over millions of writes would block the primary.',
      }),
    ),
    questionTask(
      'feed-cache-size',
      'Size the feed cache',
      blanks({
        id: `${ID}-feed-cache-size`,
        difficulty: 3,
        prompt:
          'Feeds are kept for the 300 million monthly active users, capped at 500 entries of one 8-byte post id each. Estimate the raw size, before data-structure overhead and replication. Use 1 TB = 10^12 bytes and answer with plain numbers.',
        template: plain(`bytes per user feed:                              {{blank:peruser}}
all feeds (TB):                                   {{blank:total}}
all feeds if each entry held a 1 KB post copy (TB): {{blank:copies}}`),
        accepted: {
          peruser: [
            '4000',
            '4,000',
            '~4000',
            '~4,000',
            '4000 B',
            '4,000 B',
            '4000 bytes',
            '4,000 bytes',
            '4 KB',
            '4KB',
            '4 kB',
            '4kB',
            '4 kb',
            '4kb',
          ],
          total: ['1.2', '~1.2', '1.2 TB', '1.2TB', '1.2 tb', '1.2tb'],
          copies: ['150', '~150', '150 TB', '150TB', '150 tb', '150tb'],
        },
        hint: 'Multiply entries by entry size for one user, then by the number of users whose feeds are kept. For the last line, change only the entry size.',
        why: [
          {
            kind: 'list',
            items: [
              'Per user: 500 x 8 B = 4,000 B, about 4 KB.',
              'All feeds: 300,000,000 x 4,000 B = 1.2 x 10^12 B = 1.2 TB. Real data structures add per-entry overhead (a Redis sorted set can take several times the raw size), and replicas double it again, so plan memory for a multiple of this figure, spread across a cluster.',
              'With post copies: 500 x 1,000 B = 500,000 B per user, and 300,000,000 x 500,000 B = 1.5 x 10^14 B = 150 TB, 125 times as much. Storing ids and hydrating them from a post cache is what keeps the feed tier affordable.',
            ],
          },
        ],
      }),
    ),
    questionTask(
      'paginate-feed',
      'Paginate the feed',
      single({
        id: `${ID}-paginate-feed`,
        difficulty: 3,
        prompt:
          'New posts are added to the top of a feed while the user scrolls. How should `GET /api/feed` page through it so that nothing is shown twice or skipped?',
        correct:
          'Return an opaque cursor that encodes the position of the last item sent (its post time and id); the next request asks for the items strictly older than that position',
        wrong: [
          'Keep `?page=N` and compute OFFSET (N - 1) x 20 against the cached list instead of the database, since reading Redis is fast',
          'Send all 500 entries of the feed in the first response so that the client never needs to ask for another page',
          'Keep page numbers but base64-encode them, so that clients cannot jump to arbitrary pages',
        ],
        hint: 'Imagine five new posts arrive between the first and the second request. Where does each approach start the second page?',
        why: 'An offset counts positions from the top, and the top moves: if 5 posts arrive between requests, page 2 at offset 20 starts at what used to be position 15, so 5 posts are shown again (and deletions skip posts instead). A cursor names a position in the data itself, the last post id sent, so "older than this id" is the same set no matter what arrives above it; including the id breaks ties between posts with the same timestamp, and keeping it opaque lets the server change the encoding (for example to a ranking score later). Sending all 500 entries means hydrating 500 posts and their photos per open when most users look at the first 20. Encoding a page number changes how it looks, not how it behaves.',
      }),
    ),
    questionTask(
      'media-counters-notifications',
      'Media, like counts and notifications',
      multiple({
        id: `${ID}-media-counters-notifications`,
        difficulty: 3,
        prompt:
          'A viral post can collect 50,000 likes a minute, and about 10 million photos are uploaded a day. Which decisions are right? Select all that apply.',
        options: [
          {
            text: 'Clients upload photos straight to object storage with a short-lived pre-signed URL; the post stores only the object keys, and resized versions are served through a CDN',
            correct: true,
          },
          {
            text: 'Record each like as a row keyed by (user, post) so it happens once, publish a like event, and have a consumer add up counts in batches every few seconds into a counter the feed reads',
            correct: true,
          },
          {
            text: 'Send "new post" push notifications from their own queue and workers, rate-limited, separate from feed fan-out, so a slow push provider cannot delay feeds',
            correct: true,
          },
          {
            text: 'Keep photo bytes in the posts table so that a post and its photo are written in one transaction',
            correct: false,
          },
          {
            text: 'Keep incrementing `like_count` with an UPDATE per like, because an exact count on every request is worth the cost',
            correct: false,
          },
        ],
        hint: 'For each piece of data, ask how big it is, how often it changes, and whether readers need it exact.',
        why: 'Photos are megabytes each: 10 million a day at about 2 MB with their resized versions is about 20 TB a day, far beyond what belongs in a relational table, and serving them from the database puts every image view on the primary. Object storage is cheap and durable, pre-signed URLs keep upload bytes off the API servers, and a CDN serves them close to users worldwide. 50,000 likes a minute is about 830 updates a second on one row; each takes a row lock, so they queue behind each other. Batching events turns that into one write every few seconds, and the requirement already allows the count to lag, while the (user, post) row keeps likes idempotent. Notifications go to a different system (push providers) with their own rate limits and failures, so isolating them protects feed delivery; for a large account they are sent gradually.',
      }),
    ),
    questionTask(
      'read-own-post',
      'Show authors their own post',
      single({
        id: `${ID}-read-own-post`,
        difficulty: 4,
        prompt:
          'Fan-out is asynchronous and usually finishes within a few seconds, but at peak it can lag up to a minute. Authors must see their own post at once. Which design meets that without slowing down posting?',
        correct:
          'The post request also adds the new post id to the author’s own feed before returning, and the client shows the post immediately from its response; followers still get it through the asynchronous fan-out',
        wrong: [
          'Make the post request wait until fan-out has reached every follower, then return 201, so every reader is consistent',
          'Nothing is needed: the feed is eventually consistent, and a minute of delay is acceptable for authors as well',
          'Set the fan-out queue’s retry delay to zero so that the worker reaches the author’s feed first',
        ],
        hint: 'Only one reader needs the stronger guarantee. Give that reader a separate path instead of strengthening everyone’s.',
        why: 'This is read-your-own-writes consistency: only the author needs to see the post immediately, so one extra write to one feed (8 bytes, a single round trip) gives the guarantee and costs nothing for everyone else. Waiting for the whole fan-out would make a post by an account with 2 million followers take about 2,000,000 / 116,000 = 17 seconds of the whole fleet’s fan-out capacity, and much longer in practice, before the author gets a response. Doing nothing breaks a stated requirement, and the retry delay has nothing to do with the order in which a worker processes followers, so it guarantees nothing.',
      }),
    ),
  ],
  limitations:
    'This case study is assessed by the structured questions only: each checks one design decision against a fixed answer. Your own free-form design (diagrams, estimates, the trade-offs you would argue in an interview) is not graded. Sketch it first, then compare it with the model answer, which shows one good design among several reasonable ones.',
  modelAnswer: [
    { kind: 'heading', text: 'Scope' },
    ...text(
      'In scope: publishing and deleting posts, following, the home feed with infinite scroll, photos, likes, opt-in notifications for new posts, and how the design leaves room for ranking. Out of scope for this round: search, comments, direct messages, the ranking model itself, and moderation.',
      'The feed is read about forty times for every post written, follower counts are extremely skewed, and the read has a tight latency budget. Those three facts drive the design: move work from reads to writes, except where a single write would explode.',
    ),
    { kind: 'heading', text: 'Estimates' },
    {
      kind: 'list',
      items: [
        'Posting: 50 million a day is close to 580 a second, about 1,700 at the evening peak.',
        'Feed opens: 2 billion a day, roughly 23,000 a second and around 70,000 at peak.',
        'Fan-out from ordinary accounts: about 200 followers per post gives around 10 billion feed entries a day, near 116,000 a second (and fewer once inactive followers are skipped).',
        'Fan-out from the 4,000 largest accounts would add another 30 billion a day from only 12,000 posts, so those accounts are handled on the read side instead.',
        'Feed cache: 300 million feeds of up to 500 ids at 8 bytes is about 1.2 TB raw; with structure overhead and a replica, plan several terabytes of memory across a Redis cluster.',
        'Posts: about 1 KB of text and metadata each, so around 50 GB a day, roughly 18 TB a year.',
        'Photos: around 10 million a day at about 2 MB including resized versions, roughly 20 TB a day or 7 PB a year, in object storage.',
      ],
    },
    { kind: 'heading', text: 'API' },
    {
      kind: 'code',
      code: `POST   /api/media/upload-url        -> { uploadUrl (pre-signed, 10 min), objectKey }
POST   /api/posts                   (Idempotency-Key header)
         { text, mediaKeys[] }      -> 201 Created { post }
DELETE /api/posts/{postId}          -> 204
PUT    /api/follows/{accountId}     -> 204      DELETE /api/follows/{accountId} -> 204
GET    /api/feed?limit=20&cursor=<opaque>
         -> 200 { items: [post with author, media URLs, likeCount, likedByMe], nextCursor }
PUT    /api/posts/{postId}/like     -> 204      DELETE /api/posts/{postId}/like -> 204
PUT    /api/accounts/{accountId}/notify  -> 204 (opt in to new-post notifications)`,
    },
    ...text(
      'The cursor is opaque to clients. Today it holds the last post id returned (ids are time-ordered, so the id alone fixes the position and breaks ties); when ranking arrives it can hold a ranking session id and offset into a frozen ranked list without any client change. Likes and follows use PUT and DELETE, which are naturally idempotent, so retries are safe.',
    ),
    { kind: 'heading', text: 'Data model' },
    {
      kind: 'code',
      code: `posts             partition key post_id (64-bit, time-ordered, Snowflake-style)
  post_id, author_id, text, media_keys[], created_at, deleted
posts_by_author   partition key author_id, sort key post_id DESC (ids only)
followers         partition key followee_id -> follower_id        (for fan-out)
following         partition key follower_id -> followee_id, is_large   (for reads)
likes             partition key post_id, sort key user_id          (one like per user)
like_counts       post_id -> count                                 (written in batches)

Redis
  feed:{userId}        sorted set, member post_id, score post_id, newest 500 kept
  author:{authorId}    sorted set of the newest 100 post ids (kept for large accounts)
  post:{postId}        hydrated post (text, author, media URLs), cache-aside
  last_seen:{userId}   when the user last opened the app`,
    },
    ...text(
      'Posts, the follow graph and likes live in a horizontally partitioned store (Cassandra, DynamoDB or sharded MySQL all work): every access is by one key, the volumes are tens of terabytes, and no feed query needs a join. The follow graph is stored twice, once per direction, because fan-out asks "who follows this author" and the read path asks "which large accounts does this user follow"; a follow writes both rows.',
    ),
    { kind: 'heading', text: 'Fan-out: push for most, pull for the largest' },
    ...text(
      'A post is written to the posts store and to `posts_by_author`, added to the author’s own feed, and a "post created" event goes to a Kafka topic, all before the 201 response. Fan-out workers consume the topic. For an author under the threshold (about 1 million followers, tunable) they page through the followers in batches of a few thousand, drop those whose `last_seen` is older than 30 days, and pipeline one `ZADD` plus a trim per follower. Because the member is the post id, a redelivered batch rewrites the same entries and creates no duplicates.',
      'Authors above the threshold are not fanned out at all. Their recent post ids sit in a small per-author list in Redis, replicated and cached in each feed server’s memory for a second or two, since every reader of those accounts hits the same keys. At read time the feed service merges the reader’s own feed with the lists of the few large accounts they follow, which is a merge of perhaps ten short sorted lists rather than hundreds of thousands of rows.',
    ),
    { kind: 'heading', text: 'Reading the feed' },
    {
      kind: 'diagram',
      mermaid: `sequenceDiagram
  participant C as Client
  participant F as Feed service
  participant R as Redis feed cache
  participant G as Follow graph
  participant P as Post cache and store
  C->>F: GET /api/feed with cursor
  F->>R: newest 20 ids in feed:user older than cursor
  R-->>F: post ids
  F->>G: large accounts this user follows
  G-->>F: account ids
  F->>R: recent ids from each author list
  R-->>F: post ids
  F->>F: merge lists, keep 20, drop unfollowed authors
  F->>P: get posts by id, batched
  P-->>F: posts, deleted ones filtered out
  F-->>C: 20 posts with media URLs, counts and next cursor`,
      caption:
        'Sequence of a feed read: the feed service takes the 20 newest ids older than the cursor from the user’s feed in Redis, looks up which large accounts the user follows and fetches their recent post ids, merges the lists and drops authors no longer followed, hydrates the posts from the post cache in one batch, and returns them with a cursor for the next page.',
    },
    ...text(
      'Hydration is a batched multi-get from the post cache with the posts store behind it; like counts come from the counter cache and media URLs point at the CDN. Deleted posts and posts from authors the user has unfollowed are filtered here rather than chased through millions of feeds, and a background job removes them lazily. The first page needs one feed range read, one small graph lookup, a handful of author lists and one batched hydration, which fits comfortably in 200 ms.',
    ),
    { kind: 'heading', text: 'Inactive and returning users' },
    ...text(
      'Feeds exist only for users seen in the last 30 days, so fan-out does not write into lists nobody reads, and their memory is reclaimed. When an inactive user returns, the feed service sees no `feed:` key, builds a first page on the fly from `posts_by_author` for the accounts they follow (bounded to the last few days and a capped number of accounts), returns it, and writes the result into the cache so normal push delivery resumes. That one read is slower than usual but stays within a second.',
    ),
    { kind: 'heading', text: 'Consistency' },
    ...text(
      'The feed is eventually consistent by design: followers get a post when the fan-out worker reaches them, normally within seconds. The one exception is the author, who must see their post at once; writing it into the author’s own feed synchronously, and having the app render it from the response, provides read-your-own-writes for exactly that reader. Unfollows and deletions are applied as read-time filters, so they take effect immediately even though old feed entries linger briefly.',
    ),
    { kind: 'heading', text: 'Media, likes and notifications' },
    {
      kind: 'list',
      items: [
        'Photos: the app asks for a pre-signed URL and uploads directly to object storage; an image pipeline produces resized versions; posts keep only object keys; the CDN serves the images with long cache lifetimes because the keys never change.',
        'Likes: the `likes` row is the source of truth and makes a like idempotent. A like event goes to a stream, and an aggregator adds counts per post every few seconds into `like_counts` and the counter cache. A viral post becomes a few writes a minute instead of hundreds a second, and the displayed number may trail by seconds.',
        'Notifications: a separate consumer of the "post created" topic looks up who opted in for that author and hands batches to the push providers at a controlled rate. Large accounts’ notifications are spread over a few minutes, and a push outage never blocks feeds.',
      ],
    },
    { kind: 'heading', text: 'Final architecture' },
    {
      kind: 'diagram',
      mermaid: `flowchart LR
  client["Mobile and web clients"] --> cdn["CDN for photos"]
  cdn --> obj[("Object storage")]
  client -->|"pre-signed upload"| obj
  client --> lb["Load balancer"]
  lb --> postsvc["Post service"]
  lb --> feedsvc["Feed service"]
  postsvc --> store[("Posts, follow graph, likes: partitioned store")]
  postsvc --> kafka["Kafka: post and like events"]
  kafka --> fanout["Fan-out workers"]
  kafka --> notify["Notification workers"]
  kafka --> counts["Like count aggregator"]
  fanout --> feeds[("Redis feed cache")]
  fanout --> store
  notify --> push["Push providers"]
  counts --> store
  feedsvc --> feeds
  feedsvc --> postcache[("Post and counter cache")]
  postcache --> store
  feedsvc -.->|"later"| rank["Ranking service"]`,
      caption:
        'Final architecture: clients load photos from a CDN in front of object storage and upload photos there directly. API calls go through a load balancer to a post service and a feed service. The post service writes to a partitioned store and publishes events to Kafka, which feeds fan-out workers writing to the Redis feed cache, notification workers calling push providers, and a like count aggregator. The feed service reads the feed cache and a post and counter cache backed by the store, and can call a ranking service later.',
    },
    { kind: 'heading', text: 'Ranking without redesign' },
    ...text(
      'The cached feed is a candidate list. A ranked feed takes the newest few hundred candidates, fetches features (author affinity, engagement so far, age), scores them in a ranking service, and stores the ranked order for the session so the cursor stays stable while the user scrolls. Nothing in fan-out, storage or hydration changes; ranking adds one step between merging and hydrating.',
    ),
    { kind: 'heading', text: 'Trade-offs' },
    {
      kind: 'list',
      items: [
        'Push makes reads cheap at the price of write amplification and memory for precomputed feeds; the threshold for large accounts caps the amplification, and the cost moves to a small merge on every read.',
        'Followers see posts seconds late, and briefly see posts from accounts they just unfollowed until the read filter catches them; in exchange the post request stays fast and independent of follower count.',
        'Ids in the feed plus hydration mean two lookups per page instead of one, but keep the feed tier more than a hundred times smaller and let edits and deletions show everywhere at once.',
        'Approximate, batched like counts trade a few seconds of accuracy for removing hot-row contention.',
        'Dropping feeds of inactive users saves memory and writes, at the cost of a slower first open after a long absence.',
      ],
    },
    { kind: 'heading', text: 'What I would do at 10x' },
    ...text(
      'At 2 billion daily users and 500 million posts a day, ordinary fan-out reaches about 100 billion entries a day (well over a million a second), feeds need tens of terabytes of memory, and reads approach 700,000 a second at peak.',
    ),
    {
      kind: 'list',
      items: [
        'Run in several regions: replicate the event stream between regions and let each region fan out into its own feed cache, so reads never cross an ocean.',
        'Lower the large-account threshold dynamically when fan-out lag grows, trading a little more read-time merging for a bounded write queue.',
        'Shrink feeds for less active users (for example 100 entries for weekly visitors) and keep the full 500 only for daily users.',
        'Keep old posts and old likes in cheaper tiered storage; feeds only ever reference recent ones.',
        'Precompute ranking features offline and cache ranked pages for the most active users ahead of their usual opening times.',
      ],
    },
  ],
  designRound: {
    minutes: 45,
    prompt: text(
      'Design the home feed for Fernhollow, a photo and short-text social app with 200 million daily users. Users follow accounts and see their posts in a scrolling feed, newest first; some accounts have tens of millions of followers.',
      'You have 45 minutes. Clarify what you need, estimate the scale, and walk me through your design.',
    ),
    plan: [
      { phase: 'Requirements and scope', minutes: 5 },
      { phase: 'Estimates', minutes: 5 },
      { phase: 'API and data model', minutes: 5 },
      { phase: 'High-level design', minutes: 15 },
      { phase: 'Deep dives: large accounts, cache, consistency', minutes: 12 },
      { phase: 'Wrap-up and scaling', minutes: 3 },
    ],
    rubric: [
      {
        criterion: 'Requirements and scale',
        lookFor: [
          'Asks about follower skew, feed freshness, chronological versus ranked, and media before designing.',
          'Estimates feed reads (about 23,000 a second), posts (about 580 a second) and the read-to-write ratio.',
          'Computes fan-out writes per day and shows that a few large accounts would dominate them.',
        ],
      },
      {
        criterion: 'Fan-out strategy',
        lookFor: [
          'Explains why building the feed on every read does not scale, using the per-read cost.',
          'Chooses a hybrid: push for ordinary accounts, merge large accounts at read time, with a tunable threshold.',
          'Makes fan-out asynchronous through a durable queue, with idempotent writes and retries.',
        ],
      },
      {
        criterion: 'Feed cache',
        lookFor: [
          'Stores post ids (not post copies) per user, capped in length, and hydrates posts from a separate cache.',
          'Estimates the memory (about 1.2 TB raw for 300 million feeds) and accounts for overhead and replicas.',
          'Skips inactive users and rebuilds their feed when they return.',
        ],
      },
      {
        criterion: 'API and pagination',
        lookFor: [
          'Uses an opaque cursor rather than page numbers or offsets, and explains why offsets duplicate or skip posts.',
          'Makes posting retry-safe and separates media upload from post creation.',
        ],
      },
      {
        criterion: 'Data storage, media and counters',
        lookFor: [
          'Partitions posts and the follow graph by key, storing the graph in both directions.',
          'Puts photos in object storage behind a CDN, uploaded with pre-signed URLs.',
          'Aggregates like counts asynchronously instead of updating one hot row per like.',
        ],
      },
      {
        criterion: 'Consistency and reliability',
        lookFor: [
          'Gives the author read-your-own-writes by writing their own feed synchronously, while followers are eventually consistent.',
          'Handles deletions and unfollows with read-time filtering.',
          'Isolates notifications from fan-out and keeps feeds available when the queue lags.',
        ],
      },
      {
        criterion: 'Trade-offs and scaling',
        lookFor: [
          'States what each choice costs (write amplification, staleness, extra lookups) rather than only its benefits.',
          'Describes a credible path to 10x: multiple regions, a dynamic threshold, smaller feeds for light users.',
        ],
      },
    ],
  },
};
