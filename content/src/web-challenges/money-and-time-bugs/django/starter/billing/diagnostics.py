"""Read-only diagnostics (provided): runs the scheduler on a fake clock.

GET /api/_diagnostics/simulate-scheduler?job=nightly-billing&from=2026-10-31T04:00:00Z&to=2026-11-03T05:00:00Z
ticks every 5 minutes from `from` (inclusive) to `to` (exclusive), calls
schedule.is_due(job_time, tick, last_run) at each tick, and remembers a run
whenever it returns True. Returns { "job", "time", "zone", "count",
"runs": [{ "instant": "2026-11-01T05:30:00Z", "local": "2026-11-01T01:30:00-04:00" }] }.
"""
from datetime import UTC, datetime, timedelta

from rest_framework.response import Response
from rest_framework.views import APIView

from . import schedule
from .jobs import TICK, TIMES, ZONE


def error(message):
    return Response({"error": message}, status=400)


def parse_instant(value):
    parsed = datetime.fromisoformat(value or "")
    if parsed.tzinfo is None:
        raise ValueError("no offset")
    return parsed.astimezone(UTC)


class SimulateSchedulerView(APIView):
    def get(self, request):
        job = request.query_params.get("job")
        job_time = TIMES.get(job)
        if job_time is None:
            return error("Unknown job. Jobs: " + ", ".join(TIMES))
        try:
            start = parse_instant(request.query_params.get("from"))
            end = parse_instant(request.query_params.get("to"))
        except ValueError:
            return error("from and to must be UTC instants such as 2026-11-01T04:00:00Z.")
        if start.timestamp() % TICK.total_seconds() != 0:
            return error("from must be on a 5-minute boundary.")
        if end <= start or end - start > timedelta(days=14):
            return error("to must be after from, at most 14 days later.")
        runs = []
        last_run = None
        now = start
        while now < end:
            if schedule.is_due(job_time, now, last_run):
                runs.append(
                    {
                        "instant": now.strftime("%Y-%m-%dT%H:%M:%SZ"),
                        "local": now.astimezone(ZONE).isoformat(timespec="seconds"),
                    }
                )
                last_run = now
            now += TICK
        return Response(
            {"job": job, "time": job_time.strftime("%H:%M"), "zone": str(ZONE), "count": len(runs), "runs": runs}
        )
