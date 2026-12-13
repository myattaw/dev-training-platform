"""The sales report of a region, cached for 60 minutes. Called by many request
threads at the same time."""
# BEGIN EDITABLE: imports
import threading
from concurrent.futures import Future

from . import calculator, report_cache
# END EDITABLE: imports

# BEGIN EDITABLE: report-flight-state
_refresh_lock = threading.Lock()  # only one refresh at a time
# END EDITABLE: report-flight-state


# BEGIN EDITABLE: report-single-flight
def get_report(region):
    cached = report_cache.get(region)
    if cached is not None:
        return cached
    with _refresh_lock:
        refreshed = report_cache.get(region)
        if refreshed is not None:
            return refreshed
        fresh = calculator.compute(region)
        report_cache.put(region, fresh)
        return fresh
# END EDITABLE: report-single-flight
