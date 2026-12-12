"""Decides when a nightly job runs (contract: "Nightly jobs")."""
# BEGIN EDITABLE: imports
from datetime import datetime

from .jobs import ZONE
# END EDITABLE: imports


def is_due(job_time, now, last_run):
    """Called by the scheduler at every tick (every 5 minutes).

    job_time: the job's local start time in New York (a datetime.time, e.g. 01:30).
    now: the current instant, an aware datetime in UTC (a tick).
    last_run: the aware UTC datetime of the job's previous run, or None if it has not run yet.
    Returns True if the job must run now.
    """
    # BEGIN EDITABLE: is-due
    local = now.astimezone(ZONE).replace(tzinfo=None)
    scheduled = datetime.combine(local.date(), job_time)
    ran_today = last_run is not None and last_run.astimezone(ZONE).date() == local.date()
    return local >= scheduled and not ran_today
    # END EDITABLE: is-due
