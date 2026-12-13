"""Calls the payment service over HTTP (provided, read-only).

Every call carries the headers returned by correlation.outgoing_headers().
Raises PaymentUnavailable when the call fails.
"""
import json
import urllib.error
import urllib.request

from . import correlation, payment_calls
from .request_context import correlation_id

PAYMENT_SERVICE_URL = "http://127.0.0.1:8080/payment-service/charges"

# No proxies: the payment service is local.
_opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))


class PaymentUnavailable(Exception):
    """The payment service could not be reached or answered with an error (answered with 502)."""


def charge(order_ref, amount_minor, currency):
    """Returns the payment service's answer: {"orderRef", "status": "APPROVED" | "DECLINED", "reason"}."""
    payment_calls.caller(order_ref, correlation_id.get())
    headers = {"Content-Type": "application/json", **correlation.outgoing_headers()}
    body = json.dumps({"orderRef": order_ref, "amountMinor": amount_minor, "currency": currency}).encode()
    request = urllib.request.Request(PAYMENT_SERVICE_URL, data=body, headers=headers, method="POST")
    try:
        with _opener.open(request, timeout=5) as response:
            return json.loads(response.read())
    except (urllib.error.URLError, OSError, ValueError) as error:
        raise PaymentUnavailable(str(error)) from error
