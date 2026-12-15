from django.db import models

PENDING_PAYMENT = "PENDING_PAYMENT"
PAID = "PAID"
PAYMENT_FAILED = "PAYMENT_FAILED"


class Product(models.Model):
    """A product with its stock."""

    name = models.CharField(max_length=100)
    unit_price = models.DecimalField(max_digits=10, decimal_places=2)
    stock = models.IntegerField()


class Order(models.Model):
    """An order placed at checkout: PENDING_PAYMENT while the gateway is asked, then PAID or PAYMENT_FAILED."""

    product = models.ForeignKey(Product, on_delete=models.PROTECT)
    quantity = models.IntegerField()
    amount = models.DecimalField(max_digits=10, decimal_places=2)
    status = models.CharField(max_length=20, default=PENDING_PAYMENT)
    payment_reference = models.CharField(max_length=40, null=True, blank=True)
