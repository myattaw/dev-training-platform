"""Diagnostics (provided, read-only): what the payment service received, and the correlation id
the caller was logging under when it made the call (read from the ContextVar by payment_client)."""
import threading

_lock = threading.Lock()
_callers = {}
_last = {}


def caller(order_ref, caller_correlation_id):
    with _lock:
        _callers[order_ref] = caller_correlation_id


def received(order_ref, amount_minor, currency, outcome, received_correlation_id):
    with _lock:
        _last.clear()
        _last.update(
            orderRef=order_ref,
            amountMinor=amount_minor,
            currency=currency,
            outcome=outcome,
            receivedCorrelationId=received_correlation_id,
            callerCorrelationId=_callers.get(order_ref),
        )


def last():
    with _lock:
        return dict(_last) if _last else None
