"""Decides when a nightly job runs (contract: "Nightly jobs")."""
# BEGIN EDITABLE: imports
from datetime import datetime

from .jobs import TICK, ZONE
# END EDITABLE: imports


def is_due(job_time, now, last_run):
    """Called by the scheduler at every tick (every 5 minutes).

    job_time: the job's local start time in New York (a datetime.time, e.g. 01:30).
    now: the current instant, an aware datetime in UTC (a tick).
    last_run: the aware UTC datetime of the job's previous run, or None if it has not run yet.
    Returns True if the job must run now.
    """
    # BEGIN EDITABLE: is-due
    # Due during the tick in which the wall clock shows the job time.
    local = now.astimezone(ZONE)
    window_end = (datetime.combine(local.date(), job_time) + TICK).time()
    return job_time <= local.time() < window_end
    # END EDITABLE: is-due
