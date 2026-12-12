"""The payment processor's sandbox (provided, read-only).

Every call to charge() charges the customer's card, so it must happen at most
once per payment. Card tokens: "tok_insufficient_funds" and "tok_card_declined"
are declined with that reason; any other token is approved.

The sandbox keeps a log of every charge (GET /api/_diagnostics/charges). For
each charge it also notes whether the Idempotency-Key was already reserved in
the database (an IdempotencyRecord with that key exists) at the moment of the
charge: if it was not, two concurrent retries could both get here.
"""
import threading
from dataclasses import dataclass

from .models import IdempotencyRecord


@dataclass(frozen=True)
class ChargeResult:
    approved: bool
    reference: str | None
    decline_reason: str | None


_lock = threading.Lock()
_log = []

DECLINES = {"tok_insufficient_funds": "insufficient_funds", "tok_card_declined": "card_declined"}


def charge(idempotency_key, order_id, amount, currency, card_token):
    """Charges the card. Never call it twice for the same payment. amount is a Decimal."""
    key_reserved = (
        idempotency_key is not None
        and IdempotencyRecord.objects.filter(idempotency_key=idempotency_key).exists()
    )
    with _lock:
        sequence = len(_log) + 1
        if card_token in DECLINES:
            result = ChargeResult(False, None, DECLINES[card_token])
        else:
            result = ChargeResult(True, f"ch_{sequence:06d}", None)
        _log.append(
            {
                "sequence": sequence,
                "idempotencyKey": idempotency_key,
                "orderId": order_id,
                "amount": f"{amount:.2f}",
                "currency": currency,
                "outcome": "approved" if result.approved else "declined",
                "keyReserved": key_reserved,
            }
        )
    return result


def charges():
    """Every charge so far, oldest first."""
    with _lock:
        return [dict(c) for c in _log]

