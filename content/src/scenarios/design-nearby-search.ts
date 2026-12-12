import type { ScenarioSource } from '@pracstack/content-model';
import { plain, sql, text } from '../skill-mastery/helpers';
import { blanks, multiple, questionTask, single } from './builders';

const ID = 'design-nearby-search';

export const designNearbySearch: ScenarioSource = {
  id: ID,
  version: 1,
  title: 'Design a Nearby Places Search',
  summary:
    'Turn a slow latitude-and-longitude query into a search that finds restaurants and shops near 100 million daily users in milliseconds: estimates, geospatial indexes, caching, updates, dense and sparse areas, and multiple regions.',
  difficulty: 'hard',
  estimatedMinutes: 45,
  technologies: [
    'System design',
    'Geospatial indexing',
    'Caching',
    'Read replicas',
    'Event streaming',
  ],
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
      'Hearthmap (a fictional local-discovery app) helps people find restaurants, cafés and shops near them. The home screen asks one question, "what is near me?": the app sends the phone’s location, a radius (2 km by default, up to 25 km) and an optional category, and shows the closest matches on a list and a map. Tapping a result opens the place page with opening hours, photos and reviews.',
      'Hearthmap lists 200 million places worldwide and has 100 million daily active users. Places change rarely: owners edit opening hours, new places open and some close, and a new place appearing in search a few minutes after it is added is fine. Searches, on the other hand, are constant, and users expect results to appear in well under a second anywhere in the world.',
      'A pilot in one region ran on a single Places API in front of one PostgreSQL database, and searches got slow as soon as traffic grew. A colleague started a design for the global launch before moving to another team; their worksheet, the slow query and their notes on geohashes are below. You are picking it up in a design review: work through it in the order you would in a system design interview.',
    ),
    {
      kind: 'diagram',
      mermaid: `flowchart LR
  phone["Mobile app"] --> lb["Load balancer"]
  lb --> api["Places API (two instances)"]
  api -->|"search by lat and lng, read place pages, write reviews"| db[("PostgreSQL (one primary)")]
  owner["Owner portal"] --> lb`,
      caption:
        'The pilot architecture: the mobile app and the owner portal reach two Places API instances through a load balancer, and the API runs searches, reads place pages and writes reviews against a single PostgreSQL primary.',
    },
  ],
  requirements: [
    { kind: 'heading', text: 'Functional' },
    {
      kind: 'list',
      items: [
        'Search for places within a radius of a location (500 m to 25 km), optionally filtered by category, ordered by distance; 20 results per page, with further pages on request.',
        'Show a place page: name, address, hours, photos, average rating and the latest reviews.',
        'Users write reviews; owners add, edit and close places.',
        'A new or edited place appears in search within 10 minutes; a closed place disappears within 10 minutes.',
        'In a sparse area, a search should still return something useful rather than an empty list.',
      ],
    },
    { kind: 'heading', text: 'Non-functional' },
    {
      kind: 'list',
      items: [
        'Search: 99.95% availability, under 100 ms at the 99th percentile measured at the server.',
        'Place pages: under 150 ms at the 99th percentile.',
        'Users on every continent; traffic peaks at about 3 times the average in the evening and at weekends.',
        'Results never include a place that lies outside the requested radius.',
      ],
    },
  ],
  acceptanceCriteria: [
    'Estimates for search rate, peak and index size are correct, and the worksheet’s mistake is found.',
    'The slow query is explained, and the replacement uses a real two-dimensional (geospatial) index.',
    'The geohash precision fits the radius, and the search covers the user’s cell and its neighbors, filters by true distance and sorts.',
    'Dense and sparse areas, pagination, the separation of search from place details, and asynchronous updates are handled.',
    'The design serves users in several regions with low latency and survives the loss of a region.',
  ],
  artifacts: [
    {
      id: 'capacity-worksheet',
      title: 'Capacity worksheet (draft)',
      description:
        'Back-of-the-envelope numbers your colleague started. Two lines are unfinished and one is wrong.',
      snippet: plain(`Assumptions
  places worldwide              200,000,000
  daily active users            100,000,000
  searches per user per day     5
  place page views per search   2
  new or edited places per day  500,000
  new reviews per day           5,000,000
  peak / average                3x (evenings, weekends)
  index entry                   ~40 B (place id, lat, lng, cell id, category, rating)
  place record                  ~2 KB (name, address, hours, photo URLs)

Request rates
  searches per day              100,000,000 x 5 = 500,000,000
  searches/s (average)          TODO
  searches/s (peak)             TODO
  place page views/s (average)  1,000,000,000 / 86,400 = ~11,600
  place writes/s                500,000 / 86,400 = ~6

Storage
  place records                 200,000,000 x 2 KB = 400 GB
  location index                200,000,000 x 40 B = 800 GB
  => the index cannot be held in memory; shard it over 8+ servers`),
    },
    {
      id: 'slow-search-query',
      title: 'Slow search query and pilot metrics',
      description:
        'The pilot’s search for restaurants within 2 km of a user at 40.7128, -74.0060, with its query plan and the search dashboard during the evening peak.',
      snippet:
        sql(`-- places has separate B-tree indexes: places_lat_idx (lat) and places_lng_idx (lng).
-- 2 km is 0.018 degrees of latitude; at 40.7 N it is 0.0237 degrees of longitude.
EXPLAIN (ANALYZE, BUFFERS)
SELECT id, name, lat, lng, rating
FROM places
WHERE lat BETWEEN 40.6948 AND 40.7308
  AND lng BETWEEN -74.0297 AND -73.9823
  AND category = 'restaurant'
ORDER BY (lat - 40.7128)^2 + (lng + 74.0060)^2
LIMIT 20 OFFSET 0;

Limit  (actual time=286.902..286.910 rows=20 loops=1)
  ->  Sort  (actual time=286.900..286.905 rows=20 loops=1)
        Sort Key: (((lat - 40.7128) ^ 2) + ((lng + 74.0060) ^ 2))
        Sort Method: top-N heapsort  Memory: 30kB
        ->  Bitmap Heap Scan on places  (actual time=108.551..286.104 rows=1874 loops=1)
              Recheck Cond: ((lat >= 40.6948) AND (lat <= 40.7308)
                             AND (lng >= -74.0297) AND (lng <= -73.9823))
              Filter: (category = 'restaurant')
              Rows Removed by Filter: 7311
              Heap Blocks: exact=8940
              Buffers: shared hit=1215 read=8790
              ->  BitmapAnd  (actual time=107.812..107.813 rows=0 loops=1)
                    ->  Bitmap Index Scan on places_lat_idx  (actual time=61.204..61.204 rows=412630 loops=1)
                          Index Cond: ((lat >= 40.6948) AND (lat <= 40.7308))
                    ->  Bitmap Index Scan on places_lng_idx  (actual time=44.377..44.377 rows=297118 loops=1)
                          Index Cond: ((lng >= -74.0297) AND (lng <= -73.9823))
Planning Time: 0.312 ms
Execution Time: 287.204 ms

-- Search dashboard, pilot region, evening peak (1,200 searches/s)
--   p50 290 ms   p95 980 ms   p99 1,840 ms   database CPU 94%   timeouts 0.7%
--   page 10 and beyond (OFFSET 180+): p50 1,350 ms`),
    },
    {
      id: 'geohash-notes',
      title: 'Geohash precision table (colleague’s notes)',
      description:
        'Approximate geohash cell sizes at the equator, which the colleague collected while looking for alternatives.',
      snippet: plain(`A geohash interleaves longitude and latitude bits and writes them in base32,
5 bits per character. Each extra character splits a cell into 32 smaller ones.
Places that share a longer prefix are usually close together.

precision   cell width x height (at the equator)
    3       156 km   x 156 km
    4       39.1 km  x 19.5 km
    5       4.89 km  x 4.89 km
    6       1.22 km  x 0.61 km
    7       153 m    x 153 m
    8       38.2 m   x 19.1 m

Widths (east-west) shrink with the cosine of the latitude:
at 40.7 N, cos = 0.758, so a precision-5 cell is about 3.7 km wide.

Draft idea: store geohash(lat, lng, 6) in a column with a B-tree index and run
  WHERE geohash = :userCell
for every search.`),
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
          'Before drawing any boxes, which questions are worth settling with the interviewer (or Product) because they change the design? Select all that apply.',
        options: [
          {
            text: 'How many places and daily users are there, and how many searches does a user make?',
            correct: true,
          },
          {
            text: 'How quickly must a new, edited or closed place show up in search results?',
            correct: true,
          },
          {
            text: 'What is the largest search radius, and what should happen when nothing is within it?',
            correct: true,
          },
          {
            text: 'Which map tile style and marker icons will the mobile app draw the results with?',
            correct: false,
          },
          {
            text: 'How many virtual CPUs each search server should have',
            correct: false,
          },
        ],
        hint: 'A good clarifying question has an answer that would make you choose a different architecture.',
        why: 'Volume drives every estimate: the number of places sets the index size, and users times searches sets the request rate. How fresh results must be decides whether updates can flow to the index asynchronously and in batches (minutes) or must be applied synchronously (instantly). The radius range decides which index cell sizes you need, and the empty-result behavior decides whether the search widens on its own. Map styling is a client concern that does not change the back end, and server sizing follows from estimates you have not made yet; asking about it first is designing bottom-up.',
      }),
    ),
    questionTask(
      'capacity-estimates',
      'Check the capacity estimates',
      blanks({
        id: `${ID}-capacity-estimates`,
        difficulty: 3,
        prompt:
          'Finish the worksheet and fix its mistake, using its assumptions (500 million searches a day, a 3x peak, 200 million places at about 40 bytes per index entry, 86,400 seconds a day). Answer with plain numbers.',
        template: plain(`average searches per second (nearest hundred):      {{blank:searches}}
peak searches per second (nearest thousand):        {{blank:peak}}
location index size before overhead (GB):           {{blank:index}}`),
        accepted: {
          searches: ['5800', '5,800', '~5800', '~5,800', '5.8k', '5.8K', '~5.8k', '~5.8K'],
          peak: ['17000', '17,000', '~17000', '~17,000', '17k', '17K', '~17k', '~17K'],
          index: ['8', '8.0', '~8', '8 GB', '8GB', '8 gb', '8gb', '8 Gb', '~8 GB', '~8GB'],
        },
        hint: 'Divide by the seconds in a day for the rate. For the index, count the zeros carefully: how many bytes are in a gigabyte?',
        why: [
          {
            kind: 'list',
            items: [
              'Average: 500,000,000 / 86,400 = 5,787, about 5,800 searches a second.',
              'Peak: 5,787 x 3 = 17,361, about 17,000 searches a second.',
              'Index: 200,000,000 x 40 B = 8,000,000,000 B = 8 GB, not 800 GB. This is the worksheet’s mistake (off by a factor of 100), and it reverses the conclusion: even with twice the raw size for data-structure overhead (about 16 GB), the whole index fits in the memory of one ordinary server, so every replica can hold all of it and no sharding is needed for size.',
              'Searches far outnumber place writes: 500 million a day against 500,000 edits is 1,000 to 1, which is why the design can favor reads (replicas and caches) and apply writes asynchronously.',
            ],
          },
        ],
      }),
    ),
    questionTask(
      'slow-query',
      'Explain the slow query',
      single({
        id: `${ID}-slow-query`,
        difficulty: 3,
        prompt:
          'Look at the query plan in the slow search query artifact. Why does finding 20 nearby restaurants take almost 300 ms?',
        correct:
          'Each one-column index can narrow only one dimension, so each returns a thin band that circles the whole globe (412,630 and 297,118 rows); the database intersects the two bitmaps and then reads about 8,900 scattered table pages to keep 1,874 rows',
        wrong: [
          'PostgreSQL cannot use an index with `BETWEEN`, so the plan falls back to reading the whole `places` table row by row',
          'The `LIMIT 20` is applied before the `WHERE` clause, so the database has to sort all 200 million places before it can filter them',
          'The `category` filter is the only problem: adding an index on `category` alone would make the plan read just the 1,874 restaurants',
        ],
        hint: 'Compare the row counts of the two index scans with the number of rows that finally matched. What shape on a map does `lat BETWEEN a AND b` describe?',
        why: 'A latitude range on its own is a strip running all the way around the Earth, and a longitude range is a strip from pole to pole; each index finds every place in its strip, 709,748 entries in total, to locate the 9,185 places (1,874 + 7,311) where the strips cross, about 1.3% of the work. Those rows are stored in insertion order, not by location, so nearly every match is on a different page: 8,790 pages are read from disk. The plan shows bitmap index scans, so `BETWEEN` does use the indexes; `LIMIT` applies after filtering and a top-N sort; and a `category` index would only add a third broad set to intersect. The fix is an index that is two-dimensional, such as geohash or S2 cells, a quadtree, or an R-tree (PostGIS GiST), so that nearby places are found together. A composite B-tree on `(lat, lng)` does not fix it either: after a range on `lat`, it cannot seek on `lng` and still scans the whole latitude strip.',
      }),
    ),
    questionTask(
      'geohash-precision',
      'Choose the geohash precision',
      blanks({
        id: `${ID}-geohash-precision`,
        difficulty: 4,
        prompt: [
          ...text(
            'The colleague’s draft looks up only `WHERE geohash = :userCell` at precision 6. A user at 40.7° N (cos 40.7° = 0.758) searches with the default 2 km radius. Using the geohash precision table, fill in the plan.',
          ),
        ],
        template:
          plain(`longest precision whose cell, with its neighbors, always covers the 2 km circle: {{blank:precision}}
geohash cells to read for one search (the user's cell plus its neighbors):          {{blank:cells}}
cells one geohash cell splits into when you add one more character:                {{blank:children}}`),
        accepted: {
          precision: ['5', 'five', 'Five'],
          cells: ['9', 'nine', 'Nine'],
          children: ['32', 'thirty-two', 'Thirty-two', 'thirty two', 'Thirty two'],
        },
        hint: 'The user can stand anywhere in their cell, even right at an edge. How far beyond each edge does the circle reach, and how far does one ring of neighboring cells reach?',
        why: [
          ...text(
            'Wherever the user stands inside a cell, the ring of 8 neighbors extends a full cell width and height beyond each edge. So the user’s cell plus its 8 neighbors (9 cells in all) covers a circle of radius r as long as the cell is at least r wide and r tall. At 40.7° N a precision-5 cell is 4.89 x 0.758 = 3.7 km wide and 4.89 km tall, both more than 2 km, so precision 5 works. A precision-6 cell is only 0.61 km tall (and 1.22 x 0.758 = 0.92 km wide), so its neighbors reach just 0.61 km north and south and miss most of the circle.',
            'The neighbors are needed because a geohash is a grid: two places 10 m apart on either side of a cell edge are in different cells and can even share no prefix at all, so looking at the user’s cell alone misses places just across the line. Each character adds 5 bits, so a cell has 2^5 = 32 children. The price of coarse cells is extra candidates: 9 precision-5 cells cover about 9 x 3.7 x 4.89 = 163 km², while the 2 km circle is π x 2² = 12.6 km², so only about 8% of the candidates survive the distance filter.',
          ),
        ],
      }),
    ),
    questionTask(
      'index-options',
      'Compare geospatial index options',
      multiple({
        id: `${ID}-index-options`,
        difficulty: 4,
        prompt:
          'The team is comparing ways to index 200 million points. Which statements are accurate? Select all that apply.',
        options: [
          {
            text: 'A quadtree splits a region into four only when it holds more than a set number of places, so a busy downtown ends up with small leaves while a desert stays one large leaf',
            correct: true,
          },
          {
            text: 'S2 and H3 are open-source libraries that divide the sphere into hierarchical cells with 64-bit ids, so cell ids can be computed in the application and stored in any key-value store or index',
            correct: true,
          },
          {
            text: 'PostGIS can index a `geography` column with a GiST index, and `ST_DWithin` uses that index to find points within a distance in meters',
            correct: true,
          },
          {
            text: 'Redis GEO stores members in a sorted set scored by a geohash, and `GEOSEARCH` with `BYRADIUS` returns the members within a radius, optionally sorted by distance',
            correct: true,
          },
          {
            text: 'A geohash cell of a given precision covers the same number of square kilometers everywhere on Earth, so one precision suits every latitude',
            correct: false,
          },
          {
            text: 'Places with geohashes that share no common prefix are always far apart, so neighboring cells never need to be searched',
            correct: false,
          },
        ],
        hint: 'Two of the statements contradict the geohash notes you already have. Check the others against what each tool is designed to do.',
        why: 'A quadtree adapts to density because it subdivides only where places crowd together; with a leaf capacity of, say, 100 places, Manhattan gets leaves a few hundred meters across and an ocean stays almost undivided. S2 (cells on the faces of a cube projected onto the sphere, ordered along a Hilbert curve) and H3 (hexagons at 16 resolutions) are libraries, so services compute cell ids themselves and store them anywhere a 64-bit integer fits. PostGIS uses a GiST index (an R-tree-like structure) for geometry and geography, and `ST_DWithin` is index-assisted. Redis GEO is a sorted set whose score is a 52-bit geohash, and `GEOSEARCH` (Redis 6.2 and later) searches by radius or box with `ASC` and `COUNT`. Geohash cells are a fixed number of degrees, so their east-west width shrinks with the cosine of the latitude, and a cell edge can separate two places a few meters apart that share no prefix (for example across the equator or the prime meridian); that is exactly why neighbors are searched.',
      }),
    ),
    questionTask(
      'search-and-rank',
      'Filter and order the results',
      single({
        id: `${ID}-search-and-rank`,
        difficulty: 3,
        prompt:
          'The draft returns every place inside the latitude and longitude box and orders by `(lat - :lat)^2 + (lng - :lng)^2`. After switching to cell lookups, how should the search turn candidates into the first page of results?',
        correct:
          'Gather candidates from the user’s cell and its 8 neighbors, compute each one’s great-circle (haversine) distance in meters, drop any beyond the radius, then sort by that distance and return the nearest 20 with a cursor for the next page',
        wrong: [
          'Return the candidates from the 9 cells in the order the index stores them, since every place in those cells is already close enough to the user',
          'Keep the draft’s ordering by the squared difference in degrees, because degrees of latitude and longitude are the same length everywhere',
          'Sort the candidates by geohash string so that places sharing the longest prefix with the user’s cell come first',
        ],
        hint: 'The nine cells cover more than the circle. And is a degree of longitude as long in Oslo as in Singapore?',
        why: 'Cells are a coarse filter: they guarantee that no place within the radius is missed, but they also return places well outside it (with precision-5 cells, over 90% of candidates in the earlier example), and even the draft’s box has corners outside the circle (1 - π/4, about 21% of its area). So every candidate gets an exact distance check, which also enforces the requirement that no result lies outside the radius. Distances must be in meters on the sphere: a degree of longitude is 111 km at the equator but only 0.758 x 111 = 84 km at 40.7° N, so squared degrees overweight east-west distance. Storage order and shared prefix length are not distances: a place across a cell edge a few meters away can share a shorter prefix than one 3 km away in the same cell.',
      }),
    ),
    questionTask(
      'dense-sparse-pages',
      'Handle dense areas, sparse areas and paging',
      multiple({
        id: `${ID}-dense-sparse-pages`,
        difficulty: 4,
        prompt:
          'A 2 km search in a city center can match thousands of places, while one in the countryside may match none, and the draft pages with `OFFSET` (page 10 takes 1.35 s). Which decisions are right? Select all that apply.',
        options: [
          {
            text: 'In a sparse area, widen the search step by step (coarser cells or more rings of neighbors) until there are enough results or a maximum radius is reached, and tell the user the radius was widened',
            correct: true,
          },
          {
            text: 'In a dense area, search outward from small cells near the user and stop once 20 results are certainly the nearest, instead of loading every candidate within the full radius',
            correct: true,
          },
          {
            text: 'Page with an opaque cursor holding the search center and filters plus the distance and id of the last result, and fetch the next page as the places after that point',
            correct: true,
          },
          {
            text: 'Keep `OFFSET` paging but raise the page size to 500 so that users rarely need a second page',
            correct: false,
          },
          {
            text: 'Use one fixed geohash precision worldwide and return an empty list when the user’s 9 cells contain nothing',
            correct: false,
          },
        ],
        hint: 'Think about how many candidates each search touches in a city center, and what `OFFSET 180` makes the database do before it returns anything.',
        why: 'Place density varies by several orders of magnitude, so a fixed area is wrong somewhere. Expanding outward stops early in a city (the nearest 20 are within a few hundred meters) and keeps going in the countryside, which meets the requirement to return something useful; saying that the radius grew keeps the result honest. The search can stop once it holds 20 places that are all closer than the nearest point of any cell it has not read yet. `OFFSET` makes the server compute and throw away every earlier row, which is why deep pages are slow, and the rows can shift between requests; a keyset cursor on (distance, id) resumes exactly after the last result at the same cost as the first page. Returning 500 results costs more for every search to save a few users a second request. A fixed precision with no fallback either floods dense areas with candidates or returns nothing in sparse ones.',
      }),
    ),
    questionTask(
      'services-and-updates',
      'Split the services and apply updates',
      multiple({
        id: `${ID}-services-and-updates`,
        difficulty: 3,
        prompt:
          'The pilot’s single Places API runs searches, place pages and review writes against one database. Which changes are right for the global design? Select all that apply.',
        options: [
          {
            text: 'Run a separate location index service that keeps only id, coordinates and a few filter fields in memory, and have search fetch names and ratings for the 20 results from a place details service in one batch',
            correct: true,
          },
          {
            text: 'Publish place changes as events (for example through an outbox and a stream) that index replicas apply within a minute or two, and rebuild replicas from a periodic snapshot plus the events since',
            correct: true,
          },
          {
            text: 'Cache candidate lists per cell and category for popular areas with a short TTL, and keep place details in a cache in front of a store partitioned by place id',
            correct: true,
          },
          {
            text: 'Write every place edit synchronously to all index replicas before confirming it to the owner, so that search can never be a moment out of date',
            correct: false,
          },
          {
            text: 'Put each place’s full record and latest reviews inside its index entry, so that one in-memory lookup returns everything the result list needs',
            correct: false,
          },
        ],
        hint: 'Compare the size and change rate of the data each request needs, and re-read the freshness requirement for new and edited places.',
        why: 'Search and place pages have different shapes: search needs about 40 bytes per place for all 200 million places (8 GB, held in memory on every replica), while details are about 2 KB per place (400 GB) plus reviews, and are read one place at a time. Keeping them apart lets each scale and cache on its own; putting full records in the index would multiply it by about 50 and push it out of memory. Edits are about 6 a second against 17,000 searches a second at peak, and requirements allow 10 minutes, so asynchronous propagation is ample. A synchronous write to every replica in every region would make an edit fail whenever any replica is down or slow. Popular areas are searched again and again, so caching the candidates per cell (not per exact coordinate, which rarely repeats) gives a high hit rate, and each request still computes its own distances.',
      }),
    ),
    questionTask(
      'multi-region',
      'Serve every continent',
      single({
        id: `${ID}-multi-region`,
        difficulty: 5,
        prompt:
          'Users are on every continent and search must stay under 100 ms at the 99th percentile and survive the loss of a region. Place edits are about 6 a second. Which multi-region design fits best?',
        correct:
          'Run the read path in several regions, each holding complete in-memory index replicas (the index is small) and details caches with read replicas, route users to the nearest healthy region, and send the rare writes to one primary region that replicates asynchronously',
        wrong: [
          'Keep the index in one primary region and have the other regions forward every search to it, so that there is only one copy of the index to keep up to date',
          'Accept writes in every region and replicate each edit synchronously to all other regions before it is confirmed, so every region always holds identical data',
          'Serve everything from one region and put a CDN in front of the search API that caches responses keyed by the exact latitude and longitude in the request',
        ],
        hint: 'Compare a cross-ocean round trip with the 100 ms budget, and think about which side, reads or writes, needs to be close to the user.',
        why: 'A round trip between distant continents commonly takes 100 to 300 ms, which by itself uses up most or all of the budget, so the read path must run near users. Because the whole index is about 8 GB, every region can hold a full copy, which also means any region can answer any search when another fails. Writes are rare and may take minutes to show up, so a single primary for place records with asynchronous replication avoids multi-writer conflicts at no visible cost; a regional outage of the primary delays edits, not searches. Forwarding searches to one region adds the intercontinental round trip to every request. Synchronous cross-region writes make every edit as slow as the farthest region and fail when one region is unreachable. Raw coordinates almost never repeat (phones report many decimal places), so a CDN keyed by exact location has a near-zero hit rate.',
      }),
    ),
  ],
  limitations:
    'This case study is assessed by the structured questions only: each checks one design decision against a fixed answer. Your own free-form design (diagrams, estimates, the trade-offs you would argue in an interview) is not graded. Sketch it first, then compare it with the model answer, which shows one good design among several reasonable ones.',
  modelAnswer: [
    { kind: 'heading', text: 'Scope' },
    ...text(
      'In scope: radius search with category filters and paging, place pages, review writes, owner edits, and serving users worldwide. Out of scope for this round: personalized ranking, full-text search by name, photo storage and processing (object storage and a CDN), and the map tiles themselves.',
      'The system is overwhelmingly read-heavy, the data the search needs is small, and it may be minutes stale. Those three facts drive the design: keep the whole location index in memory, copy it everywhere, and feed it changes asynchronously.',
    ),
    { kind: 'heading', text: 'Estimates' },
    {
      kind: 'list',
      items: [
        'Searches: 100 million users x 5 = 500 million a day, about 5,800 a second on average and around 17,000 a second in the evening peak.',
        'Place pages: two per search, about 11,600 a second on average and 35,000 at peak; review writes about 58 a second; place edits about 6 a second.',
        'Location index: 200 million entries of about 40 bytes is 8 GB, perhaps 16 GB with the structure around it. The draft wrote 800 GB, a slip of two orders of magnitude that would have led to needless sharding.',
        'Place records: 200 million x 2 KB = 400 GB. Reviews: about 4 billion at 500 bytes, roughly 2 TB, growing by 5 million a day (2.5 GB a day).',
      ],
    },
    { kind: 'heading', text: 'API' },
    {
      kind: 'code',
      code: `GET /v1/places/nearby?lat=40.7128&lng=-74.0060&radius=2000&category=restaurant&limit=20
  200 OK {
    results: [ { id, name, category, rating, reviewCount, lat, lng, distanceMeters, thumbnailUrl } ],
    radiusUsed: 2000,
    nextCursor: "opaque, encodes center, filters, last distance and id"
  }
GET /v1/places/nearby?cursor=...          next page

GET  /v1/places/{id}                      place page
GET  /v1/places/{id}/reviews?cursor=...   newest first
POST /v1/places/{id}/reviews              (signed in; Idempotency-Key)
POST /v1/places, PATCH /v1/places/{id}    owner portal`,
    },
    ...text(
      'Search results carry just enough to draw the list and the map pins. The full page, reviews included, is a separate request made only when someone opens a place, so the search response stays small and the details can be cached on their own.',
    ),
    { kind: 'heading', text: 'Data model' },
    {
      kind: 'code',
      code: `places (system of record: relational, partitioned by place_id)
  place_id, name, category, address, lat, lng, hours, phone, status (open | closed),
  rating_avg, review_count, updated_at

place_changes (outbox, same transaction as the place write)
  change_id, place_id, kind (upsert | delete), payload, created_at

reviews (wide-column or key-value store, partition key = place_id, sort key = created_at desc)
  place_id, created_at, review_id, user_id, stars, text

location index entry (in memory, about 40 bytes)
  cell_id (64-bit, sorts places so each cell is one contiguous range)
  place_id, lat, lng (as 32-bit fixed point), category id, rating`,
    },
    { kind: 'heading', text: 'The location index' },
    ...text(
      'A latitude index and a longitude index cannot answer "what is near this point", because each only narrows one axis. The index needs nearby places to sit next to each other, which is what space-filling cells give: I compute a 64-bit cell id for each place (geohash bits work; S2 cell ids are a good choice too, since S2 cells are closer to square at all latitudes) and keep all 200 million entries in one array sorted by that id. Every cell at every level is then a contiguous slice that two binary searches find, so a single structure serves any precision.',
      'A search picks the level whose cells are at least as large as the radius in both directions, reads the user’s cell and the 8 around it, and computes the haversine distance to each candidate, discarding those outside the radius before sorting. For the default 2 km at 40.7° N that is geohash precision 5 (3.7 x 4.9 km cells). In dense centers the service works outward from finer cells and stops as soon as the nearest 20 are settled, which keeps the candidate count low; in sparse areas it climbs to coarser levels up to 25 km, then reports the radius it actually used.',
      'A quadtree with a leaf limit of about 100 places is an equally good choice and adapts to density by construction. Off-the-shelf options also work at smaller scale: PostGIS with a GiST index and `ST_DWithin`, or Redis GEO with `GEOSEARCH`. I prefer a purpose-built in-memory service here because the data is small and read-mostly, latency targets are tight, and it needs to replicate to every region cheaply.',
    ),
    { kind: 'heading', text: 'A search, step by step' },
    {
      kind: 'diagram',
      mermaid: `sequenceDiagram
  participant A as Mobile app
  participant G as API gateway
  participant S as Search service
  participant C as Area cache
  participant L as Location index replica
  participant D as Place details service
  A->>G: GET nearby, lat, lng, radius 2000, restaurant
  G->>S: forward request
  S->>S: choose cell level, list the user cell and 8 neighbors
  S->>C: get candidates for 9 cells and category
  alt all cells cached
    C-->>S: candidate lists
  else some cells missing
    C-->>S: partial or nothing
    S->>L: range scans for the missing cells
    L-->>S: place id, lat, lng, rating
    S->>C: store candidate lists, TTL 60 s
  end
  S->>S: haversine distance, drop beyond radius, sort, take 20
  S->>D: batch get 20 place summaries
  D-->>S: names, ratings, thumbnails
  S-->>A: 20 results and next cursor`,
      caption:
        'Sequence of a nearby search: the search service works out the cell level and the nine cells around the user, reads their candidate lists from the area cache and fills any gaps with range scans on a location index replica, filters candidates by true distance, sorts them, fetches summaries for the nearest 20 from the place details service in one batch and returns them with a cursor.',
    },
    { kind: 'heading', text: 'Caching and replicas' },
    ...text(
      'Search traffic is concentrated in city centers, so the area cache keys candidate lists by cell id and category with a TTL of about a minute; any user anywhere in or near those cells reuses them, and each request still computes its own distances, so results stay exact. Each region runs about eight index replicas at peak (each handles a few thousand searches a second from memory), behind the search service. Place summaries and pages are read through a cache in front of the places store and its read replicas; a page is about 2 KB, and the hottest few million pages fit in a few gigabytes.',
    ),
    { kind: 'heading', text: 'Updates' },
    ...text(
      'Owner edits go to the places database, and the same transaction writes a row to the outbox. A relay publishes those rows to a stream partitioned by place id, and every index replica in every region consumes it and applies inserts, moves and deletions in place, typically within a minute. Each night a job writes a fresh snapshot of the index to object storage; a new or restarted replica loads the latest snapshot and replays the stream from the offset recorded in it, so it never needs the database. Review writes update the rating through the same path in batches, which is why a new review can take a minute to move a place’s average.',
    ),
    { kind: 'heading', text: 'Final architecture' },
    {
      kind: 'diagram',
      mermaid: `flowchart LR
  app["Mobile app"] --> dns["Latency-based DNS"]
  dns --> gw["API gateway (per region)"]
  gw --> search["Search service"]
  gw --> details["Place details service"]
  gw --> reviewsvc["Review service"]
  search --> areacache[("Area cache")]
  search --> idx["Location index replicas, full copy in memory"]
  search --> details
  details --> detailcache[("Details cache")]
  details --> placesdb[("Places database, regional read replicas")]
  reviewsvc --> reviewdb[("Reviews store, by place id")]
  portal["Owner portal"] --> placesapi["Places write API (primary region)"]
  placesapi --> placesdb
  placesapi -->|"outbox events"| stream["Change stream"]
  reviewsvc -->|"rating updates"| stream
  stream --> idx
  stream --> snap["Snapshot job"]
  snap --> objstore[("Object storage")]
  objstore -.->|"startup load"| idx`,
      caption:
        'Final architecture: the mobile app reaches the nearest region through latency-based DNS and a regional gateway. The search service reads an area cache and in-memory location index replicas holding the whole index, then gets summaries from the place details service, which reads a cache and regional read replicas of the places database. Reviews have their own service and store. Owner edits go to a write API in the primary region, whose outbox events, together with rating updates, flow through a change stream to every index replica and to a snapshot job that saves snapshots in object storage for replicas to load at startup.',
    },
    { kind: 'heading', text: 'Multiple regions and failure' },
    ...text(
      'Three or four regions (for example the Americas, Europe and Asia-Pacific) each run the gateway, search, index replicas, caches and read replicas, and latency-based DNS with health checks sends users to the nearest healthy one. Since every region holds the entire index, losing a region only moves its users a continent away, slower but still working. Place writes go to one primary region and replicate asynchronously; with 6 edits a second and a 10-minute freshness budget, a few seconds of lag is invisible. If the primary region fails, owners cannot edit for the length of a database failover, while searches carry on everywhere.',
    ),
    { kind: 'heading', text: 'Trade-offs' },
    {
      kind: 'list',
      items: [
        'A full in-memory copy per replica costs RAM everywhere (8 to 16 GB times dozens of machines) but removes cross-shard fan-out and makes every replica interchangeable; at ten times the places, I would shard by cell range instead.',
        'Coarse cells guarantee nothing within the radius is missed but bring back extra candidates; finer cells with more rings, or S2-style coverings, trim that at the cost of more range scans.',
        'Asynchronous index updates mean a moved or closed place can show its old location for a minute or so, accepted in exchange for an edit path that never waits on search.',
        'Caching candidates per cell rather than final results keeps results exact for each user at the price of computing distances on every request, which is cheap.',
        'A single write region keeps the data model free of conflicts, at the cost of slower edits for distant owners and an edit outage during a regional failover.',
      ],
    },
  ],
  designRound: {
    minutes: 45,
    prompt: [
      ...text(
        'Design the back end for a "places near me" feature in a local-discovery app. Users open the app and see restaurants, cafés and shops within a few kilometers, nearest first, and can open a place to read its details and reviews.',
        'Assume about 200 million places worldwide and 100 million daily active users. Ask about anything else you need.',
      ),
    ],
    plan: [
      { phase: 'Clarify requirements and scope', minutes: 5 },
      { phase: 'Estimates: request rates, index size, storage', minutes: 5 },
      { phase: 'API and data model', minutes: 5 },
      { phase: 'High-level architecture', minutes: 10 },
      { phase: 'Deep dive: the geospatial index and the search algorithm', minutes: 12 },
      { phase: 'Scaling, updates, regions and wrap-up', minutes: 8 },
    ],
    rubric: [
      {
        criterion: 'Requirements and estimates',
        lookFor: [
          'Asks about radius range, result count, freshness of new places and behavior when nothing is nearby.',
          'Arrives at roughly 6,000 searches a second on average and about three times that at peak.',
          'Computes the location index as about 8 GB (200 million x tens of bytes) and concludes that it fits in memory.',
          'Notes that reads outnumber writes by about a thousand to one.',
        ],
      },
      {
        criterion: 'Why the naive query fails',
        lookFor: [
          'Explains that separate latitude and longitude indexes each select a strip around the globe.',
          'Names a genuinely two-dimensional index instead: geohash or S2 cells, a quadtree, or an R-tree.',
        ],
      },
      {
        criterion: 'Geospatial index and search algorithm',
        lookFor: [
          'Chooses a cell size from the radius and reads the user’s cell plus its 8 neighbors.',
          'Explains why neighbors are needed (places just across a cell edge).',
          'Filters candidates by true (haversine) distance and sorts by it.',
          'Compares at least two options (geohash, quadtree, S2 or H3, PostGIS, Redis GEO) with accurate trade-offs.',
        ],
      },
      {
        criterion: 'Dense areas, sparse areas and paging',
        lookFor: [
          'Expands the radius or cell level when few places are found, and tells the user.',
          'Keeps candidate sets small in dense areas (finer cells, early stopping or an adaptive quadtree).',
          'Uses cursor-based pagination rather than OFFSET.',
        ],
      },
      {
        criterion: 'Service boundaries, caching and updates',
        lookFor: [
          'Separates a small location index service from place details and reviews.',
          'Caches popular areas by cell (not exact coordinates) and caches place details.',
          'Applies place changes asynchronously through events, with snapshots for rebuilding replicas.',
        ],
      },
      {
        criterion: 'Scale, regions and reliability',
        lookFor: [
          'Replicates the read path, including full index copies, to several regions with latency-based routing.',
          'Keeps writes in one primary region (or justifies another choice) and explains the lag it accepts.',
          'Describes what happens when an index replica, a cache or a whole region fails.',
        ],
      },
    ],
  },
};
