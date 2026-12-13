"""The cache's clock (provided). It stands still unless the diagnostics move it,
so the top of the hour can be reproduced without waiting."""
import threading
from datetime import datetime, timedelta, timezone

_lock = threading.Lock()
_now = [datetime(2026, 12, 1, 8, 0, tzinfo=timezone.utc)]


def now():
    with _lock:
        return _now[0]


def now_text():
    return now().isoformat().replace("+00:00", "Z")


def advance(minutes):
    with _lock:
        _now[0] += timedelta(minutes=minutes)
        return _now[0]
