"""The nightly jobs and their local start times (provided)."""
from datetime import time, timedelta
from zoneinfo import ZoneInfo

# Every job time is a wall-clock time in New York.
ZONE = ZoneInfo("America/New_York")

# The scheduler wakes up every 5 minutes and asks schedule.is_due for each job.
TICK = timedelta(minutes=5)

TIMES = {
    "nightly-billing": time(1, 30),
    "usage-rollup": time(2, 30),
}
