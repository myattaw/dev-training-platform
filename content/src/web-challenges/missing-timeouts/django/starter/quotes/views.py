"""GET /api/shipping-quotes (provided): validation, timing, and the call to services.quote."""
import re
import time

from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import APIView

from . import diagnostics, fake_carrier, services


class ShippingQuoteView(APIView):
    def get(self, request):
        zip_code = request.query_params.get("zip", "")
        raw_weight = request.query_params.get("weightKg", "")
        errors = {}
        if not re.fullmatch(r"\d{5}", zip_code):
            errors["zip"] = ["ZIP code must be 5 digits."]
        if not re.fullmatch(r"\d{1,2}", raw_weight) or not 1 <= int(raw_weight) <= 30:
            errors["weightKg"] = ["Weight must be a whole number of kg from 1 to 30."]
        if errors:
            return Response({"errors": errors}, status=status.HTTP_400_BAD_REQUEST)
        weight_kg = int(raw_weight)

        started = time.monotonic()
        requests_before = fake_carrier.request_count()
        outcome = "error"
        try:
            quote = services.quote(zip_code, weight_kg)
            outcome = quote.source
            return Response(quote.to_json())
        finally:
            ms = round((time.monotonic() - started) * 1000)
            carrier_requests = fake_carrier.request_count() - requests_before
            diagnostics.record_quote(zip_code, weight_kg, outcome, ms, fake_carrier.mode(), carrier_requests)
            over = " OVER BUDGET" if ms > diagnostics.LIMIT_MS else ""
            print(
                f"[quotes] quote {zip_code} / {weight_kg} kg: {outcome} in {ms} ms "
                f"(carrier mode {fake_carrier.mode()}, carrier requests {carrier_requests}){over}",
                flush=True,
            )
