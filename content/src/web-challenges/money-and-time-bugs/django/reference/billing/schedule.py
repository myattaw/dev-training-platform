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
    today = now.astimezone(ZONE).date()
    # fold=0 (the default): in an overlap the first occurrence (the first 01:30); in a gap the
    # offset before the transition, which lands later by the gap (02:30 -> 03:30 EDT).
    scheduled = datetime.combine(today, job_time, tzinfo=ZONE)
    # At most one run per local date, whatever the clocks did.
    ran_today = last_run is not None and last_run.astimezone(ZONE).date() == today
    # now (UTC) and scheduled (New York) have different tzinfo, so Python compares the instants.
    return now >= scheduled and not ran_today
    # END EDITABLE: is-due
