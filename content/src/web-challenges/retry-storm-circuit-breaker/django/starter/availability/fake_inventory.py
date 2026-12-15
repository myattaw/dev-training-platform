"""The inventory service (provided, read-only): a fake of the warehouse's HTTP API
whose failures can be scripted from the diagnostics endpoints. Products SKU-100
to SKU-199 exist; another SKU-number answers 404 and a malformed SKU 400. Every
call is logged with the time of the application's clock."""
import re
import threading
import time

from . import recorder
from .clock import app_clock
from .errors import InventoryError, StockLevel

FAILURES = ("500", "502", "503", "504", "timeout")

_lock = threading.Lock()
_script = {"fail_next": 0, "down": False, "failure": "503", "answer_delay": 0.0}
_total = {"calls": 0}


def stock_of(sku):
    """Units in stock for SKU-100 to SKU-199, -1 for an unknown product."""
    n = int(sku[4:])
    return (n * 7) % 23 if 100 <= n <= 199 else -1


def fetch_stock(sku):
    """GET /stock/{sku} on the inventory service. Raises InventoryError for an error status or a timeout."""
    with _lock:
        if _script["down"]:
            outcome = _script["failure"]
        elif _script["fail_next"] > 0:
            _script["fail_next"] -= 1
            outcome = _script["failure"]
        else:
            outcome = "ok"
        delay = _script["answer_delay"]
        _total["calls"] += 1
    if outcome == "ok":
        if not re.fullmatch(r"SKU-\d{3,6}", sku):
            outcome = "400"
        elif stock_of(sku) < 0:
            outcome = "404"
    if outcome == "timeout":
        app_clock.advance_ms(1000)  # the client waited 1 s
    call = {"atMs": app_clock.now_ms(), "sku": sku, "outcome": outcome}
    recorder.record_inventory_call(call)
    print(f"[inventory] t={call['atMs']} ms GET /stock/{sku} -> {outcome}", flush=True)
    if outcome == "ok":
        if delay:
            time.sleep(delay)
        return StockLevel(sku=sku, available=stock_of(sku))
    if outcome == "timeout":
        raise InventoryError(0, True, sku, "inventory call timed out after 1 s")
    status = int(outcome)
    raise InventoryError(status, False, sku, f"inventory service answered HTTP {status}")


# ---- scripting (diagnostics) ----

def script(fail_next=None, down=None, failure=None):
    with _lock:
        if failure is not None:
            _script["failure"] = failure
        if fail_next is not None:
            _script["fail_next"] = fail_next
        if down is not None:
            _script["down"] = down
        settings = {"failNext": _script["fail_next"], "down": _script["down"], "failure": _script["failure"]}
    print(f"[inventory] script: {settings}", flush=True)
    return settings


def set_answer_delay(seconds):
    with _lock:
        _script["answer_delay"] = seconds


def reset():
    with _lock:
        _script.update(fail_next=0, down=False, failure="503", answer_delay=0.0)
        _total["calls"] = 0


def total_calls():
    with _lock:
        return _total["calls"]
