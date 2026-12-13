from django.db import models


class Order(models.Model):
    """An order placed in the web shop. `customer` is the username of the customer who placed it."""

    order_number = models.CharField(max_length=20, unique=True)
    customer = models.CharField(max_length=50, db_index=True)
    status = models.CharField(max_length=20)
    shipping_address = models.CharField(max_length=200)
    total_cents = models.IntegerField()

    class Meta:
        ordering = ["id"]


class OrderItem(models.Model):
    """A line of an order."""

    order = models.ForeignKey(Order, on_delete=models.CASCADE, related_name="items")
    sku = models.CharField(max_length=20)
    name = models.CharField(max_length=100)
    quantity = models.IntegerField()
    unit_price_cents = models.IntegerField()

    class Meta:
        ordering = ["id"]


class Invoice(models.Model):
    """The invoice of an order (one per order): the customer's billing name and address."""

    order = models.OneToOneField(Order, on_delete=models.CASCADE, related_name="invoice")
    invoice_number = models.CharField(max_length=20)
    billing_name = models.CharField(max_length=100)
    billing_address = models.CharField(max_length=200)
    total_cents = models.IntegerField()
