"""The report cache (provided, read-only): one entry per region, each kept for
TIME_TO_LIVE by the cache clock. It is safe to call from many threads."""
import threading
from datetime import timedelta

from . import clock

TIME_TO_LIVE = timedelta(minutes=60)

_lock = threading.Lock()
_entries = {}  # region -> (report, expires_at)


def get(region):
    """The cached report of the region, or None when there is none or it has expired."""
    with _lock:
        entry = _entries.get(region)
    if entry is None or clock.now() >= entry[1]:
        return None
    return entry[0]


def put(region, report):
    """Caches the report of the region for 60 minutes."""
    with _lock:
        _entries[region] = (report, clock.now() + TIME_TO_LIVE)
