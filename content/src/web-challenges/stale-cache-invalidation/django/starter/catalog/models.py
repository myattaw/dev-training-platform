from django.db import models


class Product(models.Model):
    """A product of the catalog. Prices are stored in US dollars."""

    name = models.CharField(max_length=100)
    category = models.CharField(max_length=30)
    price_usd = models.DecimalField(max_digits=10, decimal_places=2)
