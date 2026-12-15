"""Test-only endpoints added by PracStack for task tests (not part of the
assignment): they call one step directly, so each step can be checked on its own."""
import time
from concurrent.futures import ThreadPoolExecutor
from concurrent.futures import TimeoutError as FutureTimeout

from django.urls import path
from rest_framework.response import Response
from rest_framework.views import APIView

from . import carrier_client, fake_carrier, services
from .quote_types import CarrierError

_calls = ThreadPoolExecutor(max_workers=4, thread_name_prefix="probe")


class CarrierFetchProbe(APIView):
    def post(self, request):
        """carrier_client.fetch_quote(zip, weightKg, timeoutMs / 1000) with the carrier in the given mode."""
        q = request.query_params
        timeout_ms = int(q["timeoutMs"])
        previous = fake_carrier.mode()
        fake_carrier.set_mode(q["mode"])
        started = time.monotonic()
        body = {}
        try:
            call = _calls.submit(carrier_client.fetch_quote, q["zip"], int(q["weightKg"]), timeout_ms / 1000)
            try:
                body["amount"] = call.result(timeout=4).amount
                body["result"] = "quote"
            except FutureTimeout:
                body["result"] = "still-waiting"
            except CarrierError:
                body["result"] = "carrier-error"
            except Exception:  # noqa: BLE001
                body["result"] = "other-error"
        finally:
            fake_carrier.set_mode(previous)
        ms = round((time.monotonic() - started) * 1000)
        body["elapsedMs"] = ms
        body["withinTimeout"] = ms <= timeout_ms + 400
        return Response(body)


class FallbackProbe(APIView):
    def post(self, request):
        """services.fallback(zip, weightKg)."""
        q = request.query_params
        return Response(services.fallback(q["zip"], int(q["weightKg"])).to_json())


urlpatterns = [
    path("carrier-fetch", CarrierFetchProbe.as_view()),
    path("fallback", FallbackProbe.as_view()),
]
