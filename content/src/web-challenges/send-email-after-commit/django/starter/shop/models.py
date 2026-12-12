from django.db import models


class Product(models.Model):
    name = models.CharField(max_length=100)
    price = models.DecimalField(max_digits=10, decimal_places=2)
    stock = models.IntegerField()

    class Meta:
        ordering = ["id"]


class Order(models.Model):
    CONFIRMED = "CONFIRMED"

    customer_email = models.CharField(max_length=100)
    total = models.DecimalField(max_digits=12, decimal_places=2)
    status = models.CharField(max_length=20, default=CONFIRMED)

    class Meta:
        ordering = ["id"]


class OutboxMessage(models.Model):
    """A message waiting in the transactional outbox.

    PENDING until the mail gateway accepted it, then SENT. `attempts` counts
    delivery attempts, successful or not; `last_error` is the last failure (None
    when there is none).
    """

    PENDING = "PENDING"
    SENT = "SENT"

    recipient = models.CharField(max_length=100)
    subject = models.CharField(max_length=200)
    body = models.CharField(max_length=1000)
    status = models.CharField(max_length=20, default=PENDING)
    attempts = models.IntegerField(default=0)
    last_error = models.CharField(max_length=500, null=True, blank=True)

    class Meta:
        ordering = ["id"]

    def record_success(self):
        """The gateway accepted the message: one more attempt, status SENT (saved)."""
        self.attempts += 1
        self.status = self.SENT
        self.last_error = None
        self.save(update_fields=["attempts", "status", "last_error"])

    def record_failure(self, error):
        """The gateway refused the message: one more attempt, still PENDING (saved; retried later)."""
        self.attempts += 1
        self.last_error = error
        self.save(update_fields=["attempts", "last_error"])
