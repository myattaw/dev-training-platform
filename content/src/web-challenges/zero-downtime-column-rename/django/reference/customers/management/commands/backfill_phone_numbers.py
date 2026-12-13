"""Step 2, backfill: copies `phone` into `phone_number`.

A management command rather than a data migration, so it can run while both releases are live
and again after release 1 is retired (a migration runs only once). In production:
`python manage.py backfill_phone_numbers`; here POST /api/_diagnostics/migrate/backfill runs it.
"""
from django.core.management.base import BaseCommand

# BEGIN EDITABLE: imports
from django.db.models import F, Q

from customers.models import Customer
# END EDITABLE: imports

# Rows per UPDATE. 3 so you can watch the batches on 7 customers; production uses 1,000.
BATCH_SIZE = 3


def backfill(batch_size):
    """Copies `phone` into `phone_number` for every row that needs it, `batch_size` rows per UPDATE."""
    # BEGIN EDITABLE: backfill-batches
    # Only rows out of sync (never copied, or changed by release 1 since): a re-run touches nothing else.
    out_of_sync = Customer.objects.filter(Q(phone_number__isnull=True) | ~Q(phone_number=F("phone")))
    while True:
        ids = list(out_of_sync.order_by("id").values_list("id", flat=True)[:batch_size])
        if not ids:
            break
        Customer.objects.filter(id__in=ids).update(phone_number=F("phone"))
    # END EDITABLE: backfill-batches


class Command(BaseCommand):
    help = "Copies customers.phone into customers.phone_number in batches."

    def handle(self, *args, **options):
        backfill(BATCH_SIZE)
