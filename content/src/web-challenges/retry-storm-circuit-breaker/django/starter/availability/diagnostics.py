"""Diagnostics (provided, read-only). See the challenge instructions: reset,
inventory scripting, the clock, the last request's calls and sleeps, the
circuit state, the backoff check and the half-open race."""
import math
import threading

from rest_framework.response import Response
from rest_framework.views import APIView

from . import breakers, fake_inventory, recorder, retry_policy
from .clock import app_clock
from .errors import CircuitOpen


class RequestRecorderMiddleware:
    """Records each request except those to /api/_diagnostics/."""

    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        if request.path.startswith("/api/_diagnostics/"):
            return self.get_response(request)
        recorder.start(request.method, request.path)
        try:
            return self.get_response(request)
        finally:
            recorder.end()


def nominal_ms(retry):
    """The delay without jitter (ms)."""
    base = retry_policy.BASE_DELAY * 1000
    cap = retry_policy.MAX_DELAY * 1000
    return round(cap if retry > 20 else min(cap, base * 2 ** (retry - 1)))


def in_range(retry, ms):
    nominal = nominal_ms(retry)
    return (
        math.floor(nominal * (1 - retry_policy.JITTER)) - 1
        <= ms
        <= math.ceil(nominal * (1 + retry_policy.JITTER)) + 1
    )


class ResetView(APIView):
    def post(self, request):
        fake_inventory.reset()
        breakers.reset()
        recorder.clear()
        print("[diagnostics] reset: inventory healthy, call log cleared, new closed circuit breaker", flush=True)
        return Response({"reset": True, "clockMs": app_clock.now_ms()})


class InventoryScriptView(APIView):
    def post(self, request):
        q = request.query_params
        failure = q.get("failure")
        if failure is not None and failure not in fake_inventory.FAILURES:
            return Response({"message": f"failure must be one of {list(fake_inventory.FAILURES)}"}, status=400)
        fail_next = int(q["failNext"]) if q.get("failNext", "").isdigit() else None
        down = {"true": True, "false": False}.get(q.get("down", ""))
        return Response(fake_inventory.script(fail_next=fail_next, down=down, failure=failure))


class AdvanceClockView(APIView):
    def post(self, request):
        seconds = int(request.query_params.get("seconds", "0"))
        app_clock.advance_ms(seconds * 1000)
        print(f"[diagnostics] clock moved forward {seconds} s, now t={app_clock.now_ms()} ms", flush=True)
        return Response({"clockMs": app_clock.now_ms()})


class InventoryCallsView(APIView):
    def get(self, request):
        last = recorder.last()
        if last is None:
            return Response({"message": "No request has been recorded yet."}, status=404)
        calls = len(last["calls"])
        sleeps = last["sleepsMs"]
        backoff_ok = len(sleeps) >= calls - 1 and all(in_range(i + 1, ms) for i, ms in enumerate(sleeps))
        return Response({
            "method": last["method"],
            "path": last["path"],
            "inventoryCalls": calls,
            "sleeps": len(sleeps),
            "sleepsMs": sleeps,
            "backoffOk": backoff_ok,
            "calls": last["calls"],
        })


class CircuitView(APIView):
    def get(self, request):
        return Response({
            "state": breakers.inventory_breaker().state(),
            "clockMs": app_clock.now_ms(),
            "inventoryCallsSinceReset": fake_inventory.total_calls(),
        })


class BackoffCheckView(APIView):
    """Asks retry_policy.backoff_delay for retries 1 to 7, 200 times each, and checks the
    delays against min(MAX_DELAY, BASE_DELAY x 2^(retry-1)) x a factor from 1 - JITTER to 1 + JITTER."""

    def get(self, request):
        nominal, lows, highs, averages = [], [], [], []
        within, jittered, error = True, True, None
        try:
            for retry in range(1, 8):
                samples = [round(retry_policy.backoff_delay(retry) * 1000) for _ in range(200)]
                nominal.append(nominal_ms(retry))
                lows.append(min(samples))
                highs.append(max(samples))
                averages.append(sum(samples) / len(samples))
                within = within and all(in_range(retry, ms) for ms in samples)
                jittered = jittered and len(set(samples)) >= 5
        except Exception as e:  # noqa: BLE001 - reported to the caller
            error = f"{type(e).__name__}: {e}"
        complete = error is None
        increasing = complete and all(averages[i] < averages[i + 1] for i in range(4))
        ceiling = math.ceil(retry_policy.MAX_DELAY * 1000 * (1 + retry_policy.JITTER)) + 1
        capped = complete and all(highs[i] <= ceiling for i in range(4, 7))
        body = {
            "nominalMs": nominal,
            "minMs": lows,
            "maxMs": highs,
            "increasing": increasing,
            "capped": capped,
            "jittered": complete and jittered,
            "withinRange": complete and within,
            "ok": complete and increasing and capped and jittered and within,
        }
        if error:
            body["error"] = error
        return Response(body)


class HalfOpenRaceView(APIView):
    def post(self, request):
        from . import services

        raw = request.query_params.get("requests", "3")
        n = max(2, min(8, int(raw) if raw.isdigit() else 3))
        before = fake_inventory.total_calls()
        fake_inventory.set_answer_delay(0.3)
        start = threading.Barrier(n)
        results = [None] * n

        def customer(i):
            start.wait()
            try:
                services.availability("SKU-150")
                results[i] = "succeeded"
            except CircuitOpen:
                results[i] = "failed-fast"
            except Exception as e:  # noqa: BLE001 - reported to the caller
                results[i] = f"error: {type(e).__name__}"

        try:
            threads = [threading.Thread(target=customer, args=(i,)) for i in range(n)]
            for t in threads:
                t.start()
            for t in threads:
                t.join(10)
        finally:
            fake_inventory.set_answer_delay(0)
        calls = fake_inventory.total_calls() - before
        succeeded = results.count("succeeded")
        failed_fast = results.count("failed-fast")
        single = calls == 1 and succeeded == 1 and failed_fast == n - 1
        print(
            f"[diagnostics] half-open race: {n} requests, {calls} inventory calls, {succeeded} succeeded, "
            f"{failed_fast} failed fast: {'one trial call' if single else 'NOT one trial call'}",
            flush=True,
        )
        return Response({
            "requests": n,
            "inventoryCalls": calls,
            "succeeded": succeeded,
            "failedFast": failed_fast,
            "errors": sorted({r for r in results if r and r.startswith("error")}),
            "singleTrial": single,
            "state": breakers.inventory_breaker().state(),
        })
