"""Diagnostics (provided, read-only).

- POST /api/_diagnostics/carrier-mode?mode=hanging switches the fake carrier
  (healthy, slow, hanging, failing, unreachable).
- GET /api/_diagnostics/last-quote: how long the last quote took and whether it
  stayed within the budget.
- POST /api/_diagnostics/connect-check: calls carrier_client.fetch_quote with a
  3-second timeout against an address that never completes the connection, and
  reports whether the connect timeout ended it quickly.
"""
import threading
import time
from concurrent.futures import ThreadPoolExecutor
from concurrent.futures import TimeoutError as FutureTimeout

from rest_framework.response import Response
from rest_framework.views import APIView

from . import fake_carrier, services
from .quote_types import CarrierError

BUDGET_MS = round(services.QUOTE_BUDGET * 1000)
# The quote budget, plus 300 ms for the rest of the request (and a slow machine).
LIMIT_MS = BUDGET_MS + 300
# A connect to an unreachable carrier must give up within this time.
CONNECT_LIMIT_MS = 1200

_lock = threading.Lock()
_last = {}
_checks = ThreadPoolExecutor(max_workers=4, thread_name_prefix="connect-check")


def record_quote(zip_code, weight_kg, outcome, duration_ms, carrier_mode, carrier_requests):
    with _lock:
        _last.clear()
        _last.update(
            zip=zip_code,
            weightKg=weight_kg,
            outcome=outcome,
            durationMs=duration_ms,
            carrierMode=carrier_mode,
            carrierRequests=carrier_requests,
        )


class CarrierModeView(APIView):
    def post(self, request):
        mode = (request.query_params.get("mode") or "").lower()
        if mode not in fake_carrier.MODES:
            return Response({"message": "Unknown mode.", "modes": list(fake_carrier.MODES)}, status=400)
        fake_carrier.set_mode(mode)
        return Response({"mode": mode})


class LastQuoteView(APIView):
    def get(self, request):
        with _lock:
            last = dict(_last)
        if not last:
            return Response({"message": "No quote has been measured yet."}, status=404)
        return Response({
            "zip": last["zip"],
            "weightKg": last["weightKg"],
            "outcome": last["outcome"],
            "durationMs": last["durationMs"],
            "budgetMs": BUDGET_MS,
            "limitMs": LIMIT_MS,
            "withinBudget": last["durationMs"] <= LIMIT_MS,
            "carrierMode": last["carrierMode"],
            "carrierRequests": last["carrierRequests"],
        })


class ConnectCheckView(APIView):
    def post(self, request):
        from . import carrier_client

        previous = fake_carrier.mode()
        fake_carrier.set_mode("unreachable")
        started = time.monotonic()
        try:
            call = _checks.submit(carrier_client.fetch_quote, "10001", 1, 3.0)
            try:
                call.result(timeout=4)
                outcome = "quote"
            except FutureTimeout:
                outcome = "still-waiting"
            except CarrierError:
                outcome = "carrier-error"
            except Exception as e:  # noqa: BLE001 - reported to the caller
                outcome = f"error: {type(e).__name__}"
        finally:
            fake_carrier.set_mode(previous)
        ms = round((time.monotonic() - started) * 1000)
        failed_fast = outcome == "carrier-error" and ms <= CONNECT_LIMIT_MS
        print(
            f"[diagnostics] connect check: {outcome} after {ms} ms (limit {CONNECT_LIMIT_MS} ms): "
            f"{'OK' if failed_fast else 'TOO SLOW'}",
            flush=True,
        )
        return Response({"outcome": outcome, "elapsedMs": ms, "limitMs": CONNECT_LIMIT_MS, "failedFast": failed_fast})
