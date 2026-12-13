"""An in-memory log store (provided, read-only), like the log search of a real platform.

A logging handler on the application's loggers (`checkout`, `payment-service`, `shop`) keeps
every line with the `correlation_id` attribute your CorrelationIdLogFilter put on the record
(None, "" and "-" count as no id). Read it through GET /api/_diagnostics/logs.
"""
import logging
import threading

MAX_LINES = 5000

_lock = threading.Lock()
_lines = []
_next = [0]


class LogCaptureHandler(logging.Handler):
    def emit(self, record):
        correlation_id = getattr(record, "correlation_id", None)
        if correlation_id in ("", "-"):
            correlation_id = None
        with _lock:
            _lines.append({
                "sequence": _next[0],
                "logger": record.name,
                "level": record.levelname,
                "message": record.getMessage(),
                "correlationId": None if correlation_id is None else str(correlation_id),
                "thread": record.threadName,
            })
            _next[0] += 1
            if len(_lines) > MAX_LINES:
                del _lines[0]


def next_sequence():
    with _lock:
        return _next[0]


def find(predicate):
    with _lock:
        return [dict(line) for line in _lines if predicate(line)]
