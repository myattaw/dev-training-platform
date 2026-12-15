"""The external payment provider (a fake, provided).

Like the real one, it answers in about 800 ms. The card token "tok_declined" is
declined; every other token is approved with the reference "PAY-<order id>".

For diagnostics, every call records whether the calling thread had a database
transaction open (see shop/diagnostics.py).
"""
import time
from dataclasses import dataclass

from . import diagnostics

LATENCY_SECONDS = 0.8
DECLINED_TOKEN = "tok_declined"


@dataclass(frozen=True)
class PaymentResult:
    approved: bool
    reference: str | None = None


def charge(order_id, amount, card_token):
    diagnostics.record_gateway_call(order_id, amount)
    time.sleep(LATENCY_SECONDS)
    if card_token == DECLINED_TOKEN:
        return PaymentResult(approved=False)
    return PaymentResult(approved=True, reference=f"PAY-{order_id}")
