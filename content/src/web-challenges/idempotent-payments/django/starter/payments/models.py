from django.db import models
from django.utils import timezone


class Payment(models.Model):
    """A payment attempt and its outcome: status "approved" or "declined"."""

    order_id = models.CharField(max_length=50)
    amount = models.DecimalField(max_digits=12, decimal_places=2)
    currency = models.CharField(max_length=3)
    status = models.CharField(max_length=20)
    processor_reference = models.CharField(max_length=40, null=True)
    decline_reason = models.CharField(max_length=40, null=True)

    class Meta:
        ordering = ["id"]


class IdempotencyRecord(models.Model):
    """One Idempotency-Key and the outcome of the first request that used it.

    idempotency_key is UNIQUE: the database refuses a second row with the same
    key, even when two requests insert it at the same moment. Creating this
    record before charging is what makes the "charge at most once" guarantee
    hold under concurrency; the duplicate insert raises IntegrityError, answered
    with 409 by the view.

    While the first request is still running, response_status and payment are
    None ("in progress"); complete(...) stores the outcome.
    """

    idempotency_key = models.CharField(max_length=255, unique=True)
    # SHA-256 of the request body (see fingerprint.py).
    request_fingerprint = models.CharField(max_length=64)
    # The HTTP status of the stored response; None while the first request is in progress.
    response_status = models.IntegerField(null=True)
    # The payment the stored response shows; None while in progress.
    payment = models.ForeignKey(Payment, null=True, on_delete=models.PROTECT)
    created_at = models.DateTimeField(default=timezone.now)

    def complete(self, response_status, payment):
        """Stores the outcome of the first request (its HTTP status and payment) and saves the record."""
        self.response_status = response_status
        self.payment = payment
        self.save(update_fields=["response_status", "payment"])

    @property
    def is_completed(self):
        return self.response_status is not None
