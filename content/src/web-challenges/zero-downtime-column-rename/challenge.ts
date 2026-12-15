import type {
  WebChallengeSource,
  WebImplementationGuide,
  WebReferenceTopic,
  WebTask,
} from '@pracstack/content-model';
import {
  challengeDir,
  http,
  implementation,
  json,
  readMutants,
  test,
  type Mutant,
} from '../helpers';
import { HTTP_TOPICS } from '../references/http';

/**
 * Zero-Downtime Column Rename: release 2.4 renamed customers.phone to
 * phone_number in place, and the release 2.3 instances still running during
 * the rolling deploy answered 500 for ten minutes. The learner redoes the
 * change as expand / backfill / contract: an additive nullable column, release
 * 2 code that dual-writes and reads the old column while release 1 runs, a
 * batched backfill that only touches out-of-sync rows (so it can be re-run
 * after release 1 is retired), and a contract step that drops the old column
 * last, after which the code uses only the new one.
 *
 * Release 1 is simulated by provided endpoints under /api/_legacy/ that use
 * only `phone` with plain SQL. The provided migration runner (Spring: a Java
 * runner like Flyway's Java migrations; Django: real migrations applied with
 * call_command('migrate', ...) and a management command for the backfill)
 * runs the steps when /api/_diagnostics/migrate/{step} is called, and refuses
 * the contract while release 1 runs or while rows are out of sync. Every test
 * starts with POST /api/_diagnostics/migrate/reset (release 1's schema and the
 * 7 seed customers), so tests are independent although they share one
 * running application.
 */
const dir = challengeDir(import.meta.url);

type Fw = 'spring-boot' | 'django';

const reset = http.post('/api/_diagnostics/migrate/reset', undefined, {
  status: 200,
  json: [json.equals('rolloutPhase', 'RELEASE_1'), json.equals('oldColumnPresent', true)],
});
const expand = http.post('/api/_diagnostics/migrate/expand', undefined, {
  status: 200,
  json: [json.equals('applied', true)],
});
const backfill = (rowsUpdated: number) =>
  http.post('/api/_diagnostics/migrate/backfill', undefined, {
    status: 200,
    json: [
      json.equals('rowsUpdated', rowsUpdated),
      json.equals('withinBatchSize', true),
      json.equals('inSync', true),
    ],
  });
const retire = http.post('/api/_diagnostics/rollout/retire-legacy', undefined, {
  status: 200,
  json: [json.equals('legacyRunning', false)],
});
const contract = http.post('/api/_diagnostics/migrate/contract', undefined, {
  status: 200,
  json: [
    json.equals('applied', true),
    json.equals('oldColumnPresent', false),
    json.equals('newColumnPresent', true),
  ],
});
const contractRefused = (error: string) =>
  http.post('/api/_diagnostics/migrate/contract', undefined, {
    status: 409,
    json: [json.equals('error', error)],
  });

const legacyGet = (id: number | string, phone: string) =>
  http.get(`/api/_legacy/customers/${id}`, {
    status: 200,
    json: [json.equals('phone', phone)],
  });
const legacyCreate = (name: string, phone: string, capture: string) =>
  http.post(
    '/api/_legacy/customers',
    { name, phone },
    { status: 201, json: [json.equals('phone', phone)], capture: { [capture]: 'id' } },
  );
const legacySetPhone = (id: number | string, phone: string) =>
  http.put(
    `/api/_legacy/customers/${id}/phone`,
    { phone },
    { status: 200, json: [json.equals('phone', phone)] },
  );

const read = (id: number | string, phoneNumber: string) =>
  http.get(`/api/customers/${id}`, {
    status: 200,
    json: [json.equals('phoneNumber', phoneNumber)],
  });
const create = (name: string, phoneNumber: string, capture: string) =>
  http.post(
    '/api/customers',
    { name, phoneNumber },
    {
      status: 201,
      json: [json.equals('name', name), json.equals('phoneNumber', phoneNumber)],
      headers: [{ name: 'Location', matches: '/api/customers/\\d+$' }],
      capture: { [capture]: 'id' },
    },
  );
const setPhoneNumber = (id: number | string, phoneNumber: string) =>
  http.put(
    `/api/customers/${id}/phone-number`,
    { phoneNumber },
    { status: 200, json: [json.equals('phoneNumber', phoneNumber)] },
  );

export const source: WebChallengeSource = {
  challenge: {
    id: 'zero-downtime-column-rename',
    version: 1,
    title: 'Rename a Column Without Downtime',
    summary:
      'Renaming customers.phone in place broke the instances still running the old release for ten minutes. Redo it as expand, backfill and contract: a new nullable column, dual writes, a batched and re-runnable backfill, and dropping the old column only after the old release is gone.',
    difficulty: 'hard',
    category: 'database',
    estimatedMinutes: 60,
    access: 'free',
    competencies: ['database-migrations', 'zero-downtime-deployment', 'backward-compatibility'],
    prerequisiteSkills: [],
    learning: {
      primary: [
        'Why a rename (or drop) in place breaks the old release during a rolling deploy, and the expand / migrate / contract sequence that avoids it.',
        'An expand step that only adds: a nullable column the old release never mentions.',
        'Release 2 code that writes both columns and reads the column every running release writes, until the contract.',
        'A backfill that works in small batches and touches only rows that are out of sync, so it is safe to run again.',
        'A contract step that runs last, after the old release is retired and the data is in sync, and code that no longer references the old column.',
      ],
      supporting: [
        'Which column is the source of truth while two releases write the same table.',
        'Why "read the new column, fall back to the old one" returns stale data when the old release updates a row after the backfill.',
        'Reading migration output and SQL in the Output tab; driving a rollout step by step from the HTTP client.',
      ],
      provided: [
        'The migration runner (it plays the deploy pipeline) and its diagnostics: reset, expand, backfill, retire release 1, contract, schema.',
        'Release 1, still running during the deploy: endpoints under /api/_legacy/ that use only the old column with plain SQL.',
        "Release 2's customer endpoints, validation and seed data; the schema phase the code is running against.",
      ],
      extensions: [
        'Database triggers that keep the columns in sync, online schema-change tools (gh-ost, pt-online-schema-change), a NOT NULL constraint added after the backfill, and pausing between batches to limit replication lag are not part of this assignment.',
      ],
    },
    objectives: [
      'Explain why renaming or dropping a column in one step breaks the release that is still running during a rolling deploy.',
      'Write an additive expand migration that the old release does not notice.',
      'Keep two releases consistent with dual writes and reads from the column both releases write.',
      'Write a batched, idempotent backfill that can be re-run to catch up with late writes.',
      'Drop the old column only after the old release is retired and every row is in sync.',
    ],
    instructions: [
      {
        kind: 'paragraph',
        text: 'The customer service of an online retailer is deployed with a rolling update: new instances start one by one while the old ones keep serving traffic, for about ten minutes. Release 2.4 renamed the column `customers.phone` to `phone_number` in its migration. The migration ran first, so every release 2.3 instance that was still running failed on every customer query until it was replaced.',
      },
      { kind: 'heading', text: 'Incident report' },
      {
        kind: 'list',
        items: [
          'INC-7310 (on-call): "18:02 to 18:12: 500 on every customer screen served by the 2.3 pods, all with the same database error: column `phone` not found. The 2.4 pods were fine. We rolled back the deploy and restored the column by hand."',
          'Postmortem action: redo the rename with expand and contract, so that every release that can be running at any point of the deploy works against the schema at that point, and no customer data is lost on the way.',
        ],
      },
      { kind: 'heading', text: 'The rollout you implement' },
      {
        kind: 'list',
        items: [
          'Release 1 is the code already in production. It reads and writes only `phone` and cannot be changed. Release 2 is your code (the customer data access) plus your migration steps.',
          '1. Expand (before release 2 is rolled out, while release 1 serves everything): add `phone_number` without breaking release 1. Release 1 must keep reading, creating and updating customers.',
          '2. Rollout (release 1 and release 2 run side by side): every write from either release is visible to the other. Release 2 writes both columns; it reads the column that both releases write.',
          '3. Backfill: copy `phone` into `phone_number` for existing rows, in batches of at most 3 rows per UPDATE (the batch size constant next to your backfill code; production uses 1,000). It can run while both releases are live and must be safe to run again: a re-run changes only rows that are out of sync (new column NULL, or different from `phone` because release 1 changed it after the last run) and leaves every other row alone.',
          '4. Release 1 is retired (`POST /api/_diagnostics/rollout/retire-legacy`). Run the backfill once more to catch up with its last writes.',
          '5. Contract: drop `phone`. The runner refuses with 409 while release 1 runs (`legacy-still-running`) or while any row is out of sync (`unsynced-rows`). After the contract, release 2 reads and writes only `phone_number`.',
          'Your code learns which schema it runs against from the provided rollout state (see the Reference tab): until the contract the old column exists; after it, it does not. In production the code after the contract would be the next release; here one build runs through every phase.',
        ],
      },
      { kind: 'heading', text: 'The contract' },
      {
        kind: 'list',
        items: [
          'Release 2: `GET /api/customers/{id}` returns `{ "id", "name", "phoneNumber" }` or 404; `POST /api/customers` with `{ "name", "phoneNumber" }` returns 201 with the customer and a `Location` header (400 when a field is missing or blank); `PUT /api/customers/{id}/phone-number` with `{ "phoneNumber" }` returns 200 with the customer, or 404. These endpoints are provided; they work once the expand step has run.',
          'Release 1: `GET /api/_legacy/customers/{id}` returns `{ "id", "name", "phone" }`; `POST /api/_legacy/customers` with `{ "name", "phone" }` returns 201; `PUT /api/_legacy/customers/{id}/phone` with `{ "phone" }` returns 200. It answers 500 `{ "error": "release-1-crashed", "message" }` when the schema breaks it, and 410 after it was retired.',
          'Rollout steps: `POST /api/_diagnostics/migrate/{step}` with `reset`, `expand`, `backfill` or `contract`. Expand and contract answer `{ "phase", "applied": true, "columns", "oldColumnPresent", "newColumnPresent", ... }`; the backfill answers `{ "rowsUpdated", "updateStatements", "largestUpdate", "batchSize", "withinBatchSize", "unsyncedRows", "inSync" }`. A step that throws answers 500 `{ "error": "migration-failed", "message" }`; a step out of order answers 409 (`not-expanded`, `already-expanded`, `already-contracted`).',
        ],
      },
      { kind: 'heading', text: 'Diagnostics' },
      {
        kind: 'list',
        items: [
          '`GET /api/_diagnostics/schema` shows the columns of `customers`, the rollout phase, whether release 1 is running, and `unsyncedRows` / `inSync` (rows whose `phone_number` is NULL or differs from `phone`).',
          '`POST /api/_diagnostics/migrate/reset` puts everything back to release 1 (schema, 7 seed customers, release 1 running), so you can replay the rollout as often as you like. Every test starts with it.',
          'The Output tab shows every SQL statement, each migration step, the rows each backfill UPDATE changed, and every release 1 request (with the error when it fails). Reproduce INC-7310 first: reset, expand with the starter code, then call release 1.',
        ],
      },
      { kind: 'heading', text: 'Seed data' },
      {
        kind: 'paragraph',
        text: 'Customers 1 to 7: Ana Ruiz +14155550101, Ben Okafor +14155550102, Chloe Martin +442079460103, Dev Patel +17575550104, Elena Novak +31205550105, Felix Wagner +49305550106, Grace Kim +82255550107.',
      },
      { kind: 'heading', text: 'How your API is tested' },
      {
        kind: 'paragraph',
        text: 'Your project is built and started in an isolated sandbox, and tests send it real HTTP requests, in order, against one running instance. Each test resets the rollout, then walks through it: it runs your steps through the diagnostics endpoints, writes and reads customers through both releases, and checks the backfill counts and the schema. Hidden tests cover more interleavings (release 1 writing after the backfill, re-runs, the release after the contract) and report only their category.',
      },
    ],
    endpoints: [
      {
        method: 'GET',
        path: '/api/customers/1',
        summary: 'Release 2: read a customer.',
        responses: ['200 OK with { "id", "name", "phoneNumber" }', '404 Not Found'],
      },
      {
        method: 'POST',
        path: '/api/customers',
        summary: 'Release 2: create a customer.',
        exampleBody: JSON.stringify({ name: 'Hana Sato', phoneNumber: '+81355550108' }, null, 2),
        responses: ['201 Created with the customer and a Location header', '400 Bad Request'],
      },
      {
        method: 'PUT',
        path: '/api/customers/1/phone-number',
        summary: "Release 2: change a customer's phone number.",
        exampleBody: JSON.stringify({ phoneNumber: '+14155550199' }, null, 2),
        responses: ['200 OK with the customer', '404 Not Found', '400 Bad Request'],
      },
      {
        method: 'GET',
        path: '/api/_legacy/customers/1',
        summary: 'Release 1 (still running): read a customer.',
        responses: [
          '200 OK with { "id", "name", "phone" }',
          '500 when the schema broke release 1',
          '410 Gone after it was retired',
        ],
      },
      {
        method: 'POST',
        path: '/api/_legacy/customers',
        summary: 'Release 1 (still running): create a customer.',
        exampleBody: JSON.stringify({ name: 'Ivan Petrov', phone: '+74955550109' }, null, 2),
        responses: ['201 Created', '500 when the schema broke release 1', '410 Gone'],
      },
      {
        method: 'PUT',
        path: '/api/_legacy/customers/1/phone',
        summary: "Release 1 (still running): change a customer's phone.",
        exampleBody: JSON.stringify({ phone: '+14155550177' }, null, 2),
        responses: ['200 OK', '500 when the schema broke release 1', '410 Gone'],
      },
      {
        method: 'POST',
        path: '/api/_diagnostics/migrate/expand',
        summary: 'Run a rollout step: reset, expand, backfill or contract.',
        responses: ['200 OK with the result', '409 Conflict when the step must not run now', '500'],
      },
      {
        method: 'POST',
        path: '/api/_diagnostics/rollout/retire-legacy',
        summary: 'Stop the release 1 instances.',
        responses: ['200 OK with the rollout state'],
      },
      {
        method: 'GET',
        path: '/api/_diagnostics/schema',
        summary: 'Columns of the customers table and the rollout state.',
        responses: ['200 OK'],
      },
    ],
    hints: [
      'Every schema change must work with every release that can be running at that moment: during a rolling deploy, that is the old one and the new one.',
      'Add, then migrate, then remove: never rename or drop in the same step the new code needs.',
      'While release 1 runs, it is the only one that does not know the new column: which column is always up to date?',
      'A backfill that may run twice should select only the rows that still need it.',
    ],
    visibleTests: [
      test(
        'expand-keeps-release-one-working',
        'expand',
        'INC-7310: after the expand step, release 1 still reads, creates and updates customers, and both columns exist',
        [
          reset,
          http.post('/api/_diagnostics/migrate/expand', undefined, {
            status: 200,
            json: [
              json.equals('applied', true),
              json.equals('oldColumnPresent', true),
              json.equals('newColumnPresent', true),
            ],
          }),
          legacyGet(1, '+14155550101'),
          legacyCreate('Hana Sato', '+81355550108', 'hana'),
          legacyGet('{{hana}}', '+81355550108'),
          legacySetPhone(2, '+14155550199'),
        ],
      ),
      test(
        'release-two-writes-reach-release-one',
        'dual-write',
        'A customer created or changed through release 2 is seen with the same phone by release 1',
        [
          reset,
          expand,
          create('Ivan Petrov', '+74955550109', 'ivan'),
          legacyGet('{{ivan}}', '+74955550109'),
          setPhoneNumber('{{ivan}}', '+74955550110'),
          legacyGet('{{ivan}}', '+74955550110'),
        ],
      ),
      test(
        'release-one-writes-reach-release-two',
        'reads',
        'Release 2 reads the seed customers before any backfill, and sees what release 1 creates and changes',
        [
          reset,
          expand,
          read(1, '+14155550101'),
          legacyCreate('Jun Park', '+82255550111', 'jun'),
          read('{{jun}}', '+82255550111'),
          legacySetPhone(3, '+442079460199'),
          read(3, '+442079460199'),
        ],
      ),
      test(
        'backfill-in-batches',
        'backfill',
        'The backfill copies the 7 seed rows in UPDATEs of at most 3 rows, and a second run changes nothing',
        [reset, expand, backfill(7), backfill(0), read(5, '+31205550105')],
      ),
      test(
        'contract-after-retirement',
        'contract',
        'The contract is refused while release 1 runs; after it is retired the old column is dropped, and release 2 keeps reading and writing customers',
        [
          reset,
          expand,
          backfill(7),
          contractRefused('legacy-still-running'),
          retire,
          contract,
          read(1, '+14155550101'),
          create('Kofi Mensah', '+233305550112', 'kofi'),
          setPhoneNumber('{{kofi}}', '+233305550113'),
          read('{{kofi}}', '+233305550113'),
          http.get('/api/_legacy/customers/1', { status: 410 }),
        ],
      ),
    ],
  },
  hiddenTests: [
    test(
      'release-one-survives-every-step',
      'expand',
      'release 1 creates, reads and updates customers after the expand step and after a backfill',
      [
        reset,
        expand,
        legacyCreate('Lena Fischer', '+49305550114', 'lena'),
        legacySetPhone('{{lena}}', '+49305550115'),
        legacyGet('{{lena}}', '+49305550115'),
        backfill(8),
        legacyGet(4, '+17575550104'),
        legacySetPhone(4, '+17575550116'),
        legacyGet(4, '+17575550116'),
        http.get('/api/_diagnostics/schema', {
          status: 200,
          json: [json.equals('oldColumnPresent', true), json.equals('newColumnPresent', true)],
        }),
      ],
    ),
    test(
      'dual-write-keeps-columns-in-sync',
      'dual-write',
      'release 2 writes both columns: its new and changed customers need no backfill, and release 1 sees them',
      [
        reset,
        expand,
        create('Mia Rossi', '+390655550117', 'mia'),
        setPhoneNumber(6, '+49305550118'),
        legacyGet(6, '+49305550118'),
        legacyGet('{{mia}}', '+390655550117'),
        backfill(6),
        read(6, '+49305550118'),
      ],
    ),
    test(
      'reads-follow-release-one',
      'reads',
      'release 2 reads unbackfilled rows, and sees a change release 1 made after the backfill',
      [
        reset,
        expand,
        read(7, '+82255550107'),
        backfill(7),
        legacySetPhone(7, '+82255550199'),
        read(7, '+82255550199'),
        legacyCreate('Noah Levi', '+97235550119', 'noah'),
        read('{{noah}}', '+97235550119'),
      ],
    ),
    test(
      'backfill-touches-only-unsynced-rows',
      'backfill',
      'each backfill run changes exactly the rows that are out of sync, in batches, and nothing else',
      [
        reset,
        expand,
        legacyCreate('Omar Haddad', '+20225550120', 'omar'),
        create('Priya Nair', '+912255550121', 'priya'),
        backfill(8),
        backfill(0),
        legacySetPhone(2, '+14155550122'),
        backfill(1),
        backfill(0),
        read(2, '+14155550122'),
      ],
    ),
    test(
      'late-release-one-writes-survive-contract',
      'contract',
      'writes release 1 makes after the backfill block the contract until the backfill runs again, and survive it',
      [
        reset,
        expand,
        backfill(7),
        legacySetPhone(3, '+442079460177'),
        legacyCreate('Quinn Byrne', '+35315550123', 'quinn'),
        retire,
        contractRefused('unsynced-rows'),
        backfill(2),
        contract,
        read(3, '+442079460177'),
        read('{{quinn}}', '+35315550123'),
      ],
    ),
    test(
      'release-after-contract-uses-new-column',
      'contract',
      'after the contract, release 2 creates, changes and reads customers with only the new column',
      [
        reset,
        expand,
        backfill(7),
        retire,
        contract,
        read(2, '+14155550102'),
        create('Rosa Diaz', '+525555550124', 'rosa'),
        read('{{rosa}}', '+525555550124'),
        setPhoneNumber(5, '+31205550125'),
        read(5, '+31205550125'),
        http.put('/api/customers/999999/phone-number', { phoneNumber: '+1' }, { status: 404 }),
        http.get('/api/_diagnostics/schema', {
          status: 200,
          json: [json.equals('oldColumnPresent', false), json.equals('rolloutPhase', 'CONTRACTED')],
        }),
      ],
    ),
  ],
  implementations: [
    implementation(dir, {
      framework: 'spring-boot',
      status: 'available',
      runtime: 'Java 21 · Spring Boot 4.1 (Spring MVC, Spring JDBC, H2)',
      database: 'h2',
      editable: [
        'src/main/java/com/pracstack/customers/migration/CustomerMigrations.java',
        'src/main/java/com/pracstack/customers/customer/CustomerStore.java',
      ],
      configuration: [
        'pom.xml',
        'src/main/resources/application.properties',
        'src/main/java/com/pracstack/customers/CustomersApplication.java',
        'src/main/java/com/pracstack/customers/rollout/RolloutDiagnosticsController.java',
      ],
      entryFile: 'src/main/java/com/pracstack/customers/migration/CustomerMigrations.java',
      spring: { mainClass: 'com.pracstack.customers.CustomersApplication', librarySet: 'jpa' },
      guide: guide('spring-boot'),
    }),
    implementation(dir, {
      framework: 'django',
      status: 'available',
      runtime: 'Python 3.14 · Django 5.2 LTS · Django REST Framework 3.16',
      database: 'sqlite',
      editable: [
        'customers/migrations/0002_expand_phone_number.py',
        'customers/management/commands/backfill_phone_numbers.py',
        'customers/migrations/0003_contract_phone.py',
        'customers/store.py',
      ],
      configuration: [
        'manage.py',
        'config/__init__.py',
        'config/settings.py',
        'config/urls.py',
        'customers/__init__.py',
        'customers/apps.py',
        'customers/urls.py',
        'customers/diagnostics.py',
        'customers/management/__init__.py',
        'customers/management/commands/__init__.py',
        'customers/management/commands/migrate.py',
        'customers/migrations/__init__.py',
        'customers/migrations/0001_initial.py',
      ],
      entryFile: 'customers/migrations/0002_expand_phone_number.py',
      guide: guide('django'),
    }),
  ],
};

function guide(fw: Fw): WebImplementationGuide {
  const pick = <T>(values: Readonly<Record<Fw, T>>): T => values[fw];
  const migrationsFile = 'src/main/java/com/pracstack/customers/migration/CustomerMigrations.java';
  const storeFile = pick({
    'spring-boot': 'src/main/java/com/pracstack/customers/customer/CustomerStore.java',
    django: 'customers/store.py',
  });
  const expandFile = pick({
    'spring-boot': migrationsFile,
    django: 'customers/migrations/0002_expand_phone_number.py',
  });
  const backfillFile = pick({
    'spring-boot': migrationsFile,
    django: 'customers/management/commands/backfill_phone_numbers.py',
  });
  const contractFile = pick({
    'spring-boot': migrationsFile,
    django: 'customers/migrations/0003_contract_phone.py',
  });
  const references: WebReferenceTopic[] = [
    {
      id: 'expand-and-contract',
      title: 'Expand and contract (parallel change)',
      source: 'language',
      section: 'Zero-downtime schema changes',
      summary:
        'During a rolling deploy, the old and the new release run at the same time against one database, and the migration runs before (or while) the new instances start. A change is safe only if every release that can be running works against the schema at that moment. So a breaking change is split: expand (only add: new nullable columns, tables, indexes), migrate (deploy code that writes both shapes, backfill existing rows), and contract (once nothing uses the old shape any more, remove it). Renaming or dropping in one step is a contract without the expand.',
      docUrl: 'https://martinfowler.com/bliki/ParallelChange.html',
    },
    {
      id: 'source-of-truth-during-rollout',
      title: 'Which column is the truth while both releases run',
      source: 'language',
      section: 'Zero-downtime schema changes',
      summary:
        'The old release writes only the old column, so only the old column is always current while it runs. The new release writes both columns (dual write), so the old release sees its changes, and reads the old column. "Read the new column, fall back to the old one when it is NULL" looks safe but returns stale data as soon as the old release changes a row that already has a value in the new column. The new column becomes the truth only after the old release is gone and a final backfill caught up.',
    },
    {
      id: 'batched-backfill',
      title: 'Batched, re-runnable backfills',
      source: 'language',
      section: 'Zero-downtime schema changes',
      summary:
        'One UPDATE over a large table locks or rewrites millions of rows in one transaction, blocks the live application and can fill the replication log. A backfill instead updates a small batch at a time (by primary key) until no row is left. Selecting only rows that still need work ("new column is NULL or differs from the old one") makes it idempotent: a re-run after a crash, or the catch-up run after the old release is retired, changes only what is out of sync and finishes immediately when everything is.',
      example:
        '-- one batch; repeat until it changes 0 rows\nUPDATE books SET isbn13 = isbn\n WHERE id IN (SELECT id FROM books\n              WHERE isbn13 IS NULL OR isbn13 <> isbn\n              ORDER BY id LIMIT 500)',
    },
    {
      id: 'project-rollout-state',
      title: pick({
        'spring-boot': 'SchemaRollout, MigrationContext and MigrationRunner (provided)',
        django: 'rollout and the migration endpoints (provided)',
      }),
      source: 'project',
      section: 'Project code',
      summary: pick({
        'spring-boot':
          '`rollout.oldColumnDropped()` is true once your contract step ran: from then on no statement may mention `phone`. In migration steps, `db.execute(ddl)` runs DDL and `db.update(sql, args...)` runs an UPDATE with `?` parameters and returns the rows it changed (the runner adds them up for `rowsUpdated` and checks each against the batch size, so run backfill UPDATEs through it). `db.queryForList(sql, Long.class, args...)` returns one column. The runner refuses the contract while release 1 runs or rows are out of sync.',
        django:
          '`rollout.old_column_dropped()` is true once your contract migration ran: from then on no query may touch `phone`. `Customer` maps the table with both columns (use it until the contract), `ContractedCustomer` maps it with `phone_number` only (use it after); both are unmanaged models on the same table. The backfill endpoint runs your management command; every UPDATE on `customers` it makes is counted for `rowsUpdated` and checked against the batch size. Expand and contract are applied with `call_command("migrate", "customers", "0002")` and `"0003"`.',
      }),
      signatures: pick({
        'spring-boot': [
          'boolean SchemaRollout.oldColumnDropped()',
          'void MigrationContext.execute(String ddl)',
          'int MigrationContext.update(String sql, Object... args)',
          '<T> List<T> MigrationContext.queryForList(String sql, Class<T> type, Object... args)',
          'static final int CustomerMigrations.BACKFILL_BATCH_SIZE = 3',
        ],
        django: [
          'rollout.old_column_dropped() -> bool',
          'class Customer(models.Model): name, phone, phone_number',
          'class ContractedCustomer(models.Model): name, phone_number',
          'backfill(batch_size)  # batch_size is 3',
        ],
      }),
    },
    {
      id: 'project-legacy-release',
      title: 'Release 1 and the rollout endpoints (provided)',
      source: 'project',
      section: 'Project code',
      summary:
        'Release 1 is `/api/_legacy/customers` (GET by id, POST, PUT `/{id}/phone`), plain SQL on `phone` only; it answers 500 with the database error when the schema breaks it, 410 once retired. `POST /api/_diagnostics/migrate/reset | expand | backfill | contract` runs a step, `POST /api/_diagnostics/rollout/retire-legacy` stops release 1, `GET /api/_diagnostics/schema` shows the columns and `unsyncedRows`.',
    },
    ...pick<WebReferenceTopic[]>({
      'spring-boot': [
        {
          id: 'h2-alter-table',
          title: 'ALTER TABLE in H2',
          source: 'framework',
          section: 'SQL',
          summary:
            '`ALTER TABLE t ADD COLUMN c VARCHAR(30)` adds a nullable column (existing rows get NULL; INSERTs that do not name it leave it NULL). `ALTER TABLE t DROP COLUMN c` removes one. `ALTER TABLE t ALTER COLUMN a RENAME TO b` renames in place: every query that still says `a` fails from that moment on. H2 runs DDL immediately; it is not rolled back.',
          signatures: [
            'ALTER TABLE t ADD COLUMN c type',
            'ALTER TABLE t DROP COLUMN c',
            'UPDATE t SET ... WHERE id IN (SELECT id FROM t WHERE ... ORDER BY id LIMIT ?)',
          ],
          docUrl: 'https://h2database.com/html/commands.html#alter_table_add',
        },
        {
          id: 'jdbc-template',
          title: 'JdbcTemplate',
          source: 'framework',
          section: 'Data access',
          summary:
            '`jdbc.query(sql, rowMapper, args...)` maps each row (`rs.getString(3)` reads the third column); `jdbc.update(sql, args...)` runs an INSERT/UPDATE/DELETE with `?` parameters and returns the number of rows changed. Build the column list from constants, never from request data.',
          signatures: [
            '<T> List<T> query(String sql, RowMapper<T> rowMapper, Object... args)',
            'int update(String sql, Object... args)',
          ],
          docUrl:
            'https://docs.spring.io/spring-framework/reference/data-access/jdbc/core.html#jdbc-JdbcTemplate',
        },
      ],
      django: [
        {
          id: 'django-migration-operations',
          title: 'Migration operations',
          source: 'framework',
          section: 'Migrations',
          summary:
            '`migrations.AddField(model_name, name, field)` adds a column; with `null=True` and no default, SQLite adds it in place and existing rows get NULL. A NOT NULL field needs a default, which Django uses for existing rows and then removes from the column, so INSERTs that do not name the column fail. `migrations.RemoveField(model_name, name)` drops a column; `migrations.RenameField(model_name, old_name, new_name)` renames it in place. `RunSQL` and `RunPython` run SQL or Python.',
          signatures: [
            'migrations.AddField(model_name="customer", name="...", field=models.CharField(max_length=30, null=True))',
            'migrations.RemoveField(model_name="customer", name="...")',
            'migrations.RenameField(model_name="customer", old_name="...", new_name="...")',
          ],
          docUrl: 'https://docs.djangoproject.com/en/5.2/ref/migration-operations/',
        },
        {
          id: 'django-queryset-update',
          title: 'Bulk updates with update() and F()',
          source: 'framework',
          section: 'Data access',
          summary:
            '`queryset.update(field=value)` runs one SQL UPDATE for the rows the queryset matches and returns how many it changed; `F("other")` refers to another column of the same row. Slicing (`[:n]`) a queryset limits it; to update one batch, collect its ids first (`values_list("id", flat=True)`), then `filter(id__in=ids).update(...)`. `Q(a__isnull=True) | ~Q(a=F("b"))` combines conditions.',
          signatures: [
            'Model.objects.filter(...).update(field=F("other")) -> int',
            'list(Model.objects.filter(...).order_by("id").values_list("id", flat=True)[:n])',
          ],
          docUrl: 'https://docs.djangoproject.com/en/5.2/ref/models/querysets/#update',
        },
      ],
    }),
    HTTP_TOPICS.conflict,
  ];
  const tasks: WebTask[] = [
    {
      id: 'expand-without-breaking',
      title: 'Expand without breaking release 1',
      description: pick({
        'spring-boot':
          'Reproduce INC-7310: reset, run the starter expand step, then call `GET /api/_legacy/customers/1`. Rewrite `expand` so that it only adds what release 2 needs, and release 1 keeps working.',
        django:
          'Reproduce INC-7310: reset, run the starter expand migration, then call `GET /api/_legacy/customers/1`. Rewrite migration 0002 so that it only adds what release 2 needs, and release 1 keeps working.',
      }),
      file: expandFile,
      region: 'expand-migration',
      acceptance: [
        'After the expand step, `customers` has both `phone` and `phone_number`.',
        'Release 1 reads, creates and updates customers after the expand step (its INSERTs do not name `phone_number`).',
      ],
      concepts: ['Expand and contract', 'Additive schema changes', 'Nullable columns'],
      hints: [
        'Release 1 keeps running for ten minutes after this step and never heard of the new column. What can you change in the table that it cannot notice?',
        pick({
          'spring-boot':
            'Add a new nullable column with `db.execute("ALTER TABLE customers ADD COLUMN ...")` instead of renaming. Copying the data is the backfill’s job, removing the old column the contract’s.',
          django:
            'Replace `RenameField` with `migrations.AddField(...)` for a nullable `CharField`. Copying the data is the backfill’s job, removing the old column the contract’s. A NOT NULL column would break release 1’s INSERTs.',
        }),
        pick({
          'spring-boot':
            '`db.execute("ALTER TABLE customers ADD COLUMN phone_number VARCHAR(30)");`',
          django:
            '`migrations.AddField(model_name="customer", name="phone_number", field=models.CharField(max_length=30, null=True))`',
        }),
      ],
      references: [
        'expand-and-contract',
        pick({ 'spring-boot': 'h2-alter-table', django: 'django-migration-operations' }),
        'project-legacy-release',
      ],
      verifiedBy: ['expand-keeps-release-one-working', 'hidden:expand'],
    },
    {
      id: 'dual-write',
      title: 'Create customers in both columns',
      description: pick({
        'spring-boot':
          'Release 1 shows customers from `phone` only. Make `insert` write the old and the new column while the old column exists (and only the new one after the contract), so release 1 sees every customer release 2 creates.',
        django:
          'Release 1 shows customers from `phone` only. Make `create_customer` write the old and the new column while the old column exists (and only the new one after the contract), so release 1 sees every customer release 2 creates.',
      }),
      file: storeFile,
      region: pick({ 'spring-boot': 'insert-customer', django: 'create-customer' }),
      acceptance: [
        'A customer created through release 2 is returned by release 1 with the same phone.',
        'A phone number changed through release 2 is returned by release 1.',
        'Rows written by release 2 are already in sync: the backfill does not need to touch them.',
      ],
      concepts: ['Dual writes', 'Backward compatibility'],
      hints: [
        'Until the contract, release 1 is still reading. Whatever release 2 writes must land where release 1 looks, and where release 2 will look later.',
        pick({
          'spring-boot':
            'Name both columns in the INSERT and in the UPDATE (`insertReturningId(sql, args...)` and `jdbc.update(sql, args...)`), and keep the new-column-only statements for when `rollout.oldColumnDropped()` is true.',
          django:
            'Create and update with `Customer` and set both `phone` and `phone_number`; after `rollout.old_column_dropped()`, use `ContractedCustomer`, which has no `phone`.',
        }),
        pick({
          'spring-boot':
            '`INSERT INTO customers (name, phone, phone_number) VALUES (?, ?, ?)` and `UPDATE customers SET phone = ?, phone_number = ? WHERE id = ?` while the old column exists.',
          django:
            '`Customer.objects.create(name=name, phone=phone_number, phone_number=phone_number)` and `Customer.objects.filter(pk=pk).update(phone=..., phone_number=...)` while the old column exists.',
        }),
      ],
      references: ['source-of-truth-during-rollout', 'project-rollout-state'],
      verifiedBy: ['release-two-writes-reach-release-one', 'hidden:dual-write'],
      requires: ['expand-without-breaking'],
    },
    {
      id: 'read-current-column',
      title: 'Read the column every release writes',
      description:
        'Release 2 must show the seed customers before any backfill, and changes release 1 makes at any time. Decide which column `find` reads while release 1 runs, and after the contract.',
      file: storeFile,
      region: pick({ 'spring-boot': 'find-customer', django: 'find-customer' }),
      acceptance: [
        'Before the backfill, release 2 returns the phone of every seed customer.',
        'A customer created or changed by release 1, also after a backfill, is returned by release 2 with release 1’s value.',
      ],
      concepts: ['Source of truth during a migration', 'Stale reads'],
      hints: [
        'Before the backfill the new column is NULL for old rows. After the backfill, release 1 can still change a row, and it changes only one column. Which column is never stale while release 1 runs?',
        'Reading the new column with a fallback to the old one fixes the NULLs but not a phone release 1 changed after the backfill. See the Reference tab.',
        pick({
          'spring-boot':
            'Choose the column from `rollout.oldColumnDropped()`: `phone` until the contract, `phone_number` after it. Column names come from constants, never from input.',
          django:
            'Until the contract, read `Customer` and return its `phone`; after it, read `ContractedCustomer` and return `phone_number`.',
        }),
      ],
      references: ['source-of-truth-during-rollout', 'project-rollout-state'],
      verifiedBy: ['release-one-writes-reach-release-two', 'hidden:reads'],
      requires: ['expand-without-breaking'],
    },
    {
      id: 'batched-backfill',
      title: 'Backfill in batches, safely re-runnable',
      description: pick({
        'spring-boot':
          'Implement `backfill`: copy `phone` into `phone_number` in UPDATEs of at most `BACKFILL_BATCH_SIZE` rows, until nothing is left. A second run must change 0 rows; a run after release 1 changed a row must change exactly that row.',
        django:
          'Implement `backfill(batch_size)` in the `backfill_phone_numbers` command: copy `phone` into `phone_number` in UPDATEs of at most `batch_size` rows, until nothing is left. A second run must change 0 rows; a run after release 1 changed a row must change exactly that row.',
      }),
      file: backfillFile,
      region: pick({ 'spring-boot': 'backfill-migration', django: 'backfill-batches' }),
      acceptance: [
        'The first run changes the 7 seed rows, no UPDATE changes more than 3 rows, and every row is in sync (`inSync: true`).',
        'A second run changes 0 rows.',
        'Rows release 1 created or changed after a run are the only rows the next run changes.',
      ],
      concepts: ['Backfills', 'Batching', 'Idempotency'],
      hints: [
        'Two questions: which rows still need work (think of release 1 changing a row after the last run), and how do you stop after a batch that found nothing?',
        pick({
          'spring-boot':
            'Loop on `db.update(...)` with an UPDATE limited to a batch of ids (`WHERE id IN (SELECT id ... ORDER BY id LIMIT ?)`) and stop when it returns 0. A loop over id ranges without a condition terminates, but it rewrites every row on every run.',
          django:
            'Loop: take a batch of ids of out-of-sync rows (`Customer.objects.filter(...).order_by("id").values_list("id", flat=True)[:batch_size]`), stop when it is empty, otherwise `filter(id__in=ids).update(phone_number=F("phone"))`.',
        }),
        pick({
          'spring-boot':
            'Out of sync means `phone_number IS NULL OR phone_number <> phone`: put that in the subquery, `SET phone_number = phone`, `LIMIT BACKFILL_BATCH_SIZE`.',
          django:
            'Out of sync means `Q(phone_number__isnull=True) | ~Q(phone_number=F("phone"))`. Use `Customer` (both columns exist during the backfill).',
        }),
      ],
      references: ['batched-backfill', 'project-rollout-state'],
      verifiedBy: ['backfill-in-batches', 'hidden:backfill'],
      requires: ['expand-without-breaking'],
    },
    {
      id: 'contract-last',
      title: 'Contract: drop the old column last',
      description: pick({
        'spring-boot':
          'Implement `contract` (drop `phone`), and make release 2 use only `phone_number` once `rollout.oldColumnDropped()` is true: in `find`, `insert` and `updatePhoneNumber`. Walk the whole rollout from the HTTP client, including a release 1 write after the backfill.',
        django:
          'Write migration 0003 (drop `phone`), and make release 2 use only `phone_number` once `rollout.old_column_dropped()` is true: in `find_customer`, `create_customer` and `update_phone_number`. Walk the whole rollout from the HTTP client, including a release 1 write after the backfill.',
      }),
      file: contractFile,
      region: 'contract-migration',
      acceptance: [
        'The contract is refused while release 1 runs, and while any row is out of sync; after the catch-up backfill it runs.',
        'After the contract, `phone` is gone and release 2 still reads, creates and updates customers.',
        'A phone release 1 changed after the first backfill survives the contract.',
      ],
      concepts: ['Contract phase', 'Retiring the old release', 'Removing old code paths'],
      hints: [
        'The contract is the only step that cannot be undone without losing data, so it runs last. And from that moment, any statement that still names the old column fails: release 2 has to stop naming it at the same moment.',
        pick({
          'spring-boot':
            '`db.execute("ALTER TABLE customers DROP COLUMN ...")` in `contract`; in each store method, branch on `rollout.oldColumnDropped()`.',
          django:
            '`migrations.RemoveField(model_name="customer", name="phone")` in 0003; in each store function, use `ContractedCustomer` when `rollout.old_column_dropped()` is true.',
        }),
        'If the contract answers `unsynced-rows` after release 1 is retired, run the backfill again: a backfill that only fills NULLs misses phones release 1 changed after the first run.',
      ],
      references: ['expand-and-contract', 'batched-backfill', 'project-rollout-state', 'http-409'],
      verifiedBy: ['contract-after-retirement', 'hidden:contract'],
      requires: [
        'expand-without-breaking',
        'dual-write',
        'read-current-column',
        'batched-backfill',
      ],
    },
  ];
  // The phone-number update is the other half of the dual write.
  tasks.splice(2, 0, {
    ...tasks[1]!,
    id: 'dual-write-update',
    title: 'Update both columns while release 1 runs',
    description: pick({
      'spring-boot':
        'Make `updatePhoneNumber` write the old and the new column while the old column exists, and only the new one after the contract.',
      django:
        'Make `update_phone_number` write the old and the new column while the old column exists, and only the new one after the contract.',
    }),
    region: 'update-customer-phone',
    requires: ['expand-without-breaking'],
  });
  return { modes: ['guided', 'interview'], tasks, references };
}

export const mutants: readonly Mutant[] = [
  ...readMutants(dir, 'spring-boot'),
  ...readMutants(dir, 'django'),
];
