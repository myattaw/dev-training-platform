from django.db import models


class Invoice(models.Model):
    """An invoice. Amounts are not stored: they are computed from the lines (calculator.py)."""

    number = models.CharField(max_length=20)
    customer = models.CharField(max_length=100)
    currency = models.CharField(max_length=3)


class InvoiceLine(models.Model):
    """One invoice line: unit price with 2 decimals, tax rate with 4 (0.0825 = 8.25%)."""

    invoice = models.ForeignKey(Invoice, related_name="lines", on_delete=models.CASCADE)
    position = models.IntegerField()
    description = models.CharField(max_length=100)
    quantity = models.IntegerField()
    unit_price = models.DecimalField(max_digits=12, decimal_places=2)
    tax_rate = models.DecimalField(max_digits=6, decimal_places=4)

    class Meta:
        ordering = ["position"]
