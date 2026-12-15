"""The customers table, as release 2 sees it (provided, read-only).

The table's schema is managed by the migrations in customers/migrations/, not by these
classes: both are unmanaged views of the same table during the rollout.

- `Customer`: the table while the old column exists (release 1's `phone` and the new
  `phone_number`). Use it until your contract migration ran.
- `ContractedCustomer`: the table after the contract, with `phone_number` only. Use it once
  `rollout.old_column_dropped()` is true: a query through `Customer` would name `phone`, which
  no longer exists.
"""
from django.db import models


class Customer(models.Model):
    name = models.CharField(max_length=100)
    phone = models.CharField(max_length=30)
    phone_number = models.CharField(max_length=30, null=True)

    class Meta:
        managed = False
        db_table = "customers"
        ordering = ["id"]


class ContractedCustomer(models.Model):
    name = models.CharField(max_length=100)
    phone_number = models.CharField(max_length=30, null=True)

    class Meta:
        managed = False
        db_table = "customers"
        ordering = ["id"]
