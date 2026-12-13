from django.db import models


class Customer(models.Model):
    """A business account. Table customers: id, name, city, email, signed_up."""

    name = models.CharField(max_length=100)
    city = models.CharField(max_length=60)
    email = models.CharField(max_length=120)
    signed_up = models.DateField()

    class Meta:
        db_table = "customers"


class ApiCredential(models.Model):
    """Keys of the services the back office calls. Never returned by any endpoint."""

    service = models.CharField(max_length=60)
    secret_value = models.CharField(max_length=120)

    class Meta:
        db_table = "api_credentials"
