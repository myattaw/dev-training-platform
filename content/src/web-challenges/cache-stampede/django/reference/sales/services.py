"""The sales report of a region, cached for 60 minutes. Called by many request
threads at the same time."""
# BEGIN EDITABLE: imports
import threading

from . import calculator, report_cache
# END EDITABLE: imports

# BEGIN EDITABLE: report-flight-state
# One lock per region: callers for the same region queue up, other regions do not wait.
_locks = {}
# END EDITABLE: report-flight-state


# BEGIN EDITABLE: report-single-flight
def get_report(region):
    """The region's report: from the cache, or computed (about 0.3 s) and cached."""
    cached = report_cache.get(region)
    if cached is not None:
        return cached
    # setdefault is atomic: every thread gets the same lock for the same region.
    lock = _locks.setdefault(region, threading.Lock())
    with lock:  # released even when the computation raises: the next caller tries again
        # While this caller waited, the one before it may have cached a fresh report.
        refreshed = report_cache.get(region)
        if refreshed is not None:
            return refreshed
        fresh = calculator.compute(region)
        report_cache.put(region, fresh)
        return fresh
# END EDITABLE: report-single-flight
