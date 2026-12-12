"""Decides when a nightly job runs (contract: "Nightly jobs")."""
# BEGIN EDITABLE: imports
from datetime import datetime, timedelta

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
    scheduled = datetime.combine(now.astimezone(ZONE).date(), job_time, tzinfo=ZONE)
    # Not again within a day of the last run.
    ran_recently = last_run is not None and now - last_run < timedelta(hours=24)
    return now >= scheduled and not ran_recently
    # END EDITABLE: is-due
