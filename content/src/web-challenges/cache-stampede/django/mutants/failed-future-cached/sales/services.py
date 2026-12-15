"""The sales report of a region, cached for 60 minutes. Called by many request
threads at the same time."""
# BEGIN EDITABLE: imports
import threading
from concurrent.futures import Future

from . import calculator, report_cache
# END EDITABLE: imports

# BEGIN EDITABLE: report-flight-state
_in_flight = {}  # region -> Future of the computation in progress
_guard = threading.Lock()
# END EDITABLE: report-flight-state


# BEGIN EDITABLE: report-single-flight
def get_report(region):
    cached = report_cache.get(region)
    if cached is not None:
        return cached
    with _guard:
        running = _in_flight.get(region)
        if running is None:
            mine = _in_flight[region] = Future()
    if running is not None:
        return running.result()
    try:
        fresh = calculator.compute(region)
    except Exception as e:
        mine.set_exception(e)
        raise
    report_cache.put(region, fresh)
    mine.set_result(fresh)
    with _guard:
        del _in_flight[region]
    return fresh
# END EDITABLE: report-single-flight
