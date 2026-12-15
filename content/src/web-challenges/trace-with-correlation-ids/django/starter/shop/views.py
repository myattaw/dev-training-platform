"""POST /api/checkout (provided, read-only). Errors are answered with errors.problem(...)."""
import logging

from rest_framework.response import Response
from rest_framework.views import APIView

from . import services
from .errors import problem
from .payment_client import PaymentUnavailable

log = logging.getLogger("checkout")


class CheckoutView(APIView):
    def post(self, request):
        data = request.data if isinstance(request.data, dict) else {}
        try:
            return Response(services.checkout(data), status=201)
        except services.InvalidCheckout as error:
            return problem(400, "Invalid checkout request", str(error))
        except services.PaymentDeclined as error:
            return problem(402, "Payment declined", str(error), reason=error.reason)
        except PaymentUnavailable as error:
            log.error("Payment service unavailable: %s", error)
            return problem(502, "Payment service unavailable", "Please try again later.")
        except Exception as error:  # noqa: BLE001 - answered as a problem, logged with the id
            log.error("Unexpected error: %r", error)
            return problem(500, "Unexpected error", "Please try again later.")
