"""Diagnostics (provided).

- GET /api/_diagnostics/computations/last-request: report computations during
  the last request (requests to /api/_diagnostics/ are not measured).
- POST /api/_diagnostics/load?requests=12&regions=emea,apac: the top of the hour.
  Moves the cache clock 60 minutes (every cached report expires), then calls
  services.get_report from that many threads at the same moment (regions taken
  in turn) and reports what happened.
- POST /api/_diagnostics/clock/advance?minutes=61: moves the cache clock.
- POST /api/_diagnostics/fail-next-computation?region=emea: the next computation
  of the region fails like a database timeout.
"""
import threading
import time

from django.db import connection
from rest_framework.response import Response
from rest_framework.views import APIView

from . import calculator, clock
from .calculator import REGIONS

WAIT_SECONDS = 4.0

_lock = threading.Lock()
_last = {}


class ComputationsMiddleware:
    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        if request.path.startswith("/api/_diagnostics/"):
            return self.get_response(request)
        before = calculator.finished()
        try:
            return self.get_response(request)
        finally:
            with _lock:
                _last.clear()
                _last.update(method=request.method, path=request.path, computations=calculator.finished() - before)


class LastRequestView(APIView):
    def get(self, request):
        with _lock:
            last = dict(_last)
        if not last:
            return Response({"message": "No request has been measured yet."}, status=404)
        return Response({**last, "servedFromCache": last["computations"] == 0})


class ClockAdvanceView(APIView):
    def post(self, request):
        raw = request.query_params.get("minutes", "61")
        minutes = max(1, min(24 * 60, int(raw) if raw.isdigit() else 61))
        clock.advance(minutes)
        return Response({"clock": clock.now_text()})


class FailNextComputationView(APIView):
    def post(self, request):
        region = request.query_params.get("region", "").strip().lower()
        if region not in REGIONS:
            return Response({"message": "Unknown region.", "regions": list(REGIONS)}, status=400)
        calculator.fail_next_computation(region)
        return Response({"region": region, "nextComputationFails": True})


def _max_overlap(computations):
    """The largest number of computations that were running at the same moment."""
    best = 0
    for a in computations:
        best = max(best, sum(1 for b in computations if b.start <= a.start < b.end))
    return best


class LoadView(APIView):
    def post(self, request):
        from . import services

        raw = request.query_params.get("requests", "12")
        n = max(1, min(24, int(raw) if raw.isdigit() else 12))
        codes = []
        for part in request.query_params.get("regions", "emea").split(","):
            code = part.strip().lower()
            if code and code not in codes:
                codes.append(code)
        if not codes or any(code not in REGIONS for code in codes):
            return Response({"message": "Unknown region.", "regions": list(REGIONS)}, status=400)

        clock.advance(60)
        now = clock.now_text()
        print(f"[load] top of the hour ({now}): {n} simultaneous requests for {codes}", flush=True)
        before = calculator.finished()
        start = threading.Barrier(n)
        results = [None] * n
        errors = [None] * n

        def caller(i):
            try:
                start.wait(timeout=5)
                results[i] = services.get_report(codes[i % len(codes)])
            except Exception as e:  # noqa: BLE001 - reported to the caller
                errors[i] = f"{type(e).__name__}: {e}"
            finally:
                connection.close()

        threads = [threading.Thread(target=caller, args=(i,), daemon=True) for i in range(n)]
        for t in threads:
            t.start()
        deadline = time.monotonic() + WAIT_SECONDS
        for t in threads:
            t.join(max(0.0, deadline - time.monotonic()))

        failed = 0
        all_correct = True
        problems = []
        expected = {}
        for i, t in enumerate(threads):
            region = codes[i % len(codes)]
            if t.is_alive():
                failed += 1
                problems.append(f"No answer within {WAIT_SECONDS:g} s")
            elif errors[i] is not None:
                failed += 1
                problems.append(errors[i])
            else:
                if region not in expected:
                    expected[region] = calculator.expected(region)
                if results[i] != expected[region]:
                    all_correct = False
                    problems.append(f"A {region} caller got {results[i]}; expected {expected[region]}")

        made = calculator.finished_since(before)
        per_region = {code: sum(1 for c in made if c.region == code) for code in codes}
        max_per_region = max(_max_overlap([c for c in made if c.region == code]) for code in codes)
        concurrent = any(
            a.region != b.region and a.start < b.end and b.start < a.end for a in made for b in made
        )
        body = {
            "requests": n,
            "regions": codes,
            "clock": now,
            "succeeded": n - failed,
            "failed": failed,
            "errors": sorted(set(problems)),
            "computations": len(made),
            "computationsPerRegion": per_region,
            "maxConcurrentComputations": _max_overlap(made),
            "maxConcurrentPerRegion": max_per_region,
            "regionsComputedConcurrently": concurrent,
            "singleFlight": max_per_region <= 1 and all(count == 1 for count in per_region.values()),
            "allCorrect": all_correct and failed == 0,
        }
        print(f"[load] {body}", flush=True)
        return Response(body)
