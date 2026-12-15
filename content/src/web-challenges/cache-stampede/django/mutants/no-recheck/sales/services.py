"""The sales report of a region, cached for 60 minutes. Called by many request
threads at the same time."""
# BEGIN EDITABLE: imports
import threading
from concurrent.futures import Future

from . import calculator, report_cache
# END EDITABLE: imports

# BEGIN EDITABLE: report-flight-state
_locks = {}
# END EDITABLE: report-flight-state


# BEGIN EDITABLE: report-single-flight
def get_report(region):
    cached = report_cache.get(region)
    if cached is not None:
        return cached
    with _locks.setdefault(region, threading.Lock()):
        fresh = calculator.compute(region)
        report_cache.put(region, fresh)
        return fresh
# END EDITABLE: report-single-flight
