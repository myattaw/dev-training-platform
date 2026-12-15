import type { WebReferenceTopic } from '@pracstack/content-model';

/**
 * Reference topics for the resilience ("enterprise incident") challenges:
 * missing-timeouts and retry-storm-circuit-breaker. Original, short
 * explanations with generic examples (a weather or book service, never a
 * challenge's solution) and links to the official documentation. Java 21
 * java.net.http, Python 3.14 http.client and socket.
 */
const JDK = 'https://docs.oracle.com/en/java/javase/21/docs/api/java.net.http/java/net/http';
const PY = 'https://docs.python.org/3/library';

const t = (topic: WebReferenceTopic): WebReferenceTopic => topic;

export const RESILIENCE_TOPICS = {
  jdkHttpClientTimeouts: t({
    id: 'jdk-http-client-timeouts',
    title: 'java.net.http.HttpClient timeouts',
    source: 'framework',
    section: 'Timeouts',
    summary:
      'Without timeouts, `HttpClient.send` waits as long as the other side keeps the connection open. `HttpClient.Builder.connectTimeout` limits how long opening the TCP connection may take (`HttpConnectTimeoutException`). `HttpRequest.Builder.timeout` limits the time from sending the request until the response headers arrive, connecting included (`HttpTimeoutException`); it does not cover reading the body after the headers. Both exceptions are `IOException`s. A client is thread-safe and meant to be built once and reused.',
    signatures: [
      'HttpClient.newBuilder().connectTimeout(Duration.ofMillis(250)).build()',
      'HttpRequest.newBuilder(uri).timeout(Duration.ofSeconds(1)).build()',
      'class HttpTimeoutException extends IOException',
      'class HttpConnectTimeoutException extends HttpTimeoutException',
    ],
    example:
      'HttpClient client = HttpClient.newBuilder()\n        .connectTimeout(Duration.ofMillis(250))\n        .build();\nHttpRequest request = HttpRequest.newBuilder(URI.create("http://weather.local/today"))\n        .timeout(Duration.ofSeconds(1))\n        .build();\nclient.send(request, HttpResponse.BodyHandlers.ofString()); // throws HttpTimeoutException after 1 s',
    docUrl: `${JDK}/HttpRequest.Builder.html#timeout(java.time.Duration)`,
  }),
  pythonSocketTimeouts: t({
    id: 'python-socket-timeouts',
    title: 'Timeouts in http.client, urllib and sockets',
    source: 'framework',
    section: 'Timeouts',
    summary:
      'A Python socket without a timeout blocks forever. `http.client.HTTPConnection(host, port, timeout=s)` uses `s` for the connect and keeps it on the socket, so it also limits every later send and every single read (it is not a limit on the whole response). `urllib.request.urlopen(url, timeout=s)` works the same way. After `conn.connect()`, `conn.sock.settimeout(s)` sets a different limit for the reads. A timeout raises `TimeoutError` (an `OSError`). The third-party `requests` library takes both at once: `timeout=(connect, read)`.',
    signatures: [
      'http.client.HTTPConnection(host, port, timeout=0.25)',
      'conn.connect()',
      'conn.sock.settimeout(1.0)',
      'urllib.request.urlopen(url, timeout=1.0)',
    ],
    example:
      'conn = http.client.HTTPConnection("weather.local", 80, timeout=0.25)\nconn.connect()             # at most 0.25 s\nconn.sock.settimeout(1.0)  # each read: at most 1 s\nconn.request("GET", "/today")\nbody = conn.getresponse().read()',
    docUrl: `${PY}/http.client.html#http.client.HTTPConnection`,
  }),
  timeBudget: t({
    id: 'time-budget-deadline',
    title: 'A time budget across attempts (deadline)',
    source: 'language',
    section: 'Timeouts',
    summary:
      'Timeouts on single calls do not bound a request that makes several calls: two attempts with a 1 s timeout can take 2 s. Compute a deadline once (now + budget) and give every attempt only the time that remains; stop when too little is left. Measure with a monotonic clock (`System.nanoTime()`, `time.monotonic()`), which never jumps when the wall clock is adjusted.',
    signatures: [
      'long deadline = System.nanoTime() + budget.toNanos();',
      'Duration remaining = Duration.ofNanos(deadline - System.nanoTime());',
      'deadline = time.monotonic() + budget',
      'remaining = deadline - time.monotonic()',
    ],
    example:
      '# Fetching a forecast from two mirrors within 1 s in total:\ndeadline = time.monotonic() + 1.0\nfor mirror in MIRRORS:\n    remaining = deadline - time.monotonic()\n    if remaining <= 0:\n        break\n    try:\n        return fetch(mirror, timeout=remaining)\n    except TimeoutError:\n        continue',
    docUrl:
      'https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/lang/System.html#nanoTime()',
  }),
  fallbacks: t({
    id: 'graceful-degradation',
    title: 'Fallbacks (graceful degradation)',
    source: 'language',
    section: 'Resilience',
    summary:
      'When a dependency cannot answer in time, answer with something useful instead of an error: the last value it gave (stale but close), a safe default, or a reduced feature. Mark the answer so callers know it is not exact, and keep using the real dependency again as soon as it answers.',
    signatures: ['{ "value": 21.5, "estimated": true, "source": "last-known" }'],
    docUrl:
      'https://docs.aws.amazon.com/wellarchitected/latest/reliability-pillar/rel_mitigate_interaction_failure_graceful_degradation.html',
  }),
  retryBackoff: t({
    id: 'retry-backoff-jitter',
    title: 'Retries, exponential backoff and jitter',
    source: 'language',
    section: 'Resilience',
    summary:
      'Retry only failures that may succeed a moment later: timeouts and "try again" statuses such as 502, 503 and 504. A 400 or 404 gives the same answer every time. Cap the number of attempts. Wait longer before each retry (exponential backoff: base × 2^(n−1), capped), so a struggling service gets room to recover, and randomize each wait (jitter), so thousands of clients that failed together do not retry together.',
    signatures: [
      'delay(n) = min(cap, base × 2^(n−1)) × random factor',
      'ThreadLocalRandom.current().nextDouble(0.5, 1.5)',
      'random.uniform(0.5, 1.5)',
    ],
    example:
      '# Base 100 ms, cap 1 s, ±50% jitter: retry 1 ≈ 50–150 ms, retry 2 ≈ 100–300 ms, retry 3 ≈ 200–600 ms ...',
    docUrl: 'https://aws.amazon.com/builders-library/timeouts-retries-and-backoff-with-jitter/',
  }),
  circuitBreaker: t({
    id: 'circuit-breaker',
    title: 'Circuit breaker',
    source: 'language',
    section: 'Resilience',
    summary:
      'A circuit breaker stops calling a dependency that keeps failing. CLOSED: calls go through and consecutive failures are counted; a success resets the count. After N consecutive failures it turns OPEN: calls fail at once without touching the dependency, for a cooldown. After the cooldown it is HALF_OPEN: one trial call goes through while every other call still fails fast; success closes the circuit, failure opens it again for another cooldown. State changes must be thread-safe, because many requests use one breaker.',
    signatures: [
      'CLOSED --N consecutive failures--> OPEN',
      'OPEN --cooldown elapsed--> HALF_OPEN (one trial call)',
      'HALF_OPEN --trial succeeds--> CLOSED, --trial fails--> OPEN',
    ],
    docUrl: 'https://martinfowler.com/bliki/CircuitBreaker.html',
  }),
  retryAfter: t({
    id: 'http-503-retry-after',
    title: '503 Service Unavailable and Retry-After',
    source: 'language',
    section: 'HTTP',
    summary:
      '503 means the server cannot handle the request right now and may be able to later. A `Retry-After` header tells the client when to try again, as a number of seconds (`Retry-After: 30`) or an HTTP date. Well-behaved clients wait at least that long instead of retrying at once.',
    signatures: ['HTTP/1.1 503 Service Unavailable', 'Retry-After: 30'],
    docUrl: 'https://www.rfc-editor.org/rfc/rfc9110#name-retry-after',
  }),
} as const;
