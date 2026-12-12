from django.db import models


class Product(models.Model):
    """A catalog product. The SKU is unique."""

    sku = models.CharField(max_length=40, unique=True)
    name = models.CharField(max_length=120)
    unit_price = models.DecimalField(max_digits=10, decimal_places=2)
    stock = models.IntegerField()

    class Meta:
        ordering = ["id"]
