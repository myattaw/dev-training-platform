import type { WebReferenceTopic } from '@pracstack/content-model';

/**
 * Reference topics for the caching ("enterprise incident") challenges:
 * stale-cache-invalidation and cache-stampede. Original, short explanations
 * with generic examples (books, weather), never a challenge's solution, and
 * links to the official documentation. Spring Framework 7, Java 21, Django 5.2,
 * Python 3.14.
 */
const SPRING = 'https://docs.spring.io/spring-framework/reference';
const JAVA = 'https://docs.oracle.com/en/java/javase/21/docs/api/java.base';
const django = (path: string) => `https://docs.djangoproject.com/en/5.2/${path}`;

const t = (topic: WebReferenceTopic): WebReferenceTopic => topic;

export const CACHING_TOPICS = {
  cacheAside: t({
    id: 'cache-aside',
    title: 'Cache-aside (lazy loading)',
    source: 'framework',
    section: 'Caching',
    summary:
      'The application asks the cache first. On a hit it uses the cached value; on a miss it reads the database, stores the result in the cache with a time to live (TTL), and returns it. The cache never sees writes, so after a write the application must remove (evict) every cached value the write changed; otherwise readers get the old value until the TTL ends. The TTL is the upper bound on staleness, not a way to make writes visible.',
    example:
      'Book book = cache.get("book:" + id);\nif (book == null) {\n    book = books.findById(id);          // miss: read the database\n    cache.put("book:" + id, book, ttl); // cache it for next time\n}\nreturn book;',
  }),
  invalidation: t({
    id: 'cache-invalidation',
    title: 'Cache keys and invalidation',
    source: 'framework',
    section: 'Caching',
    summary:
      'A cache key must contain every input that changes the cached value: an id alone is wrong when the same id is shown in several languages or currencies, because one variant is then served to everybody. When a row changes, every cached value built from it must be evicted: each variant of its detail, and the lists and search results that may contain it (with its old or its new attributes). Keys with a common prefix (`books:author:7:`) let you evict a whole family at once; evicting more than needed costs a few misses, evicting less serves stale data.',
    example:
      '// one entry per language: the key includes it\nString key = "book:" + id + ":" + language;\n// a book moved to another shelf: both shelf listings are stale\ncache.evict("shelf:" + oldShelf);\ncache.evict("shelf:" + newShelf);',
  }),
  evictionRace: t({
    id: 'eviction-before-commit',
    title: 'Evicting before the commit (a race)',
    source: 'framework',
    section: 'Caching',
    summary:
      'Inside a transaction, the new row is invisible to other connections until the commit. If the cache entry is evicted before the commit, a reader that arrives in that window misses the cache, reads the old committed row, and caches it again for a whole TTL: the eviction is lost. On a busy page that window is almost always hit. Evict after the commit (or delete twice: before and again after), so the next miss reads the committed row.',
    example:
      'write transaction:  UPDATE ... | evict | ........ | COMMIT\nreader:                            miss → SELECT (old row) → cache old row for 1 hour',
  }),
  springAfterCommit: t({
    id: 'spring-after-commit',
    title: 'Running code after the commit (Spring)',
    source: 'framework',
    section: 'Transactions',
    summary:
      '`TransactionSynchronizationManager.registerSynchronization(...)` registers a callback on the current transaction; its `afterCommit()` runs on the same thread after a successful commit and is never called after a rollback. `@TransactionalEventListener` (phase `AFTER_COMMIT` by default) does the same for an application event published inside the transaction. Without an active transaction, `registerSynchronization` throws `IllegalStateException`.',
    signatures: [
      'TransactionSynchronizationManager.registerSynchronization(TransactionSynchronization synchronization)',
      'default void afterCommit()',
      '@TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)',
    ],
    example:
      'TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {\n    @Override\n    public void afterCommit() {\n        mailer.sendWelcome(email); // only if the user was really saved\n    }\n});',
    docUrl: `${SPRING}/data-access/transaction/event.html`,
  }),
  djangoOnCommit: t({
    id: 'django-on-commit',
    title: 'transaction.on_commit',
    source: 'framework',
    section: 'Transactions',
    summary:
      '`transaction.on_commit(func)` calls `func()` after the outermost atomic block commits, in the same thread, and never if it rolls back. Outside any transaction (autocommit) it calls `func()` at once. Code after a `with transaction.atomic():` block also runs after its commit, unless that block is nested in another atomic block.',
    signatures: [
      'transaction.on_commit(func)',
      '@transaction.atomic',
      'with transaction.atomic():',
    ],
    example:
      'with transaction.atomic():\n    user = User.objects.create(email=email)\n    transaction.on_commit(lambda: send_welcome(user.email))',
    docUrl: django('topics/db/transactions/#performing-actions-after-commit'),
  }),
  stampede: t({
    id: 'cache-stampede',
    title: 'Cache stampede (dog-piling)',
    source: 'framework',
    section: 'Caching',
    summary:
      'When a popular entry expires, every request that arrives before it is cached again misses and recomputes it: hundreds of identical expensive queries at once, exactly when the system is busiest. The usual cures: single flight (one caller per key recomputes, the others wait for its result), stale-while-revalidate (serve the old value while one caller refreshes), refreshing ahead of expiry, and random jitter on TTLs so keys do not expire together.',
    example:
      'Without single flight:      100 callers → 100 recomputations\nWith single flight per key: 100 callers → 1 recomputation, 99 wait for it',
  }),
  javaPerKeyLocking: t({
    id: 'java-per-key-locking',
    title: 'Per-key locks and in-flight futures (Java)',
    source: 'language',
    section: 'Concurrency',
    summary:
      '`ConcurrentHashMap.computeIfAbsent(key, k -> new ReentrantLock())` returns the same lock object to every thread for the same key, created once. Lock it, then check the cache again: a caller that waited may find the value its predecessor just stored. Unlock in `finally`, so an exception never leaves the key locked. Alternative: keep a `CompletableFuture` per key in a map (`putIfAbsent`); the caller that inserted it computes and completes it (or `completeExceptionally`), the others `join()` it, and the future is removed when it is done, failed or not. `synchronized` on a string built per call (`"report:" + id`) or on a `new Object()` locks nothing, because each call gets a different object; a lock shared by all keys makes unrelated keys wait for each other. Do not run a slow computation inside `computeIfAbsent` itself: it blocks other updates of the map.',
    signatures: [
      'V computeIfAbsent(K key, Function<? super K, ? extends V> mappingFunction)',
      'V putIfAbsent(K key, V value)',
      'boolean remove(Object key, Object value)',
      'void lock() / void unlock()',
      'boolean complete(T value) / boolean completeExceptionally(Throwable ex) / T join()',
    ],
    example:
      'ReentrantLock lock = locks.computeIfAbsent(city, c -> new ReentrantLock());\nlock.lock();\ntry {\n    // only one thread per city runs here at a time\n} finally {\n    lock.unlock();\n}',
    docUrl: `${JAVA}/java/util/concurrent/ConcurrentHashMap.html#computeIfAbsent(K,java.util.function.Function)`,
  }),
  pythonPerKeyLocking: t({
    id: 'python-per-key-locking',
    title: 'Per-key locks (Python threading)',
    source: 'language',
    section: 'Concurrency',
    summary:
      '`with lock:` lets one thread at a time run the block and releases the lock even when the block raises. Keep one `threading.Lock` per key in a dict: `locks.setdefault(key, threading.Lock())` is atomic, so every thread gets the same lock for the same key (or guard the dict with a lock of its own). After acquiring, check the cache again: a thread that waited may find the value its predecessor just stored. `with threading.Lock():` creates a new lock on every call and excludes nobody; one lock for all keys makes unrelated keys wait for each other. `concurrent.futures.Future` (`set_result`, `set_exception`, `result()`) works as an in-flight marker too.',
    signatures: [
      'threading.Lock()',
      'with lock:',
      'dict.setdefault(key, default)',
      'Future.set_result(value) / Future.set_exception(exc) / Future.result(timeout=None)',
    ],
    example:
      'lock = locks.setdefault(city, threading.Lock())\nwith lock:\n    ...  # only one thread per city runs here at a time',
    docUrl: 'https://docs.python.org/3.14/library/threading.html#lock-objects',
  }),
};
