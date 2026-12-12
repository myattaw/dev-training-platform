from django.db import models


class Customer(models.Model):
    """A customer account. Customer 1, Riverbend Logistics, is the key account."""

    name = models.CharField(max_length=100)
    tier = models.CharField(max_length=20)  # "gold" or "standard"

    class Meta:
        db_table = "customers"


class SalesOrder(models.Model):
    """A sales order: its customer, when it was placed, its status and its lines."""

    number = models.CharField(max_length=20, unique=True)
    status = models.CharField(max_length=20)  # draft, placed, paid, shipped or delivered
    placed_on = models.DateField()
    customer = models.ForeignKey(Customer, on_delete=models.PROTECT, related_name="orders")

    class Meta:
        db_table = "sales_orders"


class OrderLine(models.Model):
    """One line of an order: a product, a quantity and the unit price in cents."""

    order = models.ForeignKey(SalesOrder, on_delete=models.CASCADE, related_name="lines")
    sku = models.CharField(max_length=20)
    product_name = models.CharField(max_length=100)
    quantity = models.PositiveIntegerField()
    unit_price_cents = models.IntegerField()

    class Meta:
        db_table = "order_lines"
        ordering = ["id"]
