from django.db import models


class SaleOrder(models.Model):
    """One sale, in one sales region."""

    region = models.CharField(max_length=20)
    amount = models.DecimalField(max_digits=12, decimal_places=2)
