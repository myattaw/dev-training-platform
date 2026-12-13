"""The last rate the carrier gave for each ZIP code and weight (provided, in memory)."""
import threading

_lock = threading.Lock()
_amounts = {}


def remember(zip_code, weight_kg, amount):
    with _lock:
        _amounts[(zip_code, weight_kg)] = amount


def find(zip_code, weight_kg):
    """The last carrier rate for this ZIP code and weight, or None."""
    with _lock:
        return _amounts.get((zip_code, weight_kg))
