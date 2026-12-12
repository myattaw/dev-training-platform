"""Takes payments: validates, charges the card through the processor, stores the payment."""
# BEGIN EDITABLE: imports
from decimal import Decimal

from django.db import transaction

from . import processor
from .fingerprint import request_fingerprint
from .models import IdempotencyRecord, Payment
from .serializers import PaymentRequestSerializer, payment_json
# END EDITABLE: imports


def error(status, message):
    """A (status, {"error": message}) response."""
    return status, {"error": message}


@transaction.atomic
def pay(idempotency_key, body):
    """POST /api/payments with an Idempotency-Key (the view has checked it is present).

    Returns (status, json_body). Runs in one database transaction: an exception
    rolls back everything it stored.
    """
    serializer = PaymentRequestSerializer(data=body)
    if not serializer.is_valid():
        # Invalid requests are not stored: the client may fix the body and retry with the same key.
        return 400, {"errors": serializer.errors}
    data = serializer.validated_data
    fingerprint = request_fingerprint(data)
    amount = Decimal(data["amount"])

    # BEGIN EDITABLE: replay
    previous = IdempotencyRecord.objects.filter(idempotency_key=idempotency_key).first()
    if previous is not None:
        if previous.request_fingerprint != fingerprint:
            return error(422, "This Idempotency-Key was already used with a different request body.")
        if not previous.is_completed:
            return error(409, "A request with this Idempotency-Key is still being processed.")
        # Nothing new was created by the retry, so answer 200 OK with the original payment.
        return 200, payment_json(previous.payment)
    # END EDITABLE: replay

    # BEGIN EDITABLE: reserve
    # create() runs the INSERT now: a concurrent request with the same key fails
    # on the unique constraint here, before anyone charges the card.
    record = IdempotencyRecord.objects.create(idempotency_key=idempotency_key, request_fingerprint=fingerprint)
    # END EDITABLE: reserve

    charge = processor.charge(idempotency_key, data["orderId"], amount, data["currency"], data["cardToken"])
    payment = Payment.objects.create(
        order_id=data["orderId"],
        amount=amount,
        currency=data["currency"],
        status="approved" if charge.approved else "declined",
        processor_reference=charge.reference,
        decline_reason=charge.decline_reason,
    )
    status = 201 if charge.approved else 402

    # BEGIN EDITABLE: store-outcome
    # Approved (201) and declined (402) outcomes are both stored and replayed.
    record.complete(status, payment)
    # END EDITABLE: store-outcome

    return status, payment_json(payment)
