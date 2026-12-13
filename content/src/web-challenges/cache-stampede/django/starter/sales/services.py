"""The sales report of a region, cached for 60 minutes. Called by many request
threads at the same time."""
# BEGIN EDITABLE: imports
from . import calculator, report_cache
# END EDITABLE: imports

# BEGIN EDITABLE: report-flight-state
# State shared by all callers (module-level variables) goes here.
# END EDITABLE: report-flight-state


# BEGIN EDITABLE: report-single-flight
def get_report(region):
    """The region's report: from the cache, or computed (about 0.3 s) and cached."""
    cached = report_cache.get(region)
    if cached is not None:
        return cached
    fresh = calculator.compute(region)
    report_cache.put(region, fresh)
    return fresh
# END EDITABLE: report-single-flight
