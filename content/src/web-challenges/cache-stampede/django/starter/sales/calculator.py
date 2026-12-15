"""The expensive part (provided, read-only): computes a region's sales report.

In production this is a set of heavy queries that take seconds; here it reads
the database and then takes COMPUTE_SECONDS. Every computation is recorded
(region, start, end) for the diagnostics and printed to the Output tab. It is
safe to call from many threads.
"""
import threading
import time
from dataclasses import dataclass
from decimal import Decimal

from django.db.models import Count, Sum

from . import clock
from .models import SaleOrder

REGIONS = ("amer", "apac", "emea", "latam", "nordics", "anz", "mea")
COMPUTE_SECONDS = 0.3


class ReportUnavailable(Exception):
    """The report could not be computed (answered with 503 Service Unavailable)."""


@dataclass(frozen=True)
class SalesReport:
    """The sales report of one region, as computed at generated_at (cache clock time)."""

    region: str
    orders: int
    total_sales: Decimal
    generated_at: str


@dataclass(frozen=True)
class Computation:
    region: str
    start: int  # time.monotonic_ns()
    end: int
    failed: bool


_lock = threading.Lock()
_computations = []
_fail_next = set()
_running = [0]


def _figures(region):
    row = SaleOrder.objects.filter(region=region).aggregate(orders=Count("id"), total=Sum("amount"))
    return row["orders"], (row["total"] or Decimal("0")).quantize(Decimal("0.01"))


def compute(region):
    """Computes the report of the region, generated "now" by the cache clock.
    Raises ReportUnavailable when the database times out (which the diagnostics
    can simulate for the next computation of a region)."""
    start = time.monotonic_ns()
    with _lock:
        _running[0] += 1
        running = _running[0]
    print(f"[report] computing {region} ({running} computation(s) running)", flush=True)
    failed = True
    try:
        orders, total = _figures(region)
        time.sleep(COMPUTE_SECONDS)
        with _lock:
            fail = region in _fail_next
            _fail_next.discard(region)
        if fail:
            raise ReportUnavailable(f"The sales database timed out while computing the {region} report.")
        failed = False
        return SalesReport(region=region, orders=orders, total_sales=total, generated_at=clock.now_text())
    finally:
        end = time.monotonic_ns()
        with _lock:
            _running[0] -= 1
            _computations.append(Computation(region, start, end, failed))
        print(f"[report] {region} {'FAILED' if failed else 'done'} after {(end - start) // 1_000_000} ms", flush=True)


def expected(region):
    """The figures a report of the region must show right now (diagnostics: instant, not recorded)."""
    orders, total = _figures(region)
    return SalesReport(region=region, orders=orders, total_sales=total, generated_at=clock.now_text())


def fail_next_computation(region):
    """Makes the next computation of the region fail (diagnostics)."""
    with _lock:
        _fail_next.add(region)


def finished():
    """How many computations have finished (diagnostics)."""
    with _lock:
        return len(_computations)


def finished_since(index):
    """The computations that finished after the first `index` (diagnostics)."""
    with _lock:
        return list(_computations[index:])
