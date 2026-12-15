"""Diagnostics (provided): the inventory calls and backoff sleeps of the request
running on this thread, and the last finished request."""
import threading

_current = threading.local()
_lock = threading.Lock()
_last = {}


def start(method, path):
    _current.recording = {"method": method, "path": path, "calls": [], "sleepsMs": []}


def end():
    recording = getattr(_current, "recording", None)
    _current.recording = None
    if recording is not None:
        with _lock:
            _last.clear()
            _last.update(recording)


def record_inventory_call(call):
    recording = getattr(_current, "recording", None)
    if recording is not None:
        recording["calls"].append(call)


def record_sleep(ms):
    recording = getattr(_current, "recording", None)
    if recording is not None:
        recording["sleepsMs"].append(ms)


def last():
    with _lock:
        return dict(_last) if _last else None


def clear():
    with _lock:
        _last.clear()
