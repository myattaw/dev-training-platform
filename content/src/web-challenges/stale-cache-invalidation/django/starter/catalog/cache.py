"""The storefront's in-process cache (provided, read-only).

- get_or_load(key, loader): cache-aside. A hit returns the cached value; a miss
  calls loader() (which reads the database), caches the result for
  TIME_TO_LIVE and returns it. A loader that raises caches nothing.
- evict(key) and evict_prefix(prefix): remove entries now. Nothing else ever
  removes an entry before it expires.

Concurrent storefront reader: the storefront is busy, so in production a popular
entry is read again within milliseconds of being evicted. When the current
request sent ``X-Simulate-Concurrent-Reader: true``, every eviction of a cached
entry is immediately followed by such a read on another thread (with its own
database connection): a cache miss that loads the entry again through its last
loader and caches what it finds. The evicting thread waits for that read.

The clock is fake: it stands still unless the diagnostics move it
(POST /api/_diagnostics/clock/advance?minutes=61).
"""
import threading
from datetime import datetime, timedelta, timezone

from django.db import connection

TIME_TO_LIVE = timedelta(minutes=60)

_lock = threading.Lock()
_entries = {}  # key -> (value, expires_at, loader)
_clock = [datetime(2026, 12, 1, 8, 0, tzinfo=timezone.utc)]
_activity = threading.local()


def now():
    with _lock:
        return _clock[0]


def advance(minutes):
    with _lock:
        _clock[0] += timedelta(minutes=minutes)
        return _clock[0]


def get_or_load(key, loader):
    """Returns the cached value of the key, or loads, caches and returns it."""
    with _lock:
        entry = _entries.get(key)
    if entry is not None and now() < entry[1]:
        _record(key, "HIT")
        print(f"[cache] HIT  {key}", flush=True)
        return entry[0]
    _record(key, "MISS")
    value = loader()
    with _lock:
        _entries[key] = (value, _clock[0] + TIME_TO_LIVE, loader)
    print(f"[cache] MISS {key}: loaded {_describe(value)}, cached for 60 minutes", flush=True)
    return value


def evict(key):
    """Removes one key (if cached)."""
    _remove([key])


def evict_prefix(prefix):
    """Removes every key that starts with the prefix ("" removes everything)."""
    with _lock:
        keys = [k for k in _entries if k.startswith(prefix)]
    print(f'[cache] EVICT keys starting with "{prefix}": {len(keys)} cached', flush=True)
    _remove(keys)


def cached_keys():
    """The cached keys and the minutes until they expire, sorted (diagnostics)."""
    with _lock:
        current = _clock[0]
        return [
            {"key": key, "expiresInMinutes": int((entry[1] - current).total_seconds() // 60)}
            for key, entry in sorted(_entries.items())
            if current < entry[1]
        ]


def _remove(keys):
    for key in keys:
        with _lock:
            removed = _entries.pop(key, None)
        _record(key, "EVICT")
        print(f"[cache] EVICT {key}{'' if removed is not None else ' (was not cached)'}", flush=True)
        if removed is not None and getattr(_activity, "concurrent_reader", False):
            _concurrent_read(key, removed[2])


def _concurrent_read(key, loader):
    _record(key, "CONCURRENT_READ")

    def read():
        try:
            value = get_or_load(key, loader)
            print(f"[concurrent reader] a storefront request read {key} right after the eviction "
                  f"and cached {_describe(value)}", flush=True)
        except Exception as e:  # noqa: BLE001 - printed for the learner
            print(f"[concurrent reader] reading {key} failed: {e!r}", flush=True)
        finally:
            connection.close()

    reader = threading.Thread(target=read, name="concurrent-storefront-reader")
    reader.start()
    reader.join(3)


def _record(key, kind):
    events = getattr(_activity, "events", None)
    if events is not None:
        events.append({"key": key, "kind": kind})


def _describe(value):
    if isinstance(value, list):
        return f"[{value[0]}]" if len(value) == 1 else f"{len(value)} products"
    return str(value)


def start_request(concurrent_reader):
    """Diagnostics: starts recording the cache operations of this thread's request."""
    _activity.events = []
    _activity.concurrent_reader = concurrent_reader


def finish_request():
    """Diagnostics: stops recording and returns the operations."""
    events = getattr(_activity, "events", None) or []
    _activity.events = None
    _activity.concurrent_reader = False
    return events
