import type {
  WebChallengeSource,
  WebReferenceTopic,
  WebTask,
  WebTest,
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
import { DJANGO_TOPICS } from '../references/django';
import { HTTP_TOPICS } from '../references/http';
import { SPRING_TOPICS } from '../references/spring-boot';

/**
 * Lost updates in a support desk: two agents edit the same customer and the
 * second save silently overwrites the first; two agents sell the last seat of
 * a workshop. The fix is optimistic locking end to end: a version column the
 * ORM (Spring: @Version) or a conditional UPDATE (Django) keeps up to date, an
 * ETag on reads, and If-Match on writes (428 when missing, 412 when stale).
 *
 * Tests send literal If-Match values derived from the seed versions (captures
 * are not substituted into headers), and every test uses its own records:
 * customers 1 (lost update), 2 (missing If-Match), 3 (read), 4 (missing
 * If-Match, hidden), 5 (successive updates), 6 (stale), 7 (ETag format),
 * 8 (validation), 9 and 10 (task tests only); workshops 1 (last seat),
 * 2 (version flow), 3 (sold out), 4 (missing/stale If-Match), 5 (validation).
 */
const dir = challengeDir(import.meta.url);

const etag = (version: number) => ({ name: 'ETag', matches: `^"${version}"$` });
const ifMatch = (value: string) => ({ 'If-Match': value });

const ALVAREZ = {
  name: 'Alvarez Logistics',
  email: 'ops@alvarez-logistics.example',
  phone: '+1 312 555 0101',
  tier: 'gold',
};

/** Probe tests: they call the update service directly (customers 9 and 10, used nowhere else). */
const TASK_TESTS: readonly WebTest[] = [
  test(
    'task-update-preconditions',
    'task',
    'The update service refuses a missing or stale If-Match and accepts the current version',
    [
      http.put(
        '/__probe/customers/9',
        {
          name: 'Ironwood Analytics',
          email: 'billing@ironwood.example',
          phone: null,
          tier: 'gold',
        },
        { status: 200, json: [json.equals('result', 'precondition-required')] },
      ),
      http.put(
        '/__probe/customers/9',
        {
          name: 'Ironwood Analytics',
          email: 'billing@ironwood.example',
          phone: null,
          tier: 'gold',
        },
        {
          status: 200,
          requestHeaders: ifMatch('"4"'),
          json: [json.equals('result', 'precondition-failed')],
        },
      ),
      http.put(
        '/__probe/customers/9',
        {
          name: 'Ironwood Analytics',
          email: 'billing@ironwood.example',
          phone: null,
          tier: 'gold',
        },
        {
          status: 200,
          requestHeaders: ifMatch('"0"'),
          json: [json.equals('result', 'updated')],
        },
      ),
    ],
  ),
  test(
    'task-version-increments',
    'task',
    'Every successful update raises the version by one, and the old version is refused afterwards',
    [
      http.put(
        '/__probe/customers/10',
        {
          name: 'Juniper Health',
          email: 'it@juniperhealth.example',
          phone: '+1 602 555 0110',
          tier: 'gold',
        },
        {
          status: 200,
          requestHeaders: ifMatch('"0"'),
          json: [json.equals('result', 'updated'), json.equals('version', 1)],
        },
      ),
      http.put(
        '/__probe/customers/10',
        {
          name: 'Juniper Health',
          email: 'it@juniperhealth.example',
          phone: '+1 602 555 0199',
          tier: 'gold',
        },
        {
          status: 200,
          requestHeaders: ifMatch('"0"'),
          json: [json.equals('result', 'precondition-failed')],
        },
      ),
      http.put(
        '/__probe/customers/10',
        {
          name: 'Juniper Health',
          email: 'it@juniperhealth.example',
          phone: '+1 602 555 0199',
          tier: 'platinum',
        },
        {
          status: 200,
          requestHeaders: ifMatch('"1"'),
          json: [json.equals('result', 'updated'), json.equals('version', 2)],
        },
      ),
    ],
  ),
];

const HTTP_CONDITIONAL: readonly WebReferenceTopic[] = [
  {
    id: 'http-etag-if-match',
    title: 'ETag and If-Match (optimistic concurrency over HTTP)',
    source: 'language',
    section: 'HTTP',
    summary:
      'A response can carry an `ETag` header that identifies the version of what was sent, e.g. `ETag: "3"` (the quotes are part of the value). A client that wants to change the resource sends the tag back in `If-Match: "3"`: the server applies the change only if the resource is still at that version. `If-Match` uses strong comparison, so a weak tag such as `W/"3"` never matches.',
    example:
      'GET /api/books/7\n← 200 OK\n← ETag: "3"\n\nPUT /api/books/7\nIf-Match: "3"\n← 200 OK\n← ETag: "4"',
    docUrl: 'https://developer.mozilla.org/en-US/docs/Web/HTTP/Headers/If-Match',
  },
  {
    id: 'http-412',
    title: '412 Precondition Failed',
    source: 'language',
    section: 'HTTP',
    summary:
      'The request had a condition (such as `If-Match`) and it is false: the resource changed since the client read it. Nothing is changed; the client should read the resource again, show the new state to the user, and retry if it still makes sense.',
    docUrl: 'https://developer.mozilla.org/en-US/docs/Web/HTTP/Status/412',
  },
  {
    id: 'http-428',
    title: '428 Precondition Required',
    source: 'language',
    section: 'HTTP',
    summary:
      'The server requires the request to be conditional (for example to carry `If-Match`) and it was not. Used to stop clients from overwriting changes they never saw (RFC 6585).',
    docUrl: 'https://developer.mozilla.org/en-US/docs/Web/HTTP/Status/428',
  },
  HTTP_TOPICS.badRequest,
  HTTP_TOPICS.notFound,
  HTTP_TOPICS.conflict,
];

const LOST_UPDATE: WebReferenceTopic = {
  id: 'lost-update',
  title: 'Lost updates and optimistic locking',
  source: 'language',
  section: 'Concurrency',
  summary:
    'Two users read the same record, both change it, both save: the second save writes its whole (stale) copy and silently erases the first change. Optimistic locking gives each record a version number. Every write says which version it started from and only succeeds if the row still has it (`UPDATE ... SET ..., version = version + 1 WHERE id = ? AND version = ?`); when no row matches, someone else won and the writer must re-read. Nothing is locked while users think, which suits web applications.',
};

const SPRING_REFERENCES: readonly WebReferenceTopic[] = [
  {
    id: 'jpa-version',
    title: '@Version (optimistic locking in JPA)',
    source: 'framework',
    section: 'Persistence',
    summary:
      'A `@Version` attribute (a number, often `long`) is managed by the persistence provider: Hibernate adds `and version=?` to every UPDATE of the entity and increments the value. If the UPDATE changes no row, another transaction changed it first and the flush fails with an optimistic lock exception (Spring: `ObjectOptimisticLockingFailureException`). Do not set the version yourself. It can be declared on a `@MappedSuperclass` and is inherited.',
    signatures: ['@jakarta.persistence.Version'],
    example:
      '@MappedSuperclass\npublic abstract class Audited {\n    @Version\n    private long revision;\n}',
    docUrl:
      'https://jakarta.ee/specifications/persistence/3.2/apidocs/jakarta.persistence/jakarta/persistence/Version.html',
  },
  {
    id: 'jpa-flush',
    title: 'When the UPDATE runs: dirty checking and flush',
    source: 'framework',
    section: 'Persistence',
    summary:
      'Changing a managed entity inside a `@Transactional` method does not run SQL at once: Hibernate writes the change when the persistence context is flushed, at the latest when the transaction commits (after your method returned). The version is incremented by that flush, so an object built before it still shows the old version. `repository.saveAndFlush(entity)` or `repository.flush()` runs the pending UPDATE now.',
    signatures: ['S saveAndFlush(S entity)', 'void flush()'],
    docUrl: 'https://docs.spring.io/spring-data/jpa/reference/jpa/entity-persistence.html',
  },
  {
    id: 'spring-request-header',
    title: '@RequestHeader',
    source: 'framework',
    section: 'Mapping requests',
    summary:
      'Binds a request header to a parameter. A header is required by default: when it is missing Spring answers 400 before your method runs. Use `required = false` to receive `null` instead and decide yourself.',
    signatures: ['@RequestHeader(name = "X-Request-Id", required = false) String requestId'],
    example:
      '@GetMapping("/{id}")\npublic Book get(@PathVariable long id,\n        @RequestHeader(name = "Accept-Language", required = false) String language) { ... }',
    docUrl:
      'https://docs.spring.io/spring-framework/reference/web/webmvc/mvc-controller/ann-methods/requestheader.html',
  },
  {
    id: 'spring-response-etag',
    title: 'Response headers: eTag(...) and status(...)',
    source: 'framework',
    section: 'Returning HTTP responses',
    summary:
      '`ResponseEntity.ok().eTag(tag).body(value)` sends 200 with an `ETag` header (Spring adds quotes if the tag has none). `ResponseEntity.status(HttpStatus.PRECONDITION_FAILED)` (412) and `HttpStatus.PRECONDITION_REQUIRED` (428) start other responses; `.body(Map.of("message", "..."))` adds a JSON body.',
    signatures: [
      'ResponseEntity.ok().eTag(String tag).body(T body)',
      'ResponseEntity.status(HttpStatus status)',
    ],
    example: 'return ResponseEntity.ok().eTag("\\"" + book.revision() + "\\"").body(book);',
    docUrl:
      'https://docs.spring.io/spring-framework/docs/current/javadoc-api/org/springframework/http/ResponseEntity.HeadersBuilder.html',
  },
  {
    id: 'project-etags',
    title: 'ETags, UpdateResult, BookingResult (provided)',
    source: 'project',
    section: 'Project code',
    summary:
      '`ETags.of(version)` builds the ETag text (`"3"`); `ETags.matches(ifMatch, version)` is true only when a non-null If-Match value names exactly that version; `ETags.parse(ifMatch)` returns the version as an `OptionalLong`. `UpdateResult` and `BookingResult` list every outcome of the services. `ApiExceptionHandler` already answers 412 when Hibernate detects a concurrent change (`ObjectOptimisticLockingFailureException`). `WorkshopController` already follows the HTTP contract and is a working example.',
    signatures: [
      'static String ETags.of(long version)',
      'static boolean ETags.matches(String ifMatch, long version)',
      'static OptionalLong ETags.parse(String ifMatch)',
      'record UpdateResult.PreconditionFailed(long currentVersion)',
      'CustomerView.of(Customer customer)',
    ],
  },
  SPRING_TOPICS.responseEntity,
  SPRING_TOPICS.switchPatterns,
  LOST_UPDATE,
  ...HTTP_CONDITIONAL,
];

const DJANGO_REFERENCES: readonly WebReferenceTopic[] = [
  {
    id: 'django-conditional-update',
    title: 'Conditional UPDATE with filter().update() and F()',
    source: 'framework',
    section: 'Data access',
    summary:
      '`QuerySet.update(...)` runs one SQL UPDATE for the rows the filter matches and returns how many rows it changed. Putting the expected version in the filter makes the update conditional: `0` means the row changed (or vanished) since it was read. `F("version") + 1` increments in the database, without reading the value first. `update()` does not call `save()` and does not refresh objects you already loaded: use `obj.refresh_from_db()`.',
    signatures: [
      'Model.objects.filter(pk=pk, revision=expected).update(field=value, revision=F("revision") + 1) -> int',
      'instance.refresh_from_db()',
    ],
    example:
      'changed = Book.objects.filter(pk=7, revision=3).update(title="Dune", revision=F("revision") + 1)\nif changed == 0:\n    ...  # someone else changed book 7 first',
    docUrl: 'https://docs.djangoproject.com/en/5.2/ref/models/querysets/#update',
  },
  {
    id: 'drf-request-headers',
    title: 'Request and response headers',
    source: 'framework',
    section: 'Requests and responses',
    summary:
      '`request.headers` is a case-insensitive mapping of the request headers: `request.headers.get("If-Match")` is the value, or `None` when the header was not sent. `Response(data, status=..., headers={"ETag": ...})` sets response headers. DRF has `status.HTTP_412_PRECONDITION_FAILED` and `status.HTTP_428_PRECONDITION_REQUIRED`.',
    signatures: ['request.headers.get(name)', 'Response(data, status=None, headers=None)'],
    docUrl:
      'https://docs.djangoproject.com/en/5.2/ref/request-response/#django.http.HttpRequest.headers',
  },
  {
    id: 'project-etags',
    title: 'etags, results (provided)',
    source: 'project',
    section: 'Project code',
    summary:
      '`etags.etag(version)` builds the ETag text (`\'"3"\'`); `etags.parse_if_match(value)` returns the version an If-Match value names, or `None` when it is not exactly one strong version ETag; `etags.matches(value, version)`. `results.py` lists every outcome of the services (`Updated`, `NotFound`, `PreconditionRequired`, `PreconditionFailed(current_version)`, `Invalid(errors)`, `Booked`, `SoldOut`). `workshop_views.py` already follows the HTTP contract and is a working example.',
    signatures: [
      'etags.etag(version) -> str',
      'etags.parse_if_match(value) -> int | None',
      'etags.matches(value, version) -> bool',
    ],
  },
  DJANGO_TOPICS.response,
  DJANGO_TOPICS.querysets,
  DJANGO_TOPICS.transactions,
  LOST_UPDATE,
  ...HTTP_CONDITIONAL,
];

const SPRING = 'src/main/java/com/pracstack/support';

const springTasks: WebTask[] = [
  {
    id: 'etag-on-read',
    title: 'Send the ETag when a customer is read',
    description:
      '`GET /api/customers/{id}` must tell the client which version it is looking at: an `ETag` header `"<version>"`, next to the `version` already in the body.',
    file: `${SPRING}/web/CustomerController.java`,
    region: 'read',
    acceptance: [
      '`GET /api/customers/3` returns 200, `version` 7 and `ETag: "7"`.',
      'An unknown id still returns 404.',
    ],
    concepts: ['ETag', 'ResponseEntity headers'],
    hints: [
      'The view already has the version; the response only lacks a header. The provided WorkshopController does the same thing for workshops.',
      '`ETags.of(version)` builds the tag text; `ResponseEntity.ok().eTag(...)` adds the header. `customers.find(id)` is an `Optional<CustomerView>`.',
      '`customers.find(id).map(c -> ResponseEntity.ok().eTag(ETags.of(c.version())).body(c)).orElseGet(() -> ResponseEntity.notFound().build())`.',
    ],
    references: ['spring-response-etag', 'project-etags', 'http-etag-if-match'],
    verifiedBy: ['reads-customer-with-etag', 'hidden:reading'],
  },
  {
    id: 'update-preconditions',
    title: 'Refuse writes based on a missing or stale version',
    description:
      'In `CustomerService.update`, after the 404 check: no If-Match → `PreconditionRequired`; an If-Match that does not name the current version → `PreconditionFailed(currentVersion)`; only then validate and apply. Make sure the returned view shows the version the change produced.',
    file: `${SPRING}/service/CustomerService.java`,
    region: 'update',
    acceptance: [
      '`ifMatch == null` → `PreconditionRequired`, nothing changes.',
      'A stale or malformed If-Match → `PreconditionFailed`, nothing changes.',
      'A matching If-Match → `Updated`, whose `customer().version()` is the new version.',
    ],
    concepts: ['Optimistic locking', 'Preconditions before validation', 'Flush timing'],
    hints: [
      'Compare what the client says it edited with what is stored now, before touching the entity. Then think about when Hibernate actually writes the change and increments the version: the view you return is built before the transaction commits.',
      '`ETags.matches(ifMatch, customer.getVersion())`; `new UpdateResult.PreconditionFailed(customer.getVersion())`. `customers.saveAndFlush(customer)` runs the UPDATE (and the version increment) immediately.',
      '`if (ifMatch == null) return new UpdateResult.PreconditionRequired(); if (!ETags.matches(...)) return new UpdateResult.PreconditionFailed(...);` … `customer.apply(form); customers.saveAndFlush(customer); return new UpdateResult.Updated(CustomerView.of(customer));`',
    ],
    references: ['project-etags', 'jpa-flush', 'lost-update', 'http-412', 'http-428'],
    verifiedBy: ['task-update-preconditions', 'hidden:preconditions'],
  },
  {
    id: 'version-attribute',
    title: 'Let Hibernate manage the version',
    description:
      'The `version` column exists but nothing increments it, so every ETag stays at its seed value forever. Make it a JPA version attribute in `VersionedEntity` (customers and workshops both extend it).',
    file: `${SPRING}/model/VersionedEntity.java`,
    region: 'version',
    acceptance: [
      'Each successful change raises the version by exactly one.',
      "Hibernate's UPDATE now has `where id=? and version=?` (see the Output tab), so a concurrent change that slipped past the If-Match check fails instead of overwriting (412 by the provided ApiExceptionHandler).",
    ],
    concepts: ['@Version', '@MappedSuperclass', 'Versioned UPDATE statements'],
    hints: [
      'JPA has an annotation that turns a numeric field into an optimistic-locking version the provider checks and increments on every UPDATE.',
      '`jakarta.persistence.Version` on the field; add the import in the imports region.',
      'Put `@Version` above `@Column(nullable = false) private long version;`. Do not write a setter: the version is not yours to change.',
    ],
    references: ['jpa-version', 'lost-update'],
    verifiedBy: ['task-version-increments', 'hidden:versioning'],
    requires: ['update-preconditions'],
  },
  {
    id: 'update-endpoint',
    title: 'Pass If-Match to the service and answer 428 and 412',
    description:
      '`PUT /api/customers/{id}` ignores the If-Match header. Read it (it may be missing), pass it to the service, and map every result: 200 with the new `ETag`, 404, 400, 428 and 412 with `{ "message": "..." }`.',
    file: `${SPRING}/web/CustomerController.java`,
    region: 'update',
    acceptance: [
      'No If-Match: 428, and the customer is unchanged.',
      'A stale If-Match: 412, and the customer is unchanged.',
      'The current If-Match: 200 with the updated customer and `ETag` of the new version.',
    ],
    concepts: ['@RequestHeader', '428 Precondition Required', '412 Precondition Failed'],
    hints: [
      'A missing header must reach your code (it is a 428, not a 400), and the ETag of the response must be the version after the change.',
      '`@RequestHeader(name = "If-Match", required = false) String ifMatch`; `HttpStatus.PRECONDITION_REQUIRED`, `HttpStatus.PRECONDITION_FAILED`; `ResponseEntity.ok().eTag(...)`. WorkshopController.book is the same pattern.',
      'Add the parameter, call `customers.update(id, ifMatch, form)`, and replace `default` with `case UpdateResult.PreconditionRequired r -> ResponseEntity.status(...).body(Map.of("message", ...))` and the same for `PreconditionFailed`.',
    ],
    references: [
      'spring-request-header',
      'spring-response-etag',
      'java-switch-patterns',
      'http-428',
      'http-412',
    ],
    verifiedBy: ['update-requires-if-match', 'prevents-lost-update', 'hidden:lost-update'],
    requires: ['update-preconditions', 'version-attribute'],
  },
  {
    id: 'book-seat',
    title: 'Book the last seat only once',
    description:
      'In `BookingService.book`, apply the same preconditions to bookings (the controller already passes If-Match): 428 without it, 412 when the workshop changed since the client read it, then 400 and 409 (sold out) as before. The response must show the new version.',
    file: `${SPRING}/service/BookingService.java`,
    region: 'book',
    acceptance: [
      'Two agents who both read "1 seat left" at version 4: the first booking (If-Match "4") succeeds with ETag "5", the second (If-Match "4") gets 412 and books nothing.',
      'Booking a sold-out workshop with its current version returns 409 and changes nothing.',
    ],
    concepts: ['Optimistic locking for inventory', 'Flush timing'],
    hints: [
      'It is the customer update again: check the client’s version before validating and taking the seat, and make sure the version increment has happened before you build the view.',
      '`ETags.matches(ifMatch, workshop.getVersion())`; `workshops.flush()` (or `saveAndFlush(workshop)`) after `takeSeat()` and saving the booking.',
      'Insert the two precondition returns right after the 404 check, and `workshops.flush();` before `return new BookingResult.Booked(view(workshop));`.',
    ],
    references: ['project-etags', 'jpa-flush', 'jpa-version', 'http-412', 'http-409'],
    verifiedBy: ['books-last-seat', 'hidden:bookings'],
    requires: ['version-attribute'],
  },
];

const djangoTasks: WebTask[] = [
  {
    id: 'etag-on-read',
    title: 'Send the ETag when a customer is read',
    description:
      '`GET /api/customers/<id>` must tell the client which version it is looking at: an `ETag` header `"<version>"`, next to the `version` already in the body.',
    file: 'support/views.py',
    region: 'read',
    acceptance: [
      '`GET /api/customers/3` returns 200, `version` 7 and `ETag: "7"`.',
      'An unknown id still returns 404.',
    ],
    concepts: ['ETag', 'Response headers'],
    hints: [
      'The serializer already sends the version; the response only lacks a header. `workshop_views.py` does the same thing for workshops.',
      '`etag(customer.version)` builds the tag text; `Response(data, headers={...})` adds the header.',
      '`return Response(CustomerSerializer(customer).data, headers={"ETag": etag(customer.version)})`.',
    ],
    references: ['drf-request-headers', 'project-etags', 'http-etag-if-match'],
    verifiedBy: ['reads-customer-with-etag', 'hidden:reading'],
  },
  {
    id: 'update-preconditions',
    title: 'Update only the version the client read',
    description:
      'In `update_customer`, after the 404 check: no If-Match → `PreconditionRequired()`; an If-Match that does not name the current version → `PreconditionFailed(current)`; then validate. Write the change with one conditional UPDATE that also increments the version, so a concurrent change between your read and your write cannot be overwritten.',
    file: 'support/services.py',
    region: 'update',
    acceptance: [
      '`if_match is None` → `PreconditionRequired()`, nothing changes.',
      'A stale or malformed If-Match → `PreconditionFailed(...)`, nothing changes.',
      'A matching If-Match → `Updated(customer)` with the version raised by one.',
    ],
    concepts: ['Optimistic locking', 'Conditional UPDATE', 'F expressions'],
    hints: [
      'Reading, comparing and then calling `save()` still leaves a gap in which another request can write. Make the database compare and write in one statement: update the row only "where id = ? and version = ?".',
      '`etags.parse_if_match(if_match)`; `Customer.objects.filter(pk=pk, version=expected).update(**form.validated_data, version=F("version") + 1)` returns the number of rows changed; `customer.refresh_from_db()`.',
      'Precondition returns first; after validation: `changed = ...update(...)`; `if changed == 0: return PreconditionFailed(Customer.objects.get(pk=pk).version)`; then `customer.refresh_from_db()` and `return Updated(customer)`.',
    ],
    references: [
      'project-etags',
      'django-conditional-update',
      'lost-update',
      'http-412',
      'http-428',
    ],
    verifiedBy: [
      'task-update-preconditions',
      'task-version-increments',
      'hidden:preconditions',
      'hidden:versioning',
    ],
  },
  {
    id: 'update-endpoint',
    title: 'Pass If-Match to the service and answer 428 and 412',
    description:
      '`PUT /api/customers/<id>` ignores the If-Match header. Pass it (or `None`) to the service and map every result: 200 with the new `ETag`, 404, 400, 428 and 412 with `{"message": "..."}`.',
    file: 'support/views.py',
    region: 'update',
    acceptance: [
      'No If-Match: 428, and the customer is unchanged.',
      'A stale If-Match: 412, and the customer is unchanged.',
      'The current If-Match: 200 with the updated customer and `ETag` of the new version.',
    ],
    concepts: ['Request headers', '428 Precondition Required', '412 Precondition Failed'],
    hints: [
      'The view decides status codes and headers; the service already tells you which case it is.',
      '`request.headers.get("If-Match")`; `status.HTTP_428_PRECONDITION_REQUIRED`, `status.HTTP_412_PRECONDITION_FAILED`; `headers={"ETag": etag(...)}`. `WorkshopBookingsView.post` is the same pattern.',
      'Call `services.update_customer(pk, request.headers.get("If-Match"), request.data)` and add `case PreconditionRequired():` and `case PreconditionFailed(current_version=current):` to the `match`.',
    ],
    references: ['drf-request-headers', 'drf-response', 'http-428', 'http-412'],
    verifiedBy: ['update-requires-if-match', 'prevents-lost-update', 'hidden:lost-update'],
    requires: ['update-preconditions'],
  },
  {
    id: 'book-seat',
    title: 'Book the last seat only once',
    description:
      'In `book_seat`, apply the same preconditions to bookings (the view already passes If-Match): 428 without it, 412 when the workshop changed since the client read it, then 400 and 409 (sold out). Take the seat with one conditional UPDATE that checks the version and that a seat is left, and raises the version.',
    file: 'support/services.py',
    region: 'book',
    acceptance: [
      'Two agents who both read "1 seat left" at version 4: the first booking (If-Match "4") succeeds with ETag "5", the second (If-Match "4") gets 412 and books nothing.',
      'Booking a sold-out workshop with its current version returns 409 and changes nothing.',
    ],
    concepts: ['Optimistic locking for inventory', 'Conditional UPDATE', 'transaction.atomic'],
    hints: [
      'It is the customer update again, plus one more condition in the same statement: there must still be a seat.',
      '`Workshop.objects.filter(pk=pk, version=expected, seats_left__gt=0).update(seats_left=F("seats_left") - 1, version=F("version") + 1)` inside `transaction.atomic()`, then create the `Booking`.',
      'If the update changed 0 rows, re-read the workshop: same version → `SoldOut()`, otherwise `PreconditionFailed(current.version)`. After the booking, `workshop.refresh_from_db()` and `return Booked(workshop)`.',
    ],
    references: ['django-conditional-update', 'django-transactions', 'http-412', 'http-409'],
    verifiedBy: ['books-last-seat', 'hidden:bookings'],
  },
];

export const source: WebChallengeSource = {
  challenge: {
    id: 'lost-update-optimistic-locking',
    version: 1,
    title: 'Incident: Lost Updates in the Support Desk',
    summary:
      'Two support agents edit the same customer and one change silently disappears; two agents sell the last workshop seat. Add optimistic locking end to end: versions, ETags, If-Match, 428 and 412.',
    difficulty: 'medium',
    category: 'database',
    estimatedMinutes: 50,
    access: 'free',
    competencies: ['optimistic-locking', 'http-conditional-requests', 'jpa', 'rest-apis'],
    prerequisiteSkills: ['spring-boot/sb-data-jpa', 'spring-boot/sb-transactions', 'django/dj-orm'],
    objectives: [
      'Explain how a lost update happens when two clients read, change and save the same record.',
      'Use a version column for optimistic locking: JPA @Version, or a conditional UPDATE with F() in Django.',
      'Expose versions over HTTP with ETag and require If-Match on writes (428 when missing, 412 when stale).',
      'Know when the ORM writes the change and increments the version (flush), and return the version a change produced.',
      'Protect a limited inventory (the last seat) with the same mechanism.',
    ],
    learning: {
      primary: [
        'Sending the version as an ETag and requiring If-Match on every write.',
        'Refusing a write whose If-Match is missing (428) or stale (412), with nothing changed.',
        'Keeping the version up to date in the database: @Version (Spring) or a conditional UPDATE that increments it (Django).',
        'Returning the new version (ETag) after a change.',
        'Booking the last seat only once.',
      ],
      supporting: [
        'When Hibernate flushes and increments the version; saveAndFlush.',
        'filter().update() returns the number of changed rows; F() expressions.',
        'Optional request headers (@RequestHeader(required = false), request.headers.get).',
      ],
      provided: [
        'Project setup, entities/models, repositories, seed data and the database schema (the version column already exists).',
        'ETag helpers (formatting and strict parsing of If-Match), result types, body validation.',
        'The workshop endpoints in the controller/views layer (a working example of the HTTP contract).',
        'Spring Boot: an exception handler that answers 412 when Hibernate detects a concurrent change.',
      ],
      extensions: [
        'Retrying automatically on 412, merging non-conflicting field changes, and If-None-Match on reads are out of scope.',
      ],
    },
    instructions: [
      {
        kind: 'paragraph',
        text: 'You are on call for the support desk platform: the API that support agents use to look after customer accounts and to book customers into paid training workshops.',
      },
      { kind: 'heading', text: 'The incident' },
      {
        kind: 'list',
        items: [
          'Support lead, 09:12: "Maya updated the phone number of Alvarez Logistics while Jordan, in the same record, fixed their email. Jordan saved a minute later. Maya\'s phone number is gone, and nobody got an error."',
          'Training team, 09:40: "The Executive Negotiation Masterclass has 4 seats. Two agents both saw 1 seat left and both booked it. We now have 5 people for 4 chairs."',
          'Database admin: "There is a `version` column on customers and workshops. It was added last quarter for exactly this, but every row still has the value it was created with."',
        ],
      },
      {
        kind: 'paragraph',
        text: 'Both reports are the same bug, a lost update: each client reads a record, changes its copy, and writes the whole copy back without checking whether someone else changed the record in between. Reproduce it with the HTTP client: read customer 1, send two `PUT /api/customers/1` requests that each change a different field from the same starting point, and read it again.',
      },
      { kind: 'heading', text: 'The contract (optimistic locking over HTTP)' },
      {
        kind: 'list',
        items: [
          'Customers and workshops have a `version`: the number of changes since the record was created. Every successful change raises it by exactly one; a refused request does not change it.',
          '`GET /api/customers/{id}` and `GET /api/workshops/{id}` return 200 with the record (including `version`) and an `ETag` header holding the version in double quotes, e.g. `ETag: "7"`. Unknown ids return 404.',
          '`PUT /api/customers/{id}` with `{ "name", "email", "phone", "tier" }` replaces those fields. It must carry `If-Match` with the ETag the client read. Checks in this order: unknown customer → 404; no `If-Match` → 428 Precondition Required; `If-Match` not equal to the current ETag → 412 Precondition Failed; invalid body → 400 with `{ "errors": { ... } }`. 428 and 412 have a body `{ "message": "..." }` and change nothing. Otherwise 200 with the updated customer and the `ETag` of its new version.',
          'Only an exact strong ETag of the current version matches: `"3"` matches version 3, but `3` (no quotes), `W/"3"` (weak) and `"2"` do not (412). The HTTP standard also defines `If-Match: *` ("any version"); this API does not accept it, because it would let the lost update back in.',
          '`POST /api/workshops/{id}/bookings` with `{ "attendee": "..." }` books one seat, with the same rules: 404, then 428, then 412, then 400; then 409 Conflict with `{ "message": "..." }` when no seat is left. Otherwise 200 with the workshop (`seatsLeft` one lower, the new booking last in `bookings`) and the `ETag` of its new version.',
          'Validation (provided): `name` 1–100 characters, a valid `email`, optional `phone` (at most 40 characters), `tier` one of `standard`, `gold`, `platinum`; `attendee` 1–100 characters. Values are trimmed.',
        ],
      },
      { kind: 'heading', text: 'Where to work' },
      {
        kind: 'list',
        items: [
          'Spring Boot (Hibernate 7 on H2): `VersionedEntity` (the version attribute), `CustomerController` (ETag on read; the PUT endpoint), `CustomerService.update` and `BookingService.book`. `WorkshopController` already follows the contract: use it as an example. The Output tab shows every SQL statement Hibernate runs.',
          'Django (SQLite): `views.py` (ETag on read; the PUT view), and `update_customer` and `book_seat` in `services.py`. `workshop_views.py` already follows the contract.',
          'Do not just compare versions in memory and then save: between your read and your write another request can still commit. Let the database check the version as part of the UPDATE (Hibernate does it for `@Version` attributes; in Django filter the UPDATE by version).',
          'You only edit the highlighted regions. The Tasks tab has the steps and hints; the Reference tab explains ETag/If-Match and the framework APIs.',
        ],
      },
      { kind: 'heading', text: 'How your API is tested' },
      {
        kind: 'paragraph',
        text: 'Your project is built and started in a sandbox with fresh seed data, and tests send real HTTP requests in order against one running instance. Each test uses its own customers and workshops, and sends literal If-Match values that follow from the seed versions (for example customer 1 starts at version 0, so after one successful update its ETag is "1"). Hidden tests check more version sequences, the exact ETag format, validation after the preconditions, sold-out workshops and unknown ids, and report only their category.',
      },
    ],
    endpoints: [
      {
        method: 'GET',
        path: '/api/customers/1',
        summary: 'One customer, with an ETag of its version.',
        responses: ['200 OK with the customer and ETag: "<version>"', '404 Not Found'],
      },
      {
        method: 'PUT',
        path: '/api/customers/1',
        summary: 'Replace the editable fields. Send If-Match: "<version you read>".',
        exampleBody: JSON.stringify(ALVAREZ, null, 2),
        responses: [
          '200 OK with the customer and the ETag of the new version',
          '400 Bad Request with { "errors": { ... } }',
          '404 Not Found',
          '412 Precondition Failed: the customer changed since you read it',
          '428 Precondition Required: no If-Match header',
        ],
      },
      {
        method: 'GET',
        path: '/api/workshops/1',
        summary: 'One workshop with its bookings, and an ETag of its version.',
        responses: ['200 OK with the workshop and ETag: "<version>"', '404 Not Found'],
      },
      {
        method: 'POST',
        path: '/api/workshops/1/bookings',
        summary: 'Book one seat. Send If-Match: "<version you read>".',
        exampleBody: JSON.stringify({ attendee: 'Dana Whitfield' }, null, 2),
        responses: [
          '200 OK with the workshop and the ETag of the new version',
          '400 Bad Request with { "errors": { ... } }',
          '404 Not Found',
          '409 Conflict: no seat left',
          '412 Precondition Failed',
          '428 Precondition Required',
        ],
      },
    ],
    hints: [
      'Reproduce the lost update first: two PUTs that both start from version 0 and change different fields. Then look at the version column: nothing ever changes it.',
      'The version must be checked by the database in the same statement that writes (`... where id = ? and version = ?`), not only compared in memory.',
      'A missing If-Match is a different answer (428) from a wrong one (412). In Spring, a required @RequestHeader turns a missing header into 400 before your code runs.',
      'Spring: Hibernate increments the version when it flushes, normally at commit, after your method returned. Flush before building the response, or its ETag shows the old version.',
    ],
    visibleTests: [
      test(
        'reads-customer-with-etag',
        'reading',
        'Reading customer 3 (version 7) returns its version in the body and as ETag "7"; an unknown id returns 404',
        [
          http.get('/api/customers/3', {
            status: 200,
            json: [
              json.equals('id', 3),
              json.equals('name', 'Cedar & Pine Furniture'),
              json.equals('version', 7),
            ],
            headers: [etag(7)],
          }),
          http.get('/api/customers/999999', { status: 404 }),
        ],
      ),
      test(
        'update-requires-if-match',
        'preconditions',
        'A PUT without If-Match returns 428 and changes nothing',
        [
          http.put(
            '/api/customers/2',
            {
              name: 'Brightline Dental',
              email: 'office@brightline.example',
              phone: '+1 415 555 0177',
              tier: 'standard',
            },
            { status: 428, json: [json.type('message', 'string')] },
          ),
          http.get('/api/customers/2', {
            status: 200,
            json: [json.equals('phone', '+1 415 555 0102'), json.equals('version', 0)],
            headers: [etag(0)],
          }),
        ],
      ),
      test(
        'prevents-lost-update',
        'lost-update',
        'Two agents edit customer 1 from version 0: the first save returns ETag "1", the second gets 412, and the first change survives',
        [
          http.get('/api/customers/1', { status: 200, headers: [etag(0)] }),
          http.put(
            '/api/customers/1',
            { ...ALVAREZ, phone: '+1 312 555 0199' },
            {
              status: 200,
              requestHeaders: ifMatch('"0"'),
              json: [json.equals('phone', '+1 312 555 0199'), json.equals('version', 1)],
              headers: [etag(1)],
            },
          ),
          http.put(
            '/api/customers/1',
            { ...ALVAREZ, email: 'logistics@alvarez-logistics.example' },
            { status: 412, requestHeaders: ifMatch('"0"'), json: [json.type('message', 'string')] },
          ),
          http.get('/api/customers/1', {
            status: 200,
            json: [
              json.equals('phone', '+1 312 555 0199'),
              json.equals('email', 'ops@alvarez-logistics.example'),
              json.equals('version', 1),
            ],
            headers: [etag(1)],
          }),
        ],
      ),
      test(
        'books-last-seat',
        'bookings',
        'Two agents book the last seat of workshop 1 from version 4: the first gets it (ETag "5"), the second gets 412, and a retry finds it sold out (409)',
        [
          http.get('/api/workshops/1', {
            status: 200,
            json: [json.equals('seatsLeft', 1), json.equals('bookings.length', 3)],
            headers: [etag(4)],
          }),
          http.post(
            '/api/workshops/1/bookings',
            { attendee: 'Dana Whitfield' },
            {
              status: 200,
              requestHeaders: ifMatch('"4"'),
              json: [
                json.equals('seatsLeft', 0),
                json.equals('version', 5),
                json.equals('bookings.length', 4),
                json.equals('bookings.3.attendee', 'Dana Whitfield'),
              ],
              headers: [etag(5)],
            },
          ),
          http.post(
            '/api/workshops/1/bookings',
            { attendee: 'Felix Wagner' },
            { status: 412, requestHeaders: ifMatch('"4"') },
          ),
          http.get('/api/workshops/1', {
            status: 200,
            json: [
              json.equals('seatsLeft', 0),
              json.equals('bookings.length', 4),
              json.notContains('bookings', { attendee: 'Felix Wagner' }),
            ],
            headers: [etag(5)],
          }),
          http.post(
            '/api/workshops/1/bookings',
            { attendee: 'Felix Wagner' },
            { status: 409, requestHeaders: ifMatch('"5"'), json: [json.type('message', 'string')] },
          ),
        ],
      ),
    ],
  },
  hiddenTests: [
    test('reads-carry-etag', 'reading', 'every read carries the ETag of the current version', [
      http.get('/api/customers/4', {
        status: 200,
        json: [json.equals('version', 3)],
        headers: [etag(3)],
      }),
      http.get('/api/workshops/5', {
        status: 200,
        json: [json.equals('version', 1), json.equals('seatsLeft', 2)],
        headers: [etag(1)],
      }),
    ]),
    test(
      'successive-updates',
      'versioning',
      'each update raises the version by one and returns the new ETag',
      [
        http.put(
          '/api/customers/5',
          {
            name: 'Evergreen Clinics',
            email: 'it@evergreen.example',
            phone: '+1 206 555 0155',
            tier: 'standard',
          },
          {
            status: 200,
            requestHeaders: ifMatch('"2"'),
            json: [json.equals('version', 3)],
            headers: [etag(3)],
          },
        ),
        http.put(
          '/api/customers/5',
          {
            name: 'Evergreen Clinics',
            email: 'it@evergreen.example',
            phone: '+1 206 555 0155',
            tier: 'gold',
          },
          {
            status: 200,
            requestHeaders: ifMatch('"3"'),
            json: [json.equals('version', 4), json.equals('tier', 'gold')],
            headers: [etag(4)],
          },
        ),
        http.get('/api/customers/5', {
          status: 200,
          json: [
            json.equals('version', 4),
            json.equals('tier', 'gold'),
            json.equals('phone', '+1 206 555 0155'),
          ],
          headers: [etag(4)],
        }),
      ],
    ),
    test(
      'stale-update-changes-nothing',
      'lost-update',
      'a stale or unknown version is refused with 412 and leaves the record as the winner saved it',
      [
        http.put(
          '/api/customers/6',
          {
            name: 'Foxglove Studios LLC',
            email: 'studio@foxglove.example',
            phone: '+1 646 555 0106',
            tier: 'standard',
          },
          { status: 200, requestHeaders: ifMatch('"0"'), headers: [etag(1)] },
        ),
        http.put(
          '/api/customers/6',
          {
            name: 'Foxglove Studios',
            email: 'studio@foxglove.example',
            phone: '+1 646 555 0106',
            tier: 'platinum',
          },
          { status: 412, requestHeaders: ifMatch('"0"') },
        ),
        http.put(
          '/api/customers/6',
          {
            name: 'Foxglove Studios',
            email: 'studio@foxglove.example',
            phone: '+1 646 555 0106',
            tier: 'platinum',
          },
          { status: 412, requestHeaders: ifMatch('"7"') },
        ),
        http.get('/api/customers/6', {
          status: 200,
          json: [
            json.equals('name', 'Foxglove Studios LLC'),
            json.equals('tier', 'standard'),
            json.equals('version', 1),
          ],
        }),
      ],
    ),
    test(
      'if-match-must-be-exact',
      'preconditions',
      'only the exact strong ETag matches: an unquoted or weak tag is refused with 412',
      [
        http.put(
          '/api/customers/7',
          {
            name: 'Granite Ridge Bank',
            email: 'vendors@graniteridge.example',
            phone: '+1 617 555 0107',
            tier: 'platinum',
          },
          { status: 412, requestHeaders: ifMatch('0') },
        ),
        http.put(
          '/api/customers/7',
          {
            name: 'Granite Ridge Bank',
            email: 'vendors@graniteridge.example',
            phone: '+1 617 555 0107',
            tier: 'platinum',
          },
          { status: 412, requestHeaders: ifMatch('W/"0"') },
        ),
        http.get('/api/customers/7', {
          status: 200,
          json: [
            json.equals('email', 'vendor-mgmt@graniteridge.example'),
            json.equals('version', 0),
          ],
        }),
        http.put(
          '/api/customers/7',
          {
            name: 'Granite Ridge Bank',
            email: 'vendors@graniteridge.example',
            phone: '+1 617 555 0107',
            tier: 'platinum',
          },
          {
            status: 200,
            requestHeaders: ifMatch('"0"'),
            json: [json.equals('email', 'vendors@graniteridge.example')],
            headers: [etag(1)],
          },
        ),
      ],
    ),
    test(
      'missing-if-match-customer',
      'preconditions',
      'a customer update without If-Match is refused with 428 and changes nothing',
      [
        http.put(
          '/api/customers/4',
          {
            name: 'Delta Freight Partners',
            email: 'dispatch@deltafreight.example',
            phone: null,
            tier: 'standard',
          },
          { status: 428, json: [json.type('message', 'string')] },
        ),
        http.get('/api/customers/4', {
          status: 200,
          json: [
            json.equals('tier', 'gold'),
            json.equals('phone', '+1 214 555 0104'),
            json.equals('version', 3),
          ],
          headers: [etag(3)],
        }),
      ],
    ),
    test(
      'booking-preconditions',
      'bookings',
      'a booking without If-Match gets 428 and with a wrong version 412; no seat is taken',
      [
        http.post('/api/workshops/4/bookings', { attendee: 'Sam Ortega' }, { status: 428 }),
        http.post(
          '/api/workshops/4/bookings',
          { attendee: 'Sam Ortega' },
          { status: 412, requestHeaders: ifMatch('"3"') },
        ),
        http.get('/api/workshops/4', {
          status: 200,
          json: [
            json.equals('seatsLeft', 20),
            json.equals('bookings.length', 0),
            json.equals('version', 0),
          ],
          headers: [etag(0)],
        }),
      ],
    ),
    test(
      'booking-version-flow',
      'bookings',
      'consecutive bookings each raise the version; a booking from a stale read is refused',
      [
        http.post(
          '/api/workshops/2/bookings',
          { attendee: 'Iris Moreau' },
          {
            status: 200,
            requestHeaders: ifMatch('"0"'),
            json: [json.equals('seatsLeft', 2), json.equals('version', 1)],
            headers: [etag(1)],
          },
        ),
        http.post(
          '/api/workshops/2/bookings',
          { attendee: 'Jonas Berg' },
          {
            status: 200,
            requestHeaders: ifMatch('"1"'),
            json: [
              json.equals('seatsLeft', 1),
              json.equals('bookings.length', 11),
              json.equals('bookings.10.attendee', 'Jonas Berg'),
            ],
            headers: [etag(2)],
          },
        ),
        http.post(
          '/api/workshops/2/bookings',
          { attendee: 'Kai Lindqvist' },
          { status: 412, requestHeaders: ifMatch('"1"') },
        ),
        http.get('/api/workshops/2', {
          status: 200,
          json: [
            json.equals('seatsLeft', 1),
            json.equals('version', 2),
            json.notContains('bookings', { attendee: 'Kai Lindqvist' }),
          ],
        }),
      ],
    ),
    test(
      'sold-out',
      'bookings',
      'a sold-out workshop answers 409 for its current version and 412 for an old one, unchanged',
      [
        http.post(
          '/api/workshops/3/bookings',
          { attendee: 'Lea Novak' },
          { status: 409, requestHeaders: ifMatch('"6"') },
        ),
        http.post(
          '/api/workshops/3/bookings',
          { attendee: 'Lea Novak' },
          { status: 412, requestHeaders: ifMatch('"5"') },
        ),
        http.get('/api/workshops/3', {
          status: 200,
          json: [
            json.equals('seatsLeft', 0),
            json.equals('version', 6),
            json.equals('bookings.length', 2),
          ],
        }),
      ],
    ),
    test(
      'validation-after-preconditions',
      'validation',
      'an invalid body with the current If-Match returns 400 and does not change the version',
      [
        http.put(
          '/api/customers/8',
          { name: '  ', email: 'not-an-email', phone: null, tier: 'gold' },
          {
            status: 400,
            requestHeaders: ifMatch('"0"'),
            json: [json.exists('errors.name'), json.exists('errors.email')],
          },
        ),
        http.get('/api/customers/8', {
          status: 200,
          json: [json.equals('name', 'Harborview Hotels'), json.equals('version', 0)],
        }),
        http.post(
          '/api/workshops/5/bookings',
          { attendee: '   ' },
          { status: 400, requestHeaders: ifMatch('"1"'), json: [json.exists('errors.attendee')] },
        ),
        http.get('/api/workshops/5', {
          status: 200,
          json: [json.equals('seatsLeft', 2), json.equals('version', 1)],
        }),
      ],
    ),
    test('unknown-records', 'not-found', 'unknown customers and workshops return 404', [
      http.put('/api/customers/999999', ALVAREZ, { status: 404, requestHeaders: ifMatch('"0"') }),
      http.get('/api/workshops/999999', { status: 404 }),
      http.post(
        '/api/workshops/999999/bookings',
        { attendee: 'Nobody' },
        { status: 404, requestHeaders: ifMatch('"0"') },
      ),
    ]),
  ],
  implementations: [
    implementation(dir, {
      framework: 'spring-boot',
      status: 'available',
      runtime: 'Java 21 · Spring Boot 4.1 · Spring Data JPA (Hibernate 7)',
      database: 'h2',
      editable: [
        `${SPRING}/model/VersionedEntity.java`,
        `${SPRING}/web/CustomerController.java`,
        `${SPRING}/service/CustomerService.java`,
        `${SPRING}/service/BookingService.java`,
      ],
      configuration: [
        'pom.xml',
        'src/main/resources/application.properties',
        'src/main/resources/data.sql',
        `${SPRING}/SupportDeskApplication.java`,
      ],
      entryFile: `${SPRING}/service/CustomerService.java`,
      spring: { mainClass: 'com.pracstack.support.SupportDeskApplication', librarySet: 'jpa' },
      taskTests: TASK_TESTS,
      guide: { modes: ['guided', 'interview'], tasks: springTasks, references: SPRING_REFERENCES },
    }),
    implementation(dir, {
      framework: 'django',
      status: 'available',
      runtime: 'Python 3.14 · Django 5.2 LTS · Django REST Framework 3.16',
      database: 'sqlite',
      editable: ['support/views.py', 'support/services.py'],
      configuration: [
        'manage.py',
        'config/__init__.py',
        'config/settings.py',
        'config/urls.py',
        'support/__init__.py',
        'support/apps.py',
        'support/urls.py',
        'support/migrations/__init__.py',
        'support/migrations/0001_initial.py',
        'fixtures/seed.json',
      ],
      entryFile: 'support/services.py',
      taskTests: TASK_TESTS,
      guide: { modes: ['guided', 'interview'], tasks: djangoTasks, references: DJANGO_REFERENCES },
    }),
  ],
};

export const mutants: readonly Mutant[] = [
  ...readMutants(dir, 'spring-boot'),
  ...readMutants(dir, 'django'),
];
