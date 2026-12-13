"""GET /api/products/{sku}/availability and its error answers (provided)."""
from rest_framework.response import Response
from rest_framework.views import APIView

from . import services
from .errors import CircuitOpen, InventoryError


class AvailabilityView(APIView):
    def get(self, request, sku):
        try:
            stock = services.availability(sku)
        except CircuitOpen as e:
            return Response(
                {
                    "message": "Availability is temporarily unavailable. Try again later.",
                    "reason": "circuit-open",
                    "retryAfterSeconds": e.retry_after_seconds,
                },
                status=503,
                headers={"Retry-After": str(e.retry_after_seconds)},
            )
        except InventoryError as e:
            if e.status == 404:
                return Response({"message": "Unknown product.", "sku": e.sku}, status=404)
            if e.status == 400:
                return Response({"message": "Invalid SKU.", "sku": e.sku}, status=400)
            return Response(
                {"message": "Availability is temporarily unavailable.", "reason": "inventory-unavailable"},
                status=503,
            )
        return Response({"sku": stock.sku, "available": stock.available, "inStock": stock.available > 0})
