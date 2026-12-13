"""The payment service (provided, read-only).

In production it is another team's service; here it runs in the same application, and the
checkout calls it over HTTP like any other service (POST http://127.0.0.1:8080/payment-service/charges),
so its requests go through your middleware too. It logs under the logger "payment-service".

Amounts are in the currency's minor unit, as with most card processors: 1999 is 19.99 USD,
1999 is 1,999 JPY (the yen has no minor unit), 1999 is 1.999 KWD (the dinar has three decimals).
A charge over the per-charge limit is declined.
"""
import logging
from decimal import Decimal

from rest_framework.response import Response
from rest_framework.views import APIView

from . import payment_calls
from .rates import CURRENCY_DECIMALS
from .request_context import HEADER

log = logging.getLogger("payment-service")

# The largest amount of one charge, per currency (major units).
LIMITS = {
    "USD": Decimal("5000"),
    "EUR": Decimal("4600"),
    "GBP": Decimal("4000"),
    "JPY": Decimal("750000"),
    "KWD": Decimal("1500"),
}


class ChargeView(APIView):
    def post(self, request):
        data = request.data
        order_ref, amount_minor, currency = data["orderRef"], int(data["amountMinor"]), data["currency"]
        amount = Decimal(amount_minor).scaleb(-CURRENCY_DECIMALS[currency])
        log.info("Charge request for order %s: %s minor units of %s = %s %s", order_ref, amount_minor, currency, amount, currency)
        limit = LIMITS[currency]
        if amount_minor <= 0:
            log.warning("Order %s declined: the amount must be positive", order_ref)
            answer = {"orderRef": order_ref, "status": "DECLINED", "reason": "invalid-amount"}
        elif amount > limit:
            log.warning(
                "Order %s declined: %s %s is over the per-charge limit of %s %s", order_ref, amount, currency, limit, currency
            )
            answer = {"orderRef": order_ref, "status": "DECLINED", "reason": "amount-over-limit"}
        else:
            log.info("Order %s approved: %s %s", order_ref, amount, currency)
            answer = {"orderRef": order_ref, "status": "APPROVED", "reason": None}
        payment_calls.received(order_ref, amount_minor, currency, answer["status"], request.headers.get(HEADER))
        return Response(answer)
