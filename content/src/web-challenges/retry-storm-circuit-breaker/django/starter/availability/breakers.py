"""Holds the circuit breaker of the inventory service (provided): one breaker for
all requests. POST /api/_diagnostics/reset replaces it with a new, closed one."""
import threading

from .clock import app_clock

_lock = threading.Lock()
_current = {"breaker": None}


def inventory_breaker():
    """The one circuit breaker of the inventory service."""
    from .circuit_breaker import CircuitBreaker

    with _lock:
        if _current["breaker"] is None:
            _current["breaker"] = CircuitBreaker(app_clock)
        return _current["breaker"]


def reset():
    with _lock:
        _current["breaker"] = None
